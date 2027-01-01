/**
 * Kiểm phần tính số của dashboard phòng ban.
 *
 * Số sai trên biểu đồ là loại lỗi không nhìn ra được: một cột cao hơn cột kia
 * trông vẫn hợp lý dù cả hai đều sai. Nên từng con số phải có phép chốt.
 *
 * Mọi phép ở đây ghim "hôm nay" là 15/01/2027 để kết quả không đổi theo ngày
 * chạy bộ kiểm.
 */
import {
  bonOSo, cotMuoiBonNgay, gioTheoAgent, ngayDiaPhuong, tiLeAI, vieckKet,
  type ViecThongKe,
} from '../thongKePhong'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}

const HOM_NAY = new Date(2027, 0, 15, 10, 30)   // 15/01/2027, giờ địa phương

const v = (x: Partial<ViecThongKe> = {}): ViecThongKe => ({
  id: Math.random().toString(36).slice(2),
  trang_thai: 'chua_lam',
  gio_uoc: null, han: null, xong_luc: null,
  tu_agent: false, chuan_ma: null, phong_ban_ma: 'seo',
  ...x,
})

// ---------------------------------------------------------------- mốc ngày

la('mốc ngày theo giờ địa phương, không lệch sang UTC',
   ngayDiaPhuong(new Date(2027, 0, 15, 7, 0)) === '2027-01-15',
   ngayDiaPhuong(new Date(2027, 0, 15, 7, 0)))
// 7 giờ sáng ở Việt Nam là 0 giờ UTC CÙNG NGÀY, nhưng nửa đêm thì toISOString()
// đã lùi sang hôm trước. Đây là ca bắt được lỗi đó.
la('nửa đêm vẫn là ngày hôm đó',
   ngayDiaPhuong(new Date(2027, 0, 15, 0, 30)) === '2027-01-15')
la('tháng và ngày một chữ số vẫn đủ hai ký tự',
   ngayDiaPhuong(new Date(2027, 2, 5)) === '2027-03-05')

// ---------------------------------------------------------------- bốn ô số

const dsO: ViecThongKe[] = [
  v({ trang_thai: 'dang_lam' }),
  v({ trang_thai: 'ai_dang_chay' }),                       // cũng là đang làm
  v({ trang_thai: 'cho_nguoi' }),
  v({ trang_thai: 'cho_nguoi', han: '2027-01-10' }),       // vừa chờ vừa trễ
  v({ trang_thai: 'chua_lam', han: '2027-01-10' }),        // trễ
  v({ trang_thai: 'chua_lam', han: '2027-01-15' }),        // hạn hôm nay: CHƯA trễ
  v({ trang_thai: 'chua_lam', han: '2027-01-20' }),        // còn hạn
  v({ trang_thai: 'xong', han: '2027-01-02', xong_luc: '2027-01-14T09:00:00Z' }),
  v({ trang_thai: 'huy', han: '2027-01-02' }),             // huỷ: không tính trễ
  v({ trang_thai: 'xong', xong_luc: '2027-01-01T09:00:00Z' }), // xong lâu rồi
]
const o = bonOSo(dsO, HOM_NAY)
la('đang làm gồm cả lượt AI đang chạy', o.dangLam === 2, String(o.dangLam))
la('chờ người đếm đúng', o.choNguoi === 2, String(o.choNguoi))
la('trễ hạn: chỉ việc chưa xong, chưa huỷ', o.treHan === 2, String(o.treHan))
// Ca quan trọng: việc xong MUỘN không tính là trễ. Ô này trả lời "giờ còn gì
// đang cháy", không phải "đã từng muộn bao nhiêu lần".
la('việc xong muộn KHÔNG tính là trễ',
   bonOSo([v({ trang_thai: 'xong', han: '2027-01-01', xong_luc: '2027-01-14T09:00:00Z' })],
          HOM_NAY).treHan === 0)
la('hạn đúng hôm nay thì chưa trễ',
   bonOSo([v({ trang_thai: 'chua_lam', han: '2027-01-15' })], HOM_NAY).treHan === 0)
la('xong tuần này đếm đúng', o.xongTuanNay === 1, String(o.xongTuanNay))
la('danh sách rỗng ra toàn số 0',
   JSON.stringify(bonOSo([], HOM_NAY)) === JSON.stringify(
     { dangLam: 0, choNguoi: 0, treHan: 0, xongTuanNay: 0 }))

// ---------------------------------------------------------------- cột ngày

const cot = cotMuoiBonNgay([
  v({ trang_thai: 'xong', xong_luc: '2027-01-15T08:00:00Z', tu_agent: true }),
  v({ trang_thai: 'xong', xong_luc: '2027-01-15T09:00:00Z', tu_agent: true }),
  v({ trang_thai: 'xong', xong_luc: '2027-01-15T10:00:00Z', tu_agent: false }),
  v({ trang_thai: 'xong', xong_luc: '2027-01-10T10:00:00Z', tu_agent: false }),
  v({ trang_thai: 'xong', xong_luc: '2026-12-01T10:00:00Z' }),  // ngoài khung
  v({ trang_thai: 'dang_lam', xong_luc: null }),
], HOM_NAY)

la('luôn trả đủ 14 ngày, kể cả ngày rỗng', cot.length === 14, String(cot.length))
la('ngày cuối là hôm nay', cot[13].ngay === '2027-01-15', cot[13].ngay)
la('ngày đầu là 14 ngày trước', cot[0].ngay === '2027-01-02', cot[0].ngay)
la('hôm nay: 2 AI và 1 người',
   cot[13].ai === 2 && cot[13].nguoi === 1, `${cot[13].ai}/${cot[13].nguoi}`)
la('việc ngoài khung 14 ngày bị bỏ',
   cot.reduce((s, c) => s + c.ai + c.nguoi, 0) === 4)
la('ngày không có việc vẫn là một cột số 0',
   cot.some((c) => c.ai === 0 && c.nguoi === 0))
la('nhãn cột đọc được kiểu ngày/tháng', cot[13].nhan === '15/1', cot[13].nhan)

// ---------------------------------------------------------------- giờ agent

const tra = (c: string) => ({ b1: 'technical-seo', b2: 'technical-seo', b3: 'chien-luoc-seo' }[c] ?? null)
const gio = gioTheoAgent([
  v({ chuan_ma: 'b1', gio_uoc: 3 }),
  v({ chuan_ma: 'b2', gio_uoc: 2 }),
  v({ chuan_ma: 'b3', gio_uoc: 8 }),
  v({ chuan_ma: 'b1', gio_uoc: null }),        // chưa khai giờ
  v({ chuan_ma: 'khong-co', gio_uoc: 99 }),    // bước không tra ra agent
  v({ chuan_ma: null, gio_uoc: 99 }),          // việc không gắn bước
], tra)

la('gom đúng hai agent', gio.length === 2, String(gio.length))
la('sắp theo giờ giảm dần', gio[0].agentMa === 'chien-luoc-seo', gio[0].agentMa)
la('cộng giờ đúng', gio[1].gio === 5, String(gio[1].gio))
// Việc chưa khai giờ vẫn phải đếm: nếu bỏ hẳn, thanh ngắn mà không biết là do
// ít việc hay do chưa ai khai giờ.
la('việc chưa khai giờ vẫn đếm vào số việc', gio[1].soViec === 3, String(gio[1].soViec))
la('bước không tra ra agent thì bỏ, không gom vào nhóm lạ',
   gio.every((g) => g.agentMa !== 'khong-co'))

// ---------------------------------------------------------------- tỉ lệ AI

const t = tiLeAI([
  v({ trang_thai: 'xong', tu_agent: true }),
  v({ trang_thai: 'xong', tu_agent: true }),
  v({ trang_thai: 'xong', tu_agent: true }),
  v({ trang_thai: 'xong', tu_agent: false }),
  v({ trang_thai: 'dang_lam', tu_agent: true }),   // chưa xong: không đếm
  v({ trang_thai: 'huy', tu_agent: true }),
])
la('chỉ đếm việc đã xong', t.tong === 4, String(t.tong))
la('phần trăm AI đúng', t.phanTramAI === 75, String(t.phanTramAI))
// Chia cho 0 là lỗi kinh điển của biểu đồ tròn: phòng mới mở chưa xong việc nào.
la('phòng chưa xong việc nào thì 0%, không phải NaN',
   tiLeAI([]).phanTramAI === 0 && !Number.isNaN(tiLeAI([]).phanTramAI))

// ---------------------------------------------------------------- việc kẹt

const ket = vieckKet([
  v({ trang_thai: 'cho_nguoi', han: '2027-01-20' }),
  v({ trang_thai: 'chua_lam', han: '2027-01-05' }),       // trễ
  v({ trang_thai: 'cho_nguoi', han: null }),              // chờ, không hạn
  v({ trang_thai: 'chua_lam', han: '2027-01-25' }),       // còn hạn, không kẹt
  v({ trang_thai: 'xong', han: '2027-01-01' }),
  v({ trang_thai: 'huy', han: '2027-01-01' }),
], HOM_NAY)
la('đếm đúng việc kẹt', ket.length === 3, String(ket.length))
la('hạn gần nhất đứng đầu', ket[0].han === '2027-01-05', String(ket[0].han))
la('việc không có hạn xuống cuối', ket[2].han === null)
la('việc còn hạn, chưa chờ ai thì không kẹt',
   ket.every((k) => k.han !== '2027-01-25'))

console.log(`thống kê phòng: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
