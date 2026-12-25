/**
 * Chạy THẬT hàm soan-lich với một Gemini giả và một PostgREST giả.
 *
 * ĐỪNG chạy vào dự án Supabase thật. Mọi địa chỉ ở đây đều trỏ về localhost.
 *
 * Thứ đáng kiểm nhất không phải "có gọi được không" mà là mấy ranh giới:
 *   - kho chưa có skill thì PHẢI dừng, không chạy chay (luật của người dùng)
 *   - prompt gửi đi PHẢI chứa nguyên văn tiêu chí của skill
 *   - đề xuất ghi ra PHẢI là cho_duyet, viec_id null, không đụng bảng viec
 *   - một dự án hỏng không được làm hỏng cả lượt
 */

const CONG_GEMINI = 54420
const CONG_REST = 54421
const CONG_HAM = 8000

interface LanGoi { duong: string; than: unknown }
const daGoiGemini: LanGoi[] = []
const daGhi: { bang: string; than: unknown }[] = []

let coSkill = true
let duAnHong = ''
let traVe: unknown = null

const SKILL = {
  ma: 'lap_lich_tu_ke_hoach',
  ten: 'Lập lịch từ kế hoạch',
  noi_dung: 'DAU-VAN-SKILL: offpage rải đều theo tháng, không dồn một tuần. DUOI-VAN-SKILL',
  dang_dung: true,
}

function json(x: unknown, status = 200) {
  return new Response(JSON.stringify(x), {
    status, headers: { 'content-type': 'application/json' },
  })
}

// --- Gemini giả ---
const sGemini = Deno.serve({ port: CONG_GEMINI, onListen: () => {} }, async (req) => {
  const u = new URL(req.url)
  const than = await req.json()
  daGoiGemini.push({ duong: u.pathname, than })
  const chu = JSON.stringify(traVe ?? {
    tom_tat: 'Đề xuất tuần tới',
    y_dinh: [
      { loai: 'tao_viec', ten: 'Audit technical', ly_do: 'chưa có audit nào' },
      { loai: 'tao_viec', ten: 'Viết một bài chuẩn SEO', gio_uoc: 5 },
      { loai: 'tao_viec', ten: 'Viec da co roi' },
      { loai: 'bao_cao', ten: 'không phải tạo việc' },
    ],
  })
  return json({
    candidates: [{ content: { parts: [{ text: chu }] }, finishReason: 'STOP' }],
    modelVersion: 'gemini-2.5-flash-gia',
    usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 20 },
  })
})

// --- PostgREST giả ---
const sRest = Deno.serve({ port: CONG_REST, onListen: () => {} }, async (req) => {
  const u = new URL(req.url)
  const duong = u.pathname.replace('/rest/v1/', '')
  if (req.method === 'POST') {
    const than = await req.json()
    daGhi.push({ bang: duong, than })
    return json([{ id: 'dx-moi-1' }], 201)
  }
  if (duong === 'chuan_skill') return json(coSkill ? [SKILL] : [])
  if (duong === 'du_an') {
    return json([
      { id: 'da-1', ma: 'THU1', ten: 'Du an thu mot', ngay_bat_dau: '2026-12-01', ngay_ket_thuc: null },
      { id: 'da-2', ma: 'THU2', ten: 'Du an thu hai', ngay_bat_dau: null, ngay_ket_thuc: null },
    ])
  }
  if (duong === 'viec') {
    if (duAnHong && u.search.includes(duAnHong)) return new Response('bang viec chay', { status: 500 })
    return json([{ id: 'v-1', ten: 'Viec da co roi', du_an_id: 'da-1', han: null, trang_thai: 'dang_lam' }])
  }
  if (duong === 'dinh_muc_viec') {
    return json([
      { ma: 'pt_audit_tech', ten: 'Audit technical', gio_uoc: 6 },
      { ma: 'ct_bai_chuan', ten: 'Viết một bài chuẩn SEO', gio_uoc: 4 },
    ])
  }
  return json([])
})

const ham = new Deno.Command('deno', {
  args: ['run', '-A', '--no-lock', 'supabase/functions/soan-lich/index.ts'],
  env: {
    GEMINI_API_KEY: 'AIzaKHOA-GIA-CHI-DE-KIEM',
    GEMINI_BASE_URL: `http://localhost:${CONG_GEMINI}`,
    NHA_CUNG_CAP: 'gemini',
    SUPABASE_URL: `http://localhost:${CONG_REST}`,
    SUPABASE_SERVICE_ROLE_KEY: 'khoa-may-chu-gia',
    SOAN_SECRET: 'bi-mat-thu',
  },
  stdout: 'null', stderr: 'piped',
}).spawn()
await new Promise((r) => setTimeout(r, 2500))

let dau = 0, hong = 0
const ok = (ten: string, dung: boolean, them = '') => {
  if (dung) { dau++; console.log(`  ĐẬU  ${ten}`) }
  else { hong++; console.log(`  HỎNG ${ten}${them ? ` — ${them}` : ''}`) }
}
const goi = (than: unknown, dau_ = 'bi-mat-thu') =>
  fetch(`http://localhost:${CONG_HAM}/`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-soan-secret': dau_ },
    body: JSON.stringify(than),
  })

try {
  console.log('\n--- 1. Không có skill thì phải DỪNG, không chạy chay ---')
  coSkill = false
  daGoiGemini.length = 0
  let r = await goi({ tu_ngay: '2026-12-28', den_ngay: '2027-01-03' })
  let d = await r.json()
  ok('trả 412 khi kho chưa có skill', r.status === 412, `được ${r.status}`)
  ok('nói rõ phải nạp skill', /skill/i.test(d.loi ?? ''), d.loi)
  ok('KHÔNG gọi model lần nào', daGoiGemini.length === 0, `gọi ${daGoiGemini.length} lần`)

  console.log('\n--- 2. Có skill: prompt phải chứa nguyên văn tiêu chí ---')
  coSkill = true
  daGoiGemini.length = 0; daGhi.length = 0
  r = await goi({ tu_ngay: '2026-12-28', den_ngay: '2027-01-03' })
  d = await r.json()
  ok('trả 200', r.status === 200, `${r.status}: ${JSON.stringify(d).slice(0, 200)}`)
  ok('gọi model một lần cho mỗi dự án', daGoiGemini.length === 2, `${daGoiGemini.length} lần`)

  const than1 = daGoiGemini[0]?.than as Record<string, any>
  const chuGui = JSON.stringify(than1 ?? {})
  ok('prompt mang nguyên văn tiêu chí skill', chuGui.includes('DAU-VAN-SKILL') && chuGui.includes('DUOI-VAN-SKILL'))
  const vt = chuGui.indexOf('DUOI-VAN-SKILL')
  const vc = chuGui.indexOf('Hãy đề xuất việc cho')
  ok('tiêu chí đặt TRƯỚC yêu cầu, không phải sau', vt > 0 && vc > vt, `tiêu chí ${vt}, yêu cầu ${vc}`)
  ok('có nhắc khoảng ngày được hỏi', chuGui.includes('2026-12-28') && chuGui.includes('2027-01-03'))
  ok('có kèm bảng định mức giờ', chuGui.includes('Audit technical: 6'))
  ok('khoá đi ở header, không nằm trên URL', !daGoiGemini[0].duong.includes('AIza'))

  console.log('\n--- 3. Đề xuất ghi ra: chỉ vào de_xuat_lich, không đụng bảng viec ---')
  ok('không ghi dòng nào vào bảng viec', !daGhi.some((g) => g.bang.startsWith('viec')),
    daGhi.map((g) => g.bang).join(','))
  const dx = daGhi.filter((g) => g.bang === 'de_xuat_lich')
  ok('ghi đúng 2 đề xuất', dx.length === 2, `${dx.length}`)

  const t = (dx[0]?.than ?? {}) as Record<string, any>
  ok('nguồn là tu_dong', t.nguon === 'tu_dong', String(t.nguon))
  ok('không mượn id người thật làm người yêu cầu', t.nguoi_yeu_cau_id === null, String(t.nguoi_yeu_cau_id))
  ok('ghi lại skill đã dùng', Array.isArray(t.chuan_ma) && t.chuan_ma[0] === 'lap_lich_tu_ke_hoach',
    JSON.stringify(t.chuan_ma))
  ok('ghi lại model đã soạn', t.mo_hinh === 'gemini-2.5-flash-gia', String(t.mo_hinh))

  const dsv = (t.viec_de_xuat ?? []) as Record<string, any>[]
  ok('lọc bỏ ý định không phải tạo việc', !dsv.some((v) => v.ten === 'không phải tạo việc'))
  ok('lọc bỏ việc ĐÃ CÓ trong dự án', !dsv.some((v) => v.ten === 'Viec da co roi'),
    dsv.map((v) => v.ten).join(' | '))
  ok('còn đúng 2 việc mới', dsv.length === 2, `${dsv.length}: ${dsv.map((v) => v.ten).join(' | ')}`)
  ok('mọi việc mới đều có viec_id null', dsv.every((v) => v.viec_id === null))
  ok('mọi việc mới đều gắn dự án', dsv.every((v) => v.du_an_id === 'da-1'))

  const audit = dsv.find((v) => v.ten === 'Audit technical')
  ok('giờ lấy từ định mức khi model không nói', audit?.gio_uoc === 6, String(audit?.gio_uoc))
  const bai = dsv.find((v) => v.ten === 'Viết một bài chuẩn SEO')
  ok('giờ model nói thắng định mức', bai?.gio_uoc === 5, String(bai?.gio_uoc))
  ok('việc mới mang mã skill để sau giao được cho AI', audit?.chuan_ma === 'lap_lich_tu_ke_hoach')
  ok('giữ lý do model nêu, để người duyệt đọc', audit?.vi_sao === 'chưa có audit nào', String(audit?.vi_sao))

  console.log('\n--- 4. Một dự án hỏng không làm hỏng cả lượt ---')
  daGhi.length = 0
  duAnHong = 'da-1'
  r = await goi({ tu_ngay: '2026-12-28', den_ngay: '2027-01-03' })
  d = await r.json()
  ok('vẫn trả 200', r.status === 200, `${r.status}`)
  ok('dự án lành vẫn soạn được', (d.so_de_xuat ?? 0) === 1, JSON.stringify(d.chi_tiet))
  ok('dự án hỏng được ghi lại kèm lý do', (d.chi_tiet ?? []).some((c: any) => c.loi), JSON.stringify(d.chi_tiet))
  ok('câu báo lỗi KHÔNG lộ khoá', !JSON.stringify(d).includes('AIza'))
  duAnHong = ''

  console.log('\n--- 5. Model trả rỗng thì không đẻ việc cho đủ số ---')
  daGhi.length = 0
  traVe = { tom_tat: 'không có gì thêm', y_dinh: [] }
  r = await goi({})
  d = await r.json()
  ok('không ghi đề xuất rỗng nào', daGhi.length === 0, `${daGhi.length}`)
  ok('vẫn báo đã xem đủ dự án', (d.so_du_an ?? 0) === 2, String(d.so_du_an))
  traVe = null

  console.log('\n--- 6. Không có secret và không có JWT thì không vào được ---')
  const r2 = await fetch(`http://localhost:${CONG_HAM}/`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}',
  })
  ok('trả 401', r2.status === 401, `${r2.status}`)
  const r3 = await goi({}, 'sai-bi-mat')
  ok('secret sai cũng trả 401', r3.status === 401, `${r3.status}`)
} finally {
  ham.kill()
  await ham.status
  await sGemini.shutdown()
  await sRest.shutdown()
}

console.log(`\nTổng: ${dau} đậu, ${hong} hỏng`)
if (hong) Deno.exit(1)
