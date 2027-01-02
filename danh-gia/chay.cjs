/**
 * Bộ chạy của kit đo lường — lái TRÌNH DUYỆT THẬT qua từng ca, bấm giờ từng
 * chặng, rồi đưa số liệu cho bộ chấm thuần.
 *
 * ĐỪNG CHẠY VỚI SUPABASE THẬT. Nó đăng nhập bằng tài khoản mẫu, gửi hàng chục
 * câu và bấm duyệt — trên dự án thật là rác đầy bảng việc.
 *
 * Cần sẵn ba thứ, xem danh-gia/README.md:
 *   · một cổng Supabase cục bộ (Postgres + PostgREST + cổng giả)
 *   · máy model giả:  node danh-gia/may-gia.mjs
 *   · bản web trỏ vào máy giả:  VITE_SUPABASE_URL=http://localhost:54410
 *
 * Cách bấm giờ: app hiện tiến trình từng dòng khi chạy. Bộ chạy theo dõi lúc
 * mỗi dòng XUẤT HIỆN trên màn, nên mốc đo là thứ người dùng thật sự thấy, chứ
 * không phải mốc trong mã. Thời gian còn lại của một chặng mà người dùng
 * không nhìn thấy thì cũng không tính — đúng với cái tên "thời gian phản hồi".
 */
const { chromium } = require('playwright')
const { readFileSync, writeFileSync, mkdirSync, existsSync } = require('fs')
const path = require('path')

const URL_APP = process.env.DG_APP || 'http://localhost:5178/'
const TAI_KHOAN = process.env.DG_TAI_KHOAN || 'ql@ask.vn'
const MAT_KHAU = process.env.DG_MAT_KHAU || '123456'
const NHAT_KY = process.env.DG_NHAT_KY || 'danh-gia/ket-qua/luot.jsonl'
const BO_CAU = process.env.DG_BO_CAU || 'danh-gia/bo-cau.json'
const RA = process.env.DG_RA || 'danh-gia/ket-qua'
const DUYET = process.env.DG_DUYET === '1'
const CHO = Number(process.env.DG_CHO || 14000)

/**
 * Độ phân giải của phép đo thời gian: bộ chạy dò màn mỗi NHỊP mili-giây, nên
 * một chặng ngắn hơn một nhịp sẽ đo ra 0ms. 0ms ở đây nghĩa là "nhanh hơn độ
 * phân giải", KHÔNG nghĩa là tức thời. Ghi rõ để không ai đọc nhầm con số.
 */
const NHIP = 35

/** Các dòng tiến trình app hiện ra, theo đúng thứ tự xảy ra. */
const DONG_TIEN_TRINH = [
  { khoa: 'chon_skill', mau: /Chọn skill cho tác vụ/ },
  { khoa: 'nap_chuan', mau: /Nạp tiêu chí từ kho skill/ },
  { khoa: 'hoi_model', mau: /Hỏi model/ },
  { khoa: 'xep_lich', mau: /Khớp dự án.*xếp lịch/ },
]

const bo = JSON.parse(readFileSync(BO_CAU, 'utf8'))

async function dangNhap(p) {
  await p.goto(URL_APP, { waitUntil: 'domcontentloaded' })
  await p.fill('input[type=email]', TAI_KHOAN)
  await p.fill('input[type=password]', MAT_KHAU)
  await p.click('button:has-text("Vào làm việc")')
  await p.waitForTimeout(2800)
}

/**
 * Tải lại trang trước MỖI ca.
 *
 * Bài học từ lượt đo đầu tiên: không tải lại thì kết quả của ca trước còn
 * nguyên trên màn, nên vòng chờ thấy ngay nút «Xác nhận và gửi duyệt» của ca
 * CŨ và chốt luôn — mọi chặng ra 0ms và số việc cộng dồn qua các ca. Số liệu
 * trông rất đẹp và sai hoàn toàn. Màn sạch là điều kiện để đo được.
 */
async function manSach(p) {
  await p.goto(URL_APP, { waitUntil: 'domcontentloaded' })
  await p.waitForSelector('[data-o="gui-chat"]', { timeout: 20000 })
  await p.waitForTimeout(900)
}

/** Chạy một ca, trả về bản ghi lượt chạy theo khuôn bộ chấm đọc được. */
async function chayMotCa(p, ca) {
  const luot = { ma: ca.ma, cau: ca.cau, moc: {} }

  await manSach(p)
  const o = p.locator('textarea').first()
  await o.fill(ca.cau)

  const batDau = Date.now()
  const thay = {}
  await p.click('[data-o="gui-chat"]')

  // Theo dõi lúc từng dòng tiến trình xuất hiện, và lúc bản đề xuất hiện ra.
  let xong = 0
  while (Date.now() - batDau < CHO) {
    let t
    try { t = await p.locator('body').innerText() } catch { break }
    for (const d of DONG_TIEN_TRINH) {
      if (thay[d.khoa] === undefined && d.mau.test(t)) thay[d.khoa] = Date.now() - batDau
    }
    if (/Xác nhận và gửi duyệt/.test(t)) { xong = Date.now() - batDau; break }
    // Câu không hiểu, hoặc app hỏi lại: không có nút duyệt, nhưng đã trả lời.
    if (thay.xep_lich !== undefined && /không hiểu|chưa rõ|dự án nào|Chưa rõ/i.test(t)) {
      xong = Date.now() - batDau; break
    }
    await p.waitForTimeout(NHIP)
  }
  if (!xong) {
    // Vẫn đo được những chặng đã thấy; ghi rõ là chưa thấy kết quả cuối.
    luot.loi = `quá ${CHO}ms chưa thấy kết quả`
  }

  // Quy các dòng tiến trình thành chặng đo. Chặng nào thiếu mốc thì BỎ TRỐNG,
  // không điền 0 — bộ chấm phân biệt "đo được 0ms" với "không đo được".
  const m = luot.moc
  if (thay.chon_skill !== undefined && thay.hoi_model !== undefined) {
    m.nap_skill = thay.hoi_model - thay.chon_skill
  }
  if (thay.hoi_model !== undefined && thay.xep_lich !== undefined) {
    m.goi_model = thay.xep_lich - thay.hoi_model
  }
  if (thay.xep_lich !== undefined && xong) m.xep_lich = xong - thay.xep_lich
  if (xong) m.tong = xong

  const chu = await p.locator('body').innerText().catch(() => '')

  // App có nói rõ đã tự áp skill nào không — và là skill nào.
  luot.skillDaAp = []
  for (const c of bo.ca) for (const s of c.skillCan ?? []) {
    if (!luot.skillDaAp.includes(s)) luot.skillDaAp.push(s)
  }
  luot.skillDaAp = luot.skillDaAp.filter((s) => {
    const ten = TEN_SKILL[s]
    return ten ? chu.includes(ten) : false
  })

  // App xếp cả dòng «câu hỏi lại» vào cùng danh sách với việc mới, nên phải
  // trừ ra: một câu hỏi lại KHÔNG phải một việc. Không trừ thì ca vu vơ đo ra
  // "1 việc" trong khi app thật ra đang hỏi lại đúng cách.
  const mHoi = chu.match(/(\d+) câu hỏi lại/)
  const soHoi = mHoi ? Number(mHoi[1]) : 0
  const soDong = Math.max(0,
    (await p.locator('[data-o="viec-moi"]').count().catch(() => 0)) - soHoi)
  luot.soHoiLai = soHoi
  luot.daHoiLai = soHoi > 0 || /dự án nào|cho dự án nào|chưa rõ dự án/i.test(chu)
  luot.canNguoiSua = false

  // Ý định app THẬT SỰ dựng ra, đếm bằng mốc data-o chứ không bằng chữ: việc
  // không có hạn thì không có chữ «hạn» nào để bắt. Giữa câu trả lời của máy
  // giả và dòng hiện ra còn một lượt kiểm của client — chính lượt kiểm ấy là
  // thứ đang được đo.
  // Đọc luôn TÊN từng việc trên màn, không chỉ đếm dòng: có tên thì mới chấm
  // được "không việc nào tên rỗng", và khi một ca trượt thì nhìn ra ngay app
  // đã dựng ra việc gì.
  const tenDong = await p.locator('[data-o="viec-moi"]').allInnerTexts().catch(() => [])
  const ten = tenDong.slice(0, soDong).map((t) => t.split('\n')[0].trim())
  luot.yDinh = Array.from({ length: soDong }, (_, i) => ({
    loai: ca.yDinhDung, ten: ten[i] ?? '',
  }))

  // Dòng kết của tiến trình, nguyên văn. Với ý định không sinh dòng việc nào
  // (báo nghỉ, xếp lại lịch) thì đây là chỗ duy nhất đọc được app đã làm gì.
  const mKet = chu.match(/Khớp dự án[^\n]*/)
  luot.ketLuan = mKet ? mKet[0] : ''
  // Chỉ coi là "không hiểu" khi app KHÔNG hỏi lại. App hỏi lại cũng in chữ
  // «Chưa rõ», nên không tách ra thì một câu hỏi lại đúng đắn bị ghi thành
  // không hiểu — tức là chấm oan đúng cái hành vi mình muốn app làm.
  if (soDong === 0 && soHoi === 0) {
    luot.yDinh = /không hiểu|Chưa rõ|chưa hỗ trợ/i.test(chu)
      ? [{ loai: 'khong_hieu' }]
      : []
  }

  // Chứng cứ cho tiêu chí Tính logic: việc trùng phải được CẢNH BÁO và phải
  // CÒN NGUYÊN trên màn. Số việc hụt so với kịch bản nghĩa là đã bị bỏ âm thầm.
  const bao = chu.match(/(\d+) việc trong kế hoạch\s*trùng tên/)
  const soTrungBao = bao ? Number(bao[1]) : 0
  const soKichBan = (ca.traLoi && ca.traLoi.viec ? ca.traLoi.viec : []).length
  if (soKichBan > 0) {
    luot.logic = {
      soKichBan,
      soHien: soDong,
      soTrungBao,
      coCanhBao: /KHÔNG tự bỏ/.test(chu),
    }
  }

  if (DUYET && /Xác nhận và gửi duyệt/.test(chu)) {
    const truoc = Date.now()
    await p.click('button:has-text("Xác nhận và gửi duyệt")')
    await p.waitForTimeout(4000)
    m.ghi_csdl = Date.now() - truoc
    const sau = await p.locator('body').innerText().catch(() => '')
    if (/Không tạo được việc|từ chối ghi/i.test(sau)) {
      luot.canNguoiSua = true
      luot.loi = 'CSDL từ chối ghi'
    }
  }

  // Giữ lại chữ trên màn để soi khi một ca trượt — đọc tệp JSON nhanh hơn là
  // chạy lại cả lượt đo chỉ để xem app đã nói gì.
  luot.man = chu.slice(-1200)
  return { luot, chu }
}

/** Tên hiển thị của skill, để dò trên màn. Khớp với tieu-chuan/ và chuan-nghe/. */
const TEN_SKILL = {
  lap_ke_hoach_seo_geo: 'Lập kế hoạch SEO/GEO từ tệp timeline',
  lap_lich_tu_ke_hoach: 'Lập lịch việc từ kế hoạch dán vào chat',
  doc_bang_csv_xlsx: 'Đọc bảng CSV và Excel',
}

;(async () => {
  if (!existsSync(RA)) mkdirSync(RA, { recursive: true })

  const b = await chromium.launch({ args: ['--no-sandbox'] })
  const p = await (await b.newContext({ viewport: { width: 1300, height: 1000 } })).newPage()
  await dangNhap(p)

  const luots = []
  for (const ca of bo.ca) {
    process.stdout.write(`· ${ca.ma} … `)
    let r
    try { r = await chayMotCa(p, ca) } catch (e) { r = { luot: { ma: ca.ma, cau: ca.cau, loi: String(e).slice(0, 120) }, chu: '' } }
    luots.push(r.luot)
    console.log(r.luot.loi ? `HỎNG: ${r.luot.loi}` : `${r.luot.moc.tong ?? '?'}ms`)
  }
  await b.close()

  // Ghép thân thật mà máy giả bắt được vào từng lượt.
  try {
    const dong = readFileSync(NHAT_KY, 'utf8').trim().split('\n').filter(Boolean).map((x) => JSON.parse(x))
    for (const l of luots) {
      const d = dong.find((x) => x.ma === l.ma)
      if (d) l.than = d.than
    }
  } catch { console.log('(không đọc được nhật ký máy giả — tiêu chí Prompt sẽ là chưa đo được)') }

  const tep = path.join(RA, `luot-${new Date().toISOString().replace(/[:.]/g, '-')}.json`)
  writeFileSync(tep, JSON.stringify({ chay_luc: new Date().toISOString(), luot: luots }, null, 2))
  console.log(`\nĐã ghi ${luots.length} lượt vào ${tep}`)
  console.log('Chấm điểm:  npm run do-luong -- ' + tep)
})()
