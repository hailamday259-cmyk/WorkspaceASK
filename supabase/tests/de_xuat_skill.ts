/**
 * Khép vòng Kaizen: AI đề xuất, người duyệt.
 *
 * ĐỪNG CHẠY VỚI SUPABASE THẬT.
 *
 * Phép quan trọng nhất: sau khi hàm kaizen chạy xong, chuan_skill KHÔNG ĐỔI.
 * Mọi thứ khác trong phần này chỉ là tiện lợi; cái đó là an toàn.
 *
 * Claude giả chạy trên một cổng riêng, trả về đúng khuôn lược đồ.
 */

const CONG_GIA = 54412
const PG = 'psql -h /tmp -p 54399 -U postgres -d asktest -tAc'

const sql = async (s: string) => {
  const p = new Deno.Command('bash', { args: ['-c', `${PG} "${s}"`] })
  return new TextDecoder().decode((await p.output()).stdout).trim()
}
/** Một giá trị duy nhất. psql in thêm dòng "INSERT 0 1" sau RETURNING, và
 *  lấy cả cụm thì id mang theo rác rồi mọi câu WHERE sau đó đều trượt — im
 *  lặng, không lỗi. */
const mot = async (s: string) => (await sql(s)).split('\n')[0].trim()

let dau = 0, hong = 0
const chot = (ok: boolean, ten: string, them = '') => {
  if (ok) { dau++; console.log(`  ✓ ${ten}${them ? ' — ' + them : ''}`) }
  else { hong++; console.log(`  ✗ HỎNG ${ten}${them ? ' — ' + them : ''}`) }
}

// Claude giả: lượt đầu (chấm bài) trả danh sách bài học, lượt sau (đề xuất)
// trả văn mới. Phân biệt bằng việc lời nhắc có chứa "Bước chuẩn hiện tại".
let soLuot = 0
let vanMoiGia = ''
const gia = Deno.serve({ port: CONG_GIA, onListen() {} }, async (r) => {
  soLuot++
  const than = await r.json()
  const nhac = String(than.messages?.[0]?.content ?? '')
  const laDeXuat = nhac.includes('Bước chuẩn hiện tại')
  const kq = laDeXuat
    ? { nen_sua: true, van_moi: vanMoiGia, ly_do: 'Ba bài học đều nói thiếu nguồn.' }
    : { danh_gia: [], bai_hoc: [] }
  return new Response(JSON.stringify({
    stop_reason: 'end_turn',
    content: [{ type: 'text', text: JSON.stringify(kq) }],
    usage: { input_tokens: 10, output_tokens: 20 },
  }), { headers: { 'content-type': 'application/json' } })
})

Deno.env.set('ANTHROPIC_BASE_URL', `http://localhost:${CONG_GIA}`)
Deno.env.set('SUPABASE_URL', 'http://localhost:54401')
const svc = (await Deno.readTextFile(
  '/tmp/claude-0/s/042265866766/scratchpad/svc.txt')).trim()
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', svc)
Deno.env.set('SUPABASE_ANON_KEY', svc)

const { chayQuet } = await import('../functions/kaizen/index.ts')

// ---------- dựng cảnh ----------
const C = await sql(
  "select ma from chuan_skill where dang_dung order by ma limit 1")
const vanCu = await sql(`select noi_dung from chuan_skill where ma='${C}'`)
vanMoiGia = vanCu + '\n\n## Nguồn\n- Mỗi số liệu phải kèm nguồn tra được.'
const pbCu = Number(await sql(`select phien_ban from chuan_skill where ma='${C}'`))

// Đánh dấu mọi kết quả cũ là đã soi. Lượt quét chỉ lấy so_bai_moi_lan bài
// cũ nhất, nên nếu bảng còn hàng chục bài chưa soi từ bộ kiểm khác thì bài
// của bộ kiểm này không bao giờ tới lượt, và mọi phép đều "đậu" vì chẳng có
// gì chạy cả.
await sql("update ket_qua_model set da_soi=true where da_soi=false")
await sql("delete from de_xuat_skill")
await sql(`delete from bai_hoc where chuan_ma='${C}'`)
await sql(`insert into bai_hoc (chuan_ma,noi_dung,trang_thai,so_lan_gap) values
  ('${C}','Mỗi số liệu phải kèm nguồn.','dang_dung',3),
  ('${C}','Không bịa thứ hạng.','dang_dung',2),
  ('${C}','Trích đúng URL đã kiểm.','dang_dung',2)`)
// Một kết quả chưa soi, để lượt quét có việc mà làm.
const KQ = await mot(`insert into ket_qua_model (chuan_ma,ben,mo_hinh,dau_ra,da_soi)
  values ('${C}','bo_chay','gia','San pham thu nghiem','f') returning id`)
await sql("update cai_dat set cho_phep_train=true, de_xuat_sua_skill=true, nguong_de_xuat=3")

console.log('\n--- 1. lượt quét sinh ra đề xuất, KHÔNG sửa skill ---')
const r = await chayQuet('khoa-gia-KHOA-GIA-CHI-DE-KIEM')

const pbSau = Number(await sql(`select phien_ban from chuan_skill where ma='${C}'`))
const vanSau = await sql(`select noi_dung from chuan_skill where ma='${C}'`)
chot(pbSau === pbCu, 'PHIÊN BẢN BƯỚC CHUẨN KHÔNG ĐỔI', `${pbCu} → ${pbSau}`)
chot(vanSau === vanCu, 'VĂN BƯỚC CHUẨN KHÔNG ĐỔI MỘT CHỮ')
chot(!vanSau.includes('Mỗi số liệu phải kèm nguồn tra được'),
     'văn mới KHÔNG lọt vào bước chuẩn khi chưa ai duyệt')

const soDx = Number(await sql("select count(*) from de_xuat_skill where trang_thai='cho_duyet'"))
chot(soDx === 1, 'có đúng một đề xuất chờ duyệt', String(soDx))
chot((r as { so_de_xuat: number }).so_de_xuat === 1, 'hàm báo đã sinh 1 đề xuất')
const chup = await sql("select van_cu from de_xuat_skill limit 1")
chot(chup === vanCu, 'đề xuất chụp lại đúng văn cũ lúc đề xuất')
const bh = await sql("select cardinality(bai_hoc_ids)::text from de_xuat_skill limit 1")
chot(bh === '3', 'ghi lại cả ba bài học dẫn tới đề xuất', bh)

console.log('\n--- 2. không chồng đề xuất cho cùng một bước ---')
const luotTruoc = soLuot
await sql(`update ket_qua_model set da_soi=false where id='${KQ}'`)
await chayQuet('khoa-gia-KHOA-GIA-CHI-DE-KIEM')
const soDx2 = Number(await sql("select count(*) from de_xuat_skill"))
chot(soDx2 === 1, 'vẫn đúng một đề xuất, không đẻ thêm', String(soDx2))
chot(soLuot - luotTruoc === 1, 'và KHÔNG gọi Claude lượt đề xuất lần nữa — không tốn token thừa',
     `${soLuot - luotTruoc} lượt`)

console.log('\n--- 3. dưới ngưỡng thì không đề xuất ---')
await sql("delete from de_xuat_skill")
await sql(`delete from bai_hoc where chuan_ma='${C}' and noi_dung<>'Mỗi số liệu phải kèm nguồn.'`)
await sql(`update ket_qua_model set da_soi=false where id='${KQ}'`)
await chayQuet('khoa-gia-KHOA-GIA-CHI-DE-KIEM')
chot(Number(await sql("select count(*) from de_xuat_skill")) === 0,
     'một bài học lẻ thì KHÔNG viết lại cả bước chuẩn')

console.log('\n--- 4. tắt cài đặt thì không đề xuất ---')
await sql(`insert into bai_hoc (chuan_ma,noi_dung,trang_thai,so_lan_gap) values
  ('${C}','Khong bia thu hang.','dang_dung',2),('${C}','Trich dung URL.','dang_dung',2)`)
await sql("update cai_dat set de_xuat_sua_skill=false")
await sql(`update ket_qua_model set da_soi=false where id='${KQ}'`)
const luotTruoc2 = soLuot
await chayQuet('khoa-gia-KHOA-GIA-CHI-DE-KIEM')
chot(Number(await sql("select count(*) from de_xuat_skill")) === 0, 'tắt rồi thì không đề xuất')
chot(soLuot - luotTruoc2 === 1, 'và không gọi Claude cho việc đó')

console.log('\n--- 5. văn mới ngắn bất thường thì bỏ qua ---')
await sql("update cai_dat set de_xuat_sua_skill=true")
vanMoiGia = 'Tóm tắt: làm audit cho tốt.'
await sql(`update ket_qua_model set da_soi=false where id='${KQ}'`)
await chayQuet('khoa-gia-KHOA-GIA-CHI-DE-KIEM')
chot(Number(await sql("select count(*) from de_xuat_skill")) === 0,
     'bản TÓM TẮT thay vì toàn văn bị chặn, không đưa ra cho người duyệt')

// ---------- dọn ----------
await sql(`delete from ket_qua_model where id='${KQ}'`)
await sql(`delete from bai_hoc where chuan_ma='${C}'`)
await sql("delete from de_xuat_skill")
await sql("update cai_dat set de_xuat_sua_skill=true, nguong_de_xuat=3")
await gia.shutdown()

console.log(hong ? `\n${hong} HỎNG / ${dau} đậu` : `\nTất cả đậu (${dau})`)
Deno.exit(hong ? 1 : 0)
