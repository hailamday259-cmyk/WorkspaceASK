/**
 * Đọc các skill nghề trong chuan-nghe/ rồi sinh SQL nạp vào chuan_skill và
 * bai_hoc.
 *
 * Vì sao có script này thay vì chép tay: anh còn nhiều skill nữa sẽ nạp sau, và
 * chép tay 12 bước thì sai chính tả một chữ trong ngưỡng ("50-60" thành "50-70")
 * là Claude chấm sai cả tháng mà không ai biết. Script đọc thẳng từ file gốc,
 * nên chuẩn trong app luôn đúng bằng chuẩn trong skill.
 *
 * Hai thứ được nạp, từ hai chỗ khác nhau trong cùng một skill:
 *
 *   references/cac-buoc.md  → chuan_skill  (chuẩn để chấm)
 *   SKILL.md, mục "Kinh nghiệm đã đúc kết" → bai_hoc trạng thái dang_dung
 *
 * Mục thứ hai đáng chú ý: đó chính là vòng Kaizen mà anh đang chạy tay — người
 * duyệt trả bài, rút ra luật, viết vào skill. Nạp sẵn vào bai_hoc thì các luật
 * đó có hiệu lực ngay trong prompt, và những lần quét sau không rút lại.
 *
 * Chạy:  node scripts/nap-chuan.mjs > supabase/seed/chuan_skill.sql
 */

import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const GOC = 'chuan-nghe'
/**
 * Tiêu chuẩn dùng chung, không thuộc một quy trình nghề nào: cách đọc bảng,
 * cách lập lịch từ kế hoạch. Mỗi tệp một skill, frontmatter khai ten/ma/agent.
 *
 * TRƯỚC ĐÂY thư mục này KHÔNG được đọc: hai skill trong đó được chép tay vào
 * cuối tệp seed, sau cả `commit;`. Nghĩa là chạy lại `node scripts/nap-chuan.mjs`
 * đúng như dòng đầu tệp seed dặn là XOÁ SẠCH chúng — và chẳng ai biết cho tới
 * lúc chat báo "không skill nào khớp".
 */
const GOC_TIEU_CHUAN = 'tieu-chuan'

/** Nháy đơn trong chuỗi SQL phải nhân đôi. Dùng cho mọi giá trị chữ. */
const sql = (s) => `'${String(s).replace(/'/g, "''")}'`

/** Cắt một file cac-buoc.md thành từng bước theo dòng "## ". */
function cacBuoc(duong) {
  const tho = readFileSync(duong, 'utf8')
  const khuc = tho.split(/^## /m).slice(1)
  return khuc.map((k) => {
    const dong = k.split('\n')
    const ten = dong[0].trim()

    const lay = (nhan) => {
      // Mỗi mục bắt đầu bằng **Nhãn:** và chạy tới mục kế tiếp hoặc hết bước.
      const re = new RegExp(
        `\\*\\*${nhan}:?\\*\\*\\s*([\\s\\S]*?)(?=\\n\\*\\*[^*]+:?\\*\\*|\\nLUẬT v|$)`,
      )
      const m = k.match(re)
      return m ? m[1].trim() : ''
    }

    const maM = k.match(/^- Mã bước: `([^`]+)`(.*)$/m)
    const luatM = k.match(/^(LUẬT v[\s\S]*)$/m)

    // Dòng mô tả: đoạn văn đầu tiên sau các dòng "- ..." đầu bước.
    const moTa = (k.split(/\n\n/)[1] ?? '').trim().startsWith('**')
      ? ''
      : (k.split(/\n\n/)[1] ?? '').trim()

    return {
      ten,
      ma: maM ? maM[1] : null,
      ai: maM ? maM[2].replace(/^\s*·\s*/, '').trim() : '',
      quyTrinh: (k.match(/^- Quy trình: (.+)$/m) ?? [, ''])[1].trim(),
      moTa,
      batBuoc: lay('Phần bắt buộc trong kết quả'),
      datKhi: lay('Đạt khi'),
      bay: lay('Bẫy hay gặp'),
      chiDan: lay('Chỉ dẫn chi tiết'),
      oNguoiLam: lay('Ô người làm điền'),
      luat: luatM ? luatM[1].trim() : '',
    }
  })
}

/** Lấy "Luật cứng" và các mục "Kinh nghiệm đã đúc kết" trong SKILL.md.
 *
 *  Cắt bằng split chứ không bằng lookahead có $: với cờ /m thì $ khớp cuối mỗi
 *  DÒNG, nên một lookahead (?=\n## |$) sau [\s\S]*? dừng ngay ở dòng đầu và
 *  khối trả về rỗng. Lỗi này im lặng — SQL vẫn sinh ra, chỉ là thiếu bài học. */
function docSkill(duong) {
  const tho = readFileSync(duong, 'utf8')
  const muc = {}
  for (const k of tho.split(/^## /m).slice(1)) {
    const i = k.indexOf('\n')
    muc[k.slice(0, i).trim()] = k.slice(i + 1)
  }
  const cung = (muc['Luật cứng'] ?? '').trim()

  // Mỗi chuẩn tự khai agent của nó ở đầu tệp:
  //   Agent: **Chiến lược SEO** · Mã bước SEODO: 2.3
  // Lấy từ đây chứ không đoán theo tên thư mục: tên thư mục là tên quy trình,
  // không phải tên agent, và một agent có thể giữ nhiều quy trình.
  const agentM = tho.match(/^Agent: \*\*([^*]+)\*\*/m)
  const agentTen = agentM ? agentM[1].trim() : null

  const kn = {}
  const tenKN = Object.keys(muc).find((t) => t.startsWith('Kinh nghiệm đã đúc kết'))
  if (tenKN) {
    for (const phan of muc[tenKN].split(/^### /m).slice(1)) {
      const dong = phan.split('\n')
      const ten = dong[0].trim()
      const luat = dong
        .slice(1)
        .filter((d) => d.trim().startsWith('- '))
        .map((d) => d.trim().slice(2).trim())
        .filter(Boolean)
      if (luat.length) kn[ten] = luat
    }
  }
  return { cung, kn, agentTen }
}

const ra = []
ra.push('-- Sinh bằng: node scripts/nap-chuan.mjs > supabase/seed/chuan_skill.sql')
ra.push('-- KHÔNG sửa tay file này. Sửa trong chuan-nghe/ rồi chạy lại script.')
ra.push('--')
ra.push('-- Chạy lại được nhiều lần: on conflict (ma) sẽ cập nhật, không đẻ dòng mới.')
ra.push('')
ra.push('begin;')
ra.push('')

let soChuan = 0
let soBaiHoc = 0

for (const thuMuc of readdirSync(GOC).sort()) {
  const skillMd = join(GOC, thuMuc, 'SKILL.md')
  const buocMd = join(GOC, thuMuc, 'references', 'cac-buoc.md')
  if (!existsSync(skillMd) || !existsSync(buocMd)) continue

  const { cung, kn, agentTen } = docSkill(skillMd)
  ra.push(`-- ======================= ${thuMuc} =======================`)

  if (agentTen) {
    // Nếu tên khai trong chuẩn không khớp danh mục agent thì DỪNG, không âm
    // thầm để null: null nhìn y như "chuẩn này cố ý không gắn agent", và lúc
    // đó màn Agent của dự án sẽ thiếu luồng mà không ai biết tại sao.
    ra.push(
      `do $$ begin\n` +
      `  if not exists (select 1 from agent where ten = ${sql(agentTen)}) then\n` +
      `    raise exception 'Chuẩn nghề % khai agent % nhưng danh mục agent không có tên đó. ` +
      `Sửa dòng Agent: trong chuan-nghe/ hoặc thêm agent vào migration.', ` +
      `${sql(thuMuc)}, ${sql(agentTen)};\n` +
      `  end if;\nend $$;`,
    )
    ra.push('')
  }

  for (const b of cacBuoc(buocMd)) {
    if (!b.ma) continue

    const phan = []
    phan.push(`# ${b.ten}`)
    if (b.quyTrinh) phan.push(`Quy trình: ${b.quyTrinh}`)
    if (b.ai) phan.push(`Ai làm: ${b.ai}`)
    if (b.moTa) phan.push(`\n${b.moTa}`)

    // "Đạt khi" lên trước: đó là thứ người chấm đối chiếu từng dòng.
    if (b.datKhi) phan.push(`\n## Đạt khi\n${b.datKhi}`)
    if (b.batBuoc) phan.push(`\n## Phần bắt buộc trong kết quả\n${b.batBuoc}`)
    if (b.oNguoiLam) phan.push(`\n## Ô người làm điền\n${b.oNguoiLam}`)
    if (b.bay) phan.push(`\n## Bẫy hay gặp\n${b.bay}`)
    if (b.chiDan) phan.push(`\n## Chỉ dẫn chi tiết\n${b.chiDan}`)
    if (b.luat) phan.push(`\n## ${b.luat}`)
    if (cung) phan.push(`\n## Luật cứng\n${cung}`)

    ra.push(
      `insert into chuan_skill (ma, ten, noi_dung, agent_ma) values\n` +
        `  (${sql(b.ma)}, ${sql(b.ten)}, ${sql(phan.join('\n'))},\n` +
        `   ${agentTen ? `(select ma from agent where ten = ${sql(agentTen)})` : 'null'})\n` +
        `on conflict (ma) do update set\n` +
        `  ten = excluded.ten, noi_dung = excluded.noi_dung,\n` +
        `  agent_ma = excluded.agent_ma,\n` +
        `  phien_ban = chuan_skill.phien_ban + 1, dang_dung = true, sua_luc = now();`,
    )
    ra.push('')
    soChuan++

    // Luật đã đúc kết của đúng bước này -> bai_hoc, đang dùng.
    for (const noi of kn[b.ten] ?? []) {
      ra.push(
        `insert into bai_hoc (chuan_ma, noi_dung, trang_thai, duyet_luc)\n` +
          `select ${sql(b.ma)}, ${sql(noi)}, 'dang_dung', now()\n` +
          `where not exists (\n` +
          `  select 1 from bai_hoc where chuan_ma = ${sql(b.ma)} and noi_dung = ${sql(noi)});`,
      )
      soBaiHoc++
    }
    if ((kn[b.ten] ?? []).length) ra.push('')
  }
}

// ------------------------------------------------- tiêu chuẩn dùng chung
// Nằm TRONG cùng giao dịch với phần trên: bản chép tay cũ đặt sau `commit;`,
// nên seed hỏng giữa chừng là kho skill còn một nửa mà không ai hay.
for (const tep of readdirSync(GOC_TIEU_CHUAN).sort()) {
  if (!tep.endsWith('.md')) continue
  const tho = readFileSync(join(GOC_TIEU_CHUAN, tep), 'utf8')
  const dau = /^---\n([\s\S]*?)\n---\n/.exec(tho)
  if (!dau) throw new Error(`${tep}: thiếu phần khai báo giữa hai dòng ---`)
  const lay = (k) => (new RegExp(`^${k}:\\s*(.+)$`, 'm').exec(dau[1]) ?? [])[1]?.trim()
  const ten = lay('ten')
  const ma = lay('ma')
  if (!ten || !ma) throw new Error(`${tep}: thiếu ten: hoặc ma: trong phần khai báo`)
  // Mã trong tệp viết gạch nối cho dễ đọc; cột ma trong CSDL dùng gạch dưới.
  const maDb = ma.replace(/-/g, '_')
  const than = tho.slice(dau[0].length).trim()

  ra.push(`-- ${ten}. Nguồn: ${join(GOC_TIEU_CHUAN, tep)}`)
  ra.push(
    `insert into chuan_skill (ma, ten, noi_dung, agent_ma) values\n` +
      `  (${sql(maDb)}, ${sql(ten)}, ${sql(than)}, null)\n` +
      `on conflict (ma) do update set\n` +
      `  ten = excluded.ten, noi_dung = excluded.noi_dung,\n` +
      `  phien_ban = chuan_skill.phien_ban + 1, dang_dung = true, sua_luc = now();`,
  )
  ra.push('')
  soChuan++
}

ra.push('commit;')
ra.push('')
ra.push(`-- ${soChuan} chuẩn, ${soBaiHoc} bài học đã đúc kết.`)

console.log(ra.join('\n'))
console.error(`chuan_skill: ${soChuan} bước · bai_hoc: ${soBaiHoc} luật`)
