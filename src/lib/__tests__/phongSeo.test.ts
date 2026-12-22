/**
 * Kiểm phần ghép màn Phòng SEO.
 *
 * Chỗ dễ sai và sai thì nguy: việc KHÔNG gắn chuẩn nghề nào thì không thuộc
 * phòng nào. Xếp bừa nó vào một phòng là nói sai ai chịu trách nhiệm, rồi
 * trưởng phòng đó nhìn danh sách tưởng việc của mình.
 */
import {
  locPhong, phongCuaDuAn, theLoc, theViec, viecCuaPhong, viecKhongPhong,
} from '../phongSeo'
import { gopAgent } from '../agentDuAn'
import type { Agent, AgentDuAn, ChuanSkill, TrangThaiViec, Viec } from '../database.types'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}

const HOM_NAY = '2026-12-22'
const ag = (ma: string, thu_tu: number): Agent =>
  ({ ma, ten: 'Agent ' + ma, nhom: 'seo', mo_ta: null, thu_tu, dang_dung: true })
const ad = (agent_ma: string): AgentDuAn =>
  ({ id: 'ad' + agent_ma, du_an_id: 'da1', agent_ma, nguoi_phu_trach_id: null,
     ghi_chu: null, nguoi_them_id: null, tao_luc: '', sua_luc: '' })
const ch = (ma: string, agent_ma: string | null): ChuanSkill =>
  ({ id: 'c' + ma, ma, ten: 'Chuẩn ' + ma, noi_dung: '', agent_ma, phien_ban: 1,
     dang_dung: true, tao_luc: '', sua_luc: '' })
const vi = (
  id: string, chuan_ma: string | null, trang_thai: TrangThaiViec = 'chua_lam',
  han: string | null = null, nguoi_lam_id: string | null = null,
): Viec => ({
  id, ma: id, ten: 'Việc ' + id, mo_ta: null, du_an_id: 'da1', dinh_muc_id: null,
  nguoi_lam_id, nguoi_tao_id: null, viec_cha_id: null, trang_thai, uu_tien: 1,
  gio_uoc: null, bat_dau: null, han, xong_luc: null, chuan_ma, tu_agent: false,
  tao_luc: '', sua_luc: '',
})

const DANH_MUC = [ag('content', 70), ag('qc', 80), ag('offpage', 90)]
const CHUAN = [ch('1.1', 'content'), ch('1.2', 'content'), ch('4.1', 'qc'),
               ch('9.9', null)]

// ----------------------------------------------------------- phòng
la('phòng là agent ĐÃ tham gia dự án',
   phongCuaDuAn(gopAgent(DANH_MUC, [ad('content'), ad('qc')])).map((a) => a.ma).join(',')
     === 'content,qc')
la('agent chưa tham gia thì không thành phòng',
   !phongCuaDuAn(gopAgent(DANH_MUC, [ad('content')])).some((a) => a.ma === 'qc'))
la('chưa chọn agent nào thì không có phòng nào',
   phongCuaDuAn(gopAgent(DANH_MUC, [])).length === 0)

// ------------------------------------------------- việc của phòng
const VIEC = [
  vi('v1', '1.1'), vi('v2', '1.2'), vi('v3', '4.1'),
  vi('v4', null), vi('v5', '9.9'), vi('v6', 'khong-co-chuan-nay'),
]
la('gom đúng việc theo chuẩn của agent',
   viecCuaPhong(VIEC, CHUAN, 'content').map((v) => v.id).join(',') === 'v1,v2',
   viecCuaPhong(VIEC, CHUAN, 'content').map((v) => v.id).join(','))
la('phòng khác không lấy nhầm việc',
   viecCuaPhong(VIEC, CHUAN, 'qc').map((v) => v.id).join(',') === 'v3')
la('việc KHÔNG gắn chuẩn thì KHÔNG vào phòng nào',
   !viecCuaPhong(VIEC, CHUAN, 'content').some((v) => v.id === 'v4'))
la('việc gắn chuẩn mà chuẩn không khai agent cũng KHÔNG vào phòng nào',
   !['content', 'qc', 'offpage'].some((a) =>
     viecCuaPhong(VIEC, CHUAN, a).some((v) => v.id === 'v5')))
la('phòng không có việc nào thì ra rỗng',
   viecCuaPhong(VIEC, CHUAN, 'offpage').length === 0)

const ngoai = viecKhongPhong(VIEC, CHUAN).map((v) => v.id)
la('nhặt đủ việc không phòng nào nhận',
   ngoai.join(',') === 'v4,v5,v6', ngoai.join(','))
la('việc đã có phòng thì không nằm trong nhóm không phòng',
   !ngoai.includes('v1') && !ngoai.includes('v3'))
la('mọi việc đều được xếp đúng một chỗ, không sót không trùng',
   viecCuaPhong(VIEC, CHUAN, 'content').length
   + viecCuaPhong(VIEC, CHUAN, 'qc').length
   + viecCuaPhong(VIEC, CHUAN, 'offpage').length
   + ngoai.length === VIEC.length)

// ------------------------------------------------------------ lọc
const L = [
  vi('a', '1.1', 'chua_lam'),
  vi('b', '1.1', 'xong'),
  vi('c', '1.1', 'huy'),
  vi('d', '1.1', 'cho_nguoi'),
  vi('e', '1.1', 'dang_lam', '2026-12-01'),
  vi('f', '1.1', 'xong', '2026-12-01'),
  vi('g', '1.1', 'chua_lam', HOM_NAY),
  vi('h', '1.1', 'dang_lam', null, 'n1'),
]
la('việc mở bỏ xong và huỷ',
   locPhong(L, 'mo', HOM_NAY).map((v) => v.id).join(',') === 'a,d,e,g,h',
   locPhong(L, 'mo', HOM_NAY).map((v) => v.id).join(','))
la('chưa giao người chỉ lấy việc chưa có người làm',
   !locPhong(L, 'chua_giao', HOM_NAY).some((v) => v.id === 'h'))
la('cần duyệt lấy đúng trạng thái chờ người',
   locPhong(L, 'can_duyet', HOM_NAY).map((v) => v.id).join(',') === 'd')
la('quá hạn KHÔNG tính việc đã xong',
   !locPhong(L, 'qua_han', HOM_NAY).some((v) => v.id === 'f'))
la('đúng ngày hạn CHƯA tính là quá hạn',
   !locPhong(L, 'qua_han', HOM_NAY).some((v) => v.id === 'g'))
la('việc không có hạn không bị tính quá hạn',
   !locPhong(L, 'qua_han', HOM_NAY).some((v) => v.id === 'a'))
la('quá hạn lấy đúng việc trễ', locPhong(L, 'qua_han', HOM_NAY).map((v) => v.id).join(',') === 'e')

const the = theLoc(L, HOM_NAY)
la('dải thẻ đủ bốn mục', the.length === 4)
la('số trên thẻ khớp với kết quả lọc',
   the.every((t) => t.so === locPhong(L, t.id, HOM_NAY).length))
la('danh sách rỗng thì mọi thẻ đều 0',
   theLoc([], HOM_NAY).every((t) => t.so === 0))

// ------------------------------------------------------- nhãn việc
la('chờ duyệt hiện đúng nhãn', theViec(vi('x', null, 'cho_nguoi'), HOM_NAY).nhan === 'Chờ duyệt')
la('AI đang chạy hiện đúng nhãn', theViec(vi('x', null, 'ai_dang_chay'), HOM_NAY).nhan === 'AI đang chạy')
la('quá hạn ĐÈ LÊN "Cần làm"',
   theViec(vi('x', null, 'chua_lam', '2026-12-01'), HOM_NAY).nhan === 'Quá hạn')
la('quá hạn đè lên "Đang làm"',
   theViec(vi('x', null, 'dang_lam', '2026-12-01'), HOM_NAY).nhan === 'Quá hạn')
la('việc XONG quá hạn vẫn là Xong, không phải Quá hạn',
   theViec(vi('x', null, 'xong', '2026-12-01'), HOM_NAY).nhan === 'Xong')
la('việc huỷ quá hạn vẫn là Đã huỷ',
   theViec(vi('x', null, 'huy', '2026-12-01'), HOM_NAY).nhan === 'Đã huỷ')
la('đúng ngày hạn vẫn là Cần làm',
   theViec(vi('x', null, 'chua_lam', HOM_NAY), HOM_NAY).nhan === 'Cần làm')
la('quá hạn tô đỏ', theViec(vi('x', null, 'chua_lam', '2026-12-01'), HOM_NAY).tone === 'red')

console.log(`phòng seo: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
