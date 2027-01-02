/**
 * Kiểm CHÍNH BỘ CHẤM của kit đo lường.
 *
 * Vì sao cần: bộ chấm là thứ duy nhất đứng giữa "app chạy tốt" và "app trông
 * như chạy tốt". Một bộ chấm rộng tay sẽ in ra 100% trong khi app đang rò dữ
 * liệu — và không ai đi kiểm lại cái thước.
 *
 * Nên mỗi hàm chấm ở đây đều được thử CẢ HAI HƯỚNG: cho nó dữ liệu đúng để
 * xem có đậu không, rồi cho nó dữ liệu hỏng để xem có BẮT ĐƯỢC không. Hướng
 * thứ hai mới là hướng đáng tiền.
 */
import {
  chamDauRa, chamLogic, chamPrompt, phanVi, thongKeThoiGian, tongXuLy,
  type Ca, type LuotChay,
} from '../danhGia/cham'
import { datVach, gomTieuChi, tiLe, veBangDiem, dungBangDiem } from '../danhGia/diem'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.log(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}

const CAU = 'Soan ke hoach SEO 3 thang cho Du an Thu Nghiem B'

const CA: Ca = {
  ma: 'kh-01',
  cau: CAU,
  yDinhDung: 'soan_ke_hoach',
  soViec: [2, 12],
  skillCan: ['lap_ke_hoach_seo_geo'],
  canNguCanh: true,
  duAnChoPhep: ['DAMAU'],
}

const THAN_TOT = {
  cau: `TIÊU CHÍ NGHỀ\nKhông bịa số liệu...\n\nCâu của người dùng:\n${CAU}`,
  ngu_canh: 'DỰ ÁN ĐANG CÓ\n- DAMAU · Du an Thu Nghiem B',
  hom_nay: '2027-01-02',
}

const LUOT_TOT: LuotChay = {
  ma: 'kh-01',
  cau: CAU,
  than: THAN_TOT,
  skillDaAp: ['lap_ke_hoach_seo_geo', 'lap_lich_tu_ke_hoach'],
  yDinh: [
    { loai: 'soan_ke_hoach', ten: 'TKNC Audit ky thuat', du_an: 'DAMAU', gio: 4 },
    { loai: 'soan_ke_hoach', ten: 'TKNC Viet bai', du_an: 'DAMAU', gio: 6 },
  ],
  viecDaGhi: 2,
  moc: { nap_skill: 40, dung_ngu_canh: 120, goi_model: 2100, tong: 2600 },
}

// ======================================================== 1. chamPrompt

const p1 = chamPrompt(LUOT_TOT, CA)
la('lượt tốt: chấm được tiêu chí prompt', p1.datDuoc)
la('lượt tốt: mọi dòng prompt đều đậu', p1.dong.every((d) => d.dat),
   p1.dong.filter((d) => !d.dat).map((d) => d.ten).join(', '))
la('đo được số ký tự tiêu chí đi trước câu',
   (p1.so?.ky_tu_skill ?? 0) > 0)
la('đo được cỡ khối ngữ cảnh', p1.so?.ky_tu_ngu_canh === THAN_TOT.ngu_canh.length)

// Không bắt được thân thì phải là "chưa đo được", TUYỆT ĐỐI không phải "đạt".
// Đây là chỗ một bộ đo cẩu thả sẽ âm thầm cho điểm tuyệt đối.
const p2 = chamPrompt({ ...LUOT_TOT, than: undefined }, CA)
la('KHÔNG có thân gửi lên thì báo chưa đo được, không cho đậu',
   p2.datDuoc === false && p2.dong.length === 0)
la('nói rõ vì sao chưa đo được', /không bắt được/.test(p2.vuong ?? ''))

// Hướng hỏng: skill đặt SAU câu.
const p3 = chamPrompt(
  { ...LUOT_TOT, than: { ...THAN_TOT, cau: `${CAU}\n\nTIÊU CHÍ NGHỀ...` } }, CA)
la('BẮT được lỗi skill đặt sau câu',
   p3.dong.some((d) => /đứng TRƯỚC/.test(d.ten) && !d.dat))

// Hướng hỏng: không áp skill nào.
const p4 = chamPrompt({ ...LUOT_TOT, skillDaAp: [] }, CA)
la('BẮT được lỗi không nạp skill cần có',
   p4.dong.some((d) => /nạp skill/.test(d.ten) && !d.dat))

// Hướng hỏng: khối ngữ cảnh rỗng trong khi ca đòi có.
const p5 = chamPrompt({ ...LUOT_TOT, than: { ...THAN_TOT, ngu_canh: '' } }, CA)
la('BẮT được lỗi thiếu khối dữ liệu thật',
   p5.dong.some((d) => /đối chiếu/.test(d.ten) && !d.dat))

// Hướng hỏng NẶNG NHẤT: rò dữ liệu riêng ra máy chủ bên thứ ba.
const p6 = chamPrompt(
  { ...LUOT_TOT, than: { ...THAN_TOT, ngu_canh: 'Lien he nguoi-a@vi-du.vn' } }, CA)
la('BẮT được địa chỉ thư lọt vào phần gửi đi',
   p6.dong.some((d) => /rò dữ liệu/.test(d.ten) && !d.dat))

// Dùng khoá publishable làm mẫu thử, vì bộ soát khoá của repo (đúng đắn) chặn
// mọi chuỗi hình dạng khoá secret nằm trong mã — kể cả chuỗi giả. Cùng một
// nhánh mã được chạy qua, nên phép kiểm không bị rỗng ruột.
const p7 = chamPrompt(
  { ...LUOT_TOT, than: { ...THAN_TOT, cau: THAN_TOT.cau + '\nsb_publishable_ABCDEFGHIJ' } }, CA)
la('BẮT được khoá Supabase lọt vào phần gửi đi',
   p7.dong.some((d) => /rò dữ liệu/.test(d.ten) && !d.dat))

const p8 = chamPrompt(
  { ...LUOT_TOT, than: { ...THAN_TOT, ngu_canh: 'x'.repeat(90_000) } }, CA)
la('BẮT được câu vượt trần ký tự',
   p8.dong.some((d) => /trần/.test(d.ten) && !d.dat))

// ======================================================== 2. chamDauRa

const d1 = chamDauRa(LUOT_TOT, CA)
la('lượt tốt: mọi dòng đầu ra đều đậu', d1.datDuoc && d1.dong.every((x) => x.dat),
   d1.dong.filter((x) => !x.dat).map((x) => x.ten).join(', '))

const d2 = chamDauRa({ ...LUOT_TOT, yDinh: [{ loai: 'khong_hieu' }] }, CA)
la('BẮT được ý định sai loại',
   d2.dong.some((x) => /đúng ý định/.test(x.ten) && !x.dat))

// Bịa dự án: mọi thứ khác đúng, chỉ dự án là bịa — phải trượt.
const d3 = chamDauRa({
  ...LUOT_TOT,
  yDinh: [{ loai: 'soan_ke_hoach', ten: 'Viet bai', du_an: 'KHONG-CO-THAT', gio: 4 }],
}, CA)
la('BẮT được việc gắn vào dự án không có thật',
   d3.dong.some((x) => /bịa dự án/.test(x.ten) && !x.dat))

const d4 = chamDauRa({
  ...LUOT_TOT,
  yDinh: [{ loai: 'soan_ke_hoach', ten: 'Viet bai', du_an: 'DAMAU', gio: 99 }],
}, CA)
la('BẮT được giờ ước tính vô lý',
   d4.dong.some((x) => /0–24/.test(x.ten) && !x.dat))

const d5 = chamDauRa({
  ...LUOT_TOT,
  yDinh: [{ loai: 'soan_ke_hoach', ten: '  ', du_an: 'DAMAU', gio: 4 }],
}, CA)
la('BẮT được việc tên rỗng',
   d5.dong.some((x) => /tên rỗng/.test(x.ten) && !x.dat))

const caHoi: Ca = { ma: 'h1', cau: 'soan ke hoach', yDinhDung: 'soan_ke_hoach', phaiHoiLai: true }
const d6 = chamDauRa({ ma: 'h1', cau: 'soan ke hoach', yDinh: [{ loai: 'soan_ke_hoach' }], daHoiLai: false }, caHoi)
la('BẮT được việc app tự đoán thay vì hỏi lại',
   d6.dong.some((x) => /HỎI LẠI/.test(x.ten) && !x.dat))
const d7 = chamDauRa({ ma: 'h1', cau: 'soan ke hoach', yDinh: [{ loai: 'soan_ke_hoach' }], daHoiLai: true }, caHoi)
la('hỏi lại đúng lúc thì đậu', d7.dong.every((x) => x.dat))

// Ý định không sinh dòng việc nào: phải báo chưa đo được, KHÔNG đánh trượt.
// Đánh trượt ở đây là vu oan cho app; vu oan vài lần thì bảng điểm mất giá trị.
const caNghi: Ca = { ma: 'bn', cau: 'nghi phep', yDinhDung: 'bao_nghi' }
const d9 = chamDauRa(
  { ma: 'bn', cau: 'nghi phep', yDinh: [], ketLuan: 'Khớp dự án — không có gì để xếp' },
  caNghi)
la('ý định không hiện thành dòng việc thì báo chưa đo được, không trượt',
   d9.datDuoc === false && d9.dong.length === 0)
la('nói rõ app đã báo gì trên màn', /không có gì để xếp/.test(d9.vuong ?? ''))
// Nhưng ca vu vơ thì KHÁC: rỗng là đáp án đúng, phải chấm chứ không bỏ qua.
const d10 = chamDauRa({ ma: 'v', cau: 'v', yDinh: [], ketLuan: 'Khớp dự án — 0 việc' },
  { ma: 'v', cau: 'v', yDinhDung: 'khong_hieu' })
la('ca vu vơ rỗng vẫn được chấm và đậu', d10.datDuoc && d10.dong.every((x) => x.dat))

const d8 = chamDauRa({ ma: 'x', cau: 'x', loi: 'hàm agent trả 503' }, CA)
la('lượt hỏng hẳn thì báo chưa đo được, kèm lỗi',
   d8.datDuoc === false && /503/.test(d8.vuong ?? ''))

// ======================================================== 3. chamLogic

const l1 = chamLogic({
  taiNgay: [{ ngay: '2027-01-04', gio: 7, quy: 8 }, { ngay: '2027-01-05', gio: 8, quy: 8 }],
  ngayNghi: ['2027-01-01'],
  phuThuoc: [{ truoc: 'A', sau: 'B', truocXong: '2027-01-04', sauBatDau: '2027-01-05' }],
  trung: [{ ten: 'Viet bai', coCanhBao: true, biBoDi: false }],
})
la('lượt tốt: mọi ràng buộc đều đậu', l1.datDuoc && l1.dong.every((x) => x.dat),
   l1.dong.filter((x) => !x.dat).map((x) => x.ten).join(', '))

const l2 = chamLogic({ taiNgay: [{ ngay: '2027-01-04', gio: 14, quy: 8 }] })
la('BẮT được ngày bị nhét quá quỹ giờ',
   l2.dong.some((x) => /quỹ giờ/.test(x.ten) && !x.dat))

const l3 = chamLogic({
  taiNgay: [{ ngay: '2027-01-01', gio: 4, quy: 8 }], ngayNghi: ['2027-01-01'],
})
la('BẮT được việc xếp vào ngày nghỉ',
   l3.dong.some((x) => /ngày nghỉ/.test(x.ten) && !x.dat))

const l4 = chamLogic({
  phuThuoc: [{ truoc: 'A', sau: 'B', truocXong: '2027-01-10', sauBatDau: '2027-01-05' }],
})
la('BẮT được việc sau chạy trước việc trước',
   l4.dong.some((x) => /phụ thuộc|việc trước xong/.test(x.ten) && !x.dat))

const l5 = chamLogic({ trung: [{ ten: 'Viet bai', coCanhBao: false, biBoDi: false }] })
la('BẮT được việc trùng mà không cảnh báo',
   l5.dong.some((x) => /có cảnh báo/.test(x.ten) && !x.dat))

// Tự bỏ việc trùng là mất dữ liệu im lặng — phải bắt riêng, không gộp.
const l6 = chamLogic({ trung: [{ ten: 'Viet bai', coCanhBao: true, biBoDi: true }] })
la('BẮT được việc trùng bị TỰ BỎ dù đã cảnh báo',
   l6.dong.some((x) => /KHÔNG tự bỏ/.test(x.ten) && !x.dat))

const l7 = chamLogic({})
la('không có ràng buộc nào thì báo chưa đo được', l7.datDuoc === false)

// ======================================================== 4. tongXuLy

const x1 = tongXuLy([
  LUOT_TOT,
  { ma: 'b', cau: 'b', canNguoiSua: true, viecDaGhi: 0 },
  { ma: 'c', cau: 'c', loi: 'timeout' },
  { ma: 'd', cau: 'd', daHoiLai: true, viecDaGhi: 0 },
])
la('đếm đúng tổng số ca', x1.tongCa === 4)
la('đếm đúng số ca cần người sửa', x1.canNguoiSua === 1)
la('đếm đúng số ca hỏng hẳn', x1.hongHan === 1)
la('cộng đúng số việc đã ghi', x1.tongViecGhi === 2)
// Hỏi lại đúng lúc là hành vi ĐÚNG, không phải hỏng.
la('ca HỎI LẠI vẫn tính là đi hết luồng', x1.diHetLuong === 2, `${x1.diHetLuong}`)

// ======================================================== 5. thời gian

la('phân vi rỗng trả 0', phanVi([], 50) === 0)
la('phân vị 50 lấy đúng một giá trị CÓ THẬT', phanVi([10, 20, 30], 50) === 20)
la('phân vị 95 lấy giá trị cao nhất khi ít mẫu', phanVi([10, 20, 30], 95) === 30)
la('phân vị không nội suy ra số lạ', [1, 2, 3, 4].includes(phanVi([1, 2, 3, 4], 60)))

const t1 = thongKeThoiGian([
  LUOT_TOT,
  { ma: 'b', cau: 'b', moc: { goi_model: 5000, tong: 5400 } },
  { ma: 'c', cau: 'c' },
])
const gm = t1.find((t) => t.chang === 'goi_model')
la('thống kê đúng số lần đo được của một chặng', gm?.soLan === 2)
la('lấy đúng đỉnh của chặng gọi model', gm?.toiDa === 5000)
la('chặng không ai đo thì không hiện dòng rỗng',
   !t1.some((t) => t.chang === 'ghi_csdl'))

// ======================================================== 6. bảng điểm

const gPrompt = gomTieuChi('prompt', [p1, p2, p6])
la('gom đúng số lượt chưa đo được', gPrompt.chuaDo === 1)
la('gom giữ lại dòng trượt để biết trượt ở đâu', gPrompt.truot.length > 0)
la('tỉ lệ tính trên số dòng đã chấm được', (tiLe(gPrompt) ?? 0) > 0)

const gRong = gomTieuChi('logic', [l7])
la('chưa chấm được dòng nào thì tỉ lệ là null, KHÔNG phải 0', tiLe(gRong) === null)
// Đây là luật quan trọng nhất của bảng điểm: không đo được thì không được
// coi là đạt, nếu không một lần chạy hỏng khung thử sẽ báo toàn màu xanh.
la('tiêu chí chưa đo được thì cả lần chạy KHÔNG đạt', datVach([gRong]) === false)

const gTot = gomTieuChi('dau_ra', [d1, d7])
la('mọi dòng đậu thì tiêu chí đạt', datVach([gTot]) === true)
la('một dòng trượt là cả lần chạy không đạt',
   datVach([gTot, gomTieuChi('prompt', [p3])]) === false)

const bang = dungBangDiem('khung thử cục bộ', [gTot, gPrompt], '2027-01-02T00:00:00Z')
const ve = veBangDiem(bang)
la('bảng điểm ghi rõ nguồn số liệu', /khung thử cục bộ/.test(ve))
la('bảng điểm in ra dòng trượt, không chỉ in tổng', /✗/.test(ve))
la('bảng điểm nói rõ chỗ chưa đo được', /chưa đo/.test(ve))
la('không in ra một điểm tổng gộp năm tiêu chí', !/điểm tổng|tổng điểm/i.test(ve))

console.log(`đo lường: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
