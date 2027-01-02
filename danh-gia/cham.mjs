/**
 * Lệnh chấm: đọc tệp lượt chạy do danh-gia/chay.cjs ghi ra, đối chiếu với bộ
 * ca, rồi in bảng điểm năm tiêu chí.
 *
 * Tệp này là mã Node nên nằm NGOÀI src/ — tsconfig của src chỉ biết trình
 * duyệt, nhét mã Node vào đó là hỏng lượt biên dịch của cả app.
 *
 * Mọi phần chấm nằm ở cham.ts và diem.ts — hàm thuần, có bộ kiểm riêng. Tệp
 * này chỉ đọc tệp, ghép dữ liệu và in. Giữ ranh giới đó để thước đo còn tự
 * kiểm được: logic chấm mà lẫn vào chỗ đọc tệp thì không ai kiểm lại nó nữa.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import {
  chamDauRa, chamLogic, chamPrompt, thongKeThoiGian, tongXuLy,
} from '../src/lib/danhGia/cham'
import { dungBangDiem, gomTieuChi, veBangDiem } from '../src/lib/danhGia/diem'

const tepLuot = process.argv[2]
const tepCa = process.argv[3] || 'danh-gia/bo-cau.json'
if (!tepLuot) {
  console.error('Cách dùng: npm run do-luong -- <tệp-lượt.json> [bo-cau.json]')
  process.exit(2)
}

const { luot } = JSON.parse(readFileSync(tepLuot, 'utf8'))
const bo = JSON.parse(readFileSync(tepCa, 'utf8'))
const timCa = (ma) => bo.ca.find((c) => c.ma === ma)

const kPrompt = []
const kDauRa = []
const kLogic = []

for (const l of luot) {
  const ca = timCa(l.ma)
  if (!ca) continue
  kPrompt.push(chamPrompt(l, ca))
  kDauRa.push(chamDauRa(l, ca))

  // Dựng chứng cứ logic từ thứ bộ chạy ghi được trên màn.
  if (l.logic) {
    const { soKichBan, soHien, soTrungBao, coCanhBao } = l.logic
    const boBot = soKichBan - soHien
    kLogic.push(chamLogic({
      trung: soTrungBao > 0
        ? Array.from({ length: soTrungBao }, (_, i) => ({
            ten: `việc trùng ${i + 1}`,
            coCanhBao,
            // Hụt việc so với kịch bản = đã bỏ âm thầm. Đây là hỏng nặng nhất
            // của nhánh này: không ai thấy việc biến mất.
            biBoDi: boBot > 0,
          }))
        : undefined,
    }))
  } else {
    kLogic.push({ datDuoc: false, vuong: 'lượt này không sinh ràng buộc nào để chấm', dong: [] })
  }
}

// --------------------------------------------------- khả năng xử lý việc
const xl = tongXuLy(luot)
const kXuLy = [{
  datDuoc: true,
  dong: [
    {
      ten: 'mọi ca đi hết luồng, không cần người chữa giữa chừng',
      dat: xl.diHetLuong === xl.tongCa,
      ghi: `${xl.diHetLuong}/${xl.tongCa} ca`,
    },
    {
      ten: 'không ca nào hỏng hẳn',
      dat: xl.hongHan === 0,
      ghi: xl.hongHan ? `${xl.hongHan} ca hỏng` : undefined,
    },
  ],
  so: { di_het_luong: xl.diHetLuong, can_nguoi_sua: xl.canNguoiSua, hong: xl.hongHan, viec_da_ghi: xl.tongViecGhi },
}]

// --------------------------------------------------------- thời gian
const tg = thongKeThoiGian(luot)
const kThoiGian = [{
  datDuoc: tg.length > 0,
  vuong: tg.length === 0 ? 'không lượt nào ghi được mốc thời gian' : undefined,
  dong: tg.map((t) => ({
    // Ngưỡng 8 giây là mốc người dùng bắt đầu nghĩ app treo. Đặt ở đây để
    // nhìn ra tụt tốc, không phải để ép một con số đẹp.
    ten: `chặng ${t.chang}: p95 dưới 8 giây`,
    dat: t.p95 <= 8000,
    ghi: `p50 ${t.p50}ms · p95 ${t.p95}ms · đỉnh ${t.toiDa}ms · ${t.soLan} lượt`,
  })),
}]

const tieuChi = [
  gomTieuChi('prompt', kPrompt),
  gomTieuChi('dau_ra', kDauRa),
  gomTieuChi('logic', kLogic),
  gomTieuChi('xu_ly', kXuLy),
  gomTieuChi('thoi_gian', kThoiGian),
]

const bang = dungBangDiem(tepLuot, tieuChi)
console.log(veBangDiem(bang))

// Số đo kèm theo, để so giữa các lần chạy chứ không chỉ đậu/trượt.
const soPrompt = kPrompt.filter((k) => k.so).map((k) => k.so)
if (soPrompt.length) {
  const tb = (k) => Math.round(soPrompt.reduce((t, s) => t + (s[k] ?? 0), 0) / soPrompt.length)
  console.log('\nCỡ prompt trung bình mỗi lượt:')
  console.log(`  tiêu chí skill  ${tb('ky_tu_skill').toLocaleString('vi')} ký tự`)
  console.log(`  khối ngữ cảnh   ${tb('ky_tu_ngu_canh').toLocaleString('vi')} ký tự`)
  console.log(`  câu người dùng  ${tb('ky_tu_cau').toLocaleString('vi')} ký tự`)
  console.log(`  TỔNG            ${tb('tong_ky_tu').toLocaleString('vi')} ký tự`)
}
if (tg.length) {
  console.log('\nThời gian từng chặng (mili-giây):')
  for (const t of tg) {
    console.log(`  ${t.chang.padEnd(14)} p50 ${String(t.p50).padStart(6)}   p95 ${String(t.p95).padStart(6)}   đỉnh ${String(t.toiDa).padStart(6)}`)
  }
}

const tepBang = tepLuot.replace(/\.json$/, '-bang-diem.json')
writeFileSync(tepBang, JSON.stringify({ ...bang, thoiGian: tg, xuLy: xl }, null, 2))
console.log(`\nBảng điểm đã ghi: ${tepBang}`)
process.exit(bang.dat ? 0 : 1)
