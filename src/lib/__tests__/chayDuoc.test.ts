/**
 * Kiểm điều kiện "AI chạy được việc này".
 *
 * Quan trọng vì nó quyết định cả nút trên từng dòng lẫn ô chọn để chạy hàng
 * loạt. Sai một nhánh là người dùng tích được việc rồi bấm chạy mới biết hỏng.
 */
import { chayDuoc, NHAN_LY_DO, type LyDoKhongChay } from '../chayDuoc'
import type { ChuanSkill, Nguoi, VaiTro } from '../database.types'
import type { TaskHinh } from '../ganDuLieu'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}

const BUOC_AI = 'Ai làm: AI làm, người duyệt\nBẰNG CHỨNG: trích dữ liệu công cụ.'
const BUOC_NGUOI = 'Ai làm: Người làm\nHọp với khách rồi chốt phạm vi.'

const c = (x: Partial<ChuanSkill> = {}): ChuanSkill => ({
  id: 'c1', ma: 'cn_technical_crawl_audit', ten: 'Audit 26 hạng mục',
  noi_dung: BUOC_AI, phien_ban: 1, dang_dung: true, tao_luc: '', sua_luc: '', ...x,
})
const t = (x: Partial<TaskHinh> = {}): TaskHinh => ({
  code: 'V-1', name: 'Việc', group: 'Nhóm', owner: 'A',
  start: 1, end: 2, status: 'chua_lam',
  id: 'v1', chuan_ma: 'cn_technical_crawl_audit', nguoi_lam_id: 'n1', ...x,
})
const nguoi = (vai_tro: VaiTro, id = 'n1'): Pick<Nguoi, 'id' | 'vai_tro'> => ({ id, vai_tro })
const bc = (x: Partial<Parameters<typeof chayDuoc>[1]> = {}) => ({
  demo: false, toi: nguoi('quan_tri'), chuan: [c()], ...x,
})

/* ---------------------------- các ca chạy được ---------------------------- */
la('quản trị chạy được', chayDuoc(t(), bc()).chay)
la('quản lý chạy được', chayDuoc(t(), bc({ toi: nguoi('quan_ly', 'nQL') })).chay)
la('nhân viên được giao chính việc này thì chạy được',
   chayDuoc(t({ nguoi_lam_id: 'nNV' }), bc({ toi: nguoi('nhan_vien', 'nNV') })).chay)
la('chạy được thì không có lý do từ chối', chayDuoc(t(), bc()).ly_do === null)
la('chạy được thì trả luôn bước chuẩn đã tra',
   chayDuoc(t(), bc()).buoc?.ma === 'cn_technical_crawl_audit')

/* --------------------------- các ca không chạy ---------------------------- */
const ca: [string, LyDoKhongChay, ReturnType<typeof chayDuoc>][] = [
  ['chế độ demo', 'demo', chayDuoc(t(), bc({ demo: true }))],
  ['việc chưa có trong CSDL', 'thieu_id', chayDuoc(t({ id: undefined }), bc())],
  ['việc chưa gắn bước chuẩn', 'khong_co_buoc', chayDuoc(t({ chuan_ma: null }), bc())],
  ['mã bước không có trong kho skill', 'khong_biet_buoc',
   chayDuoc(t({ chuan_ma: 'ma_la_hoac' }), bc())],
  ['bước này người làm', 'nguoi_lam',
   chayDuoc(t(), bc({ chuan: [c({ noi_dung: BUOC_NGUOI })] }))],
  ['nhân viên khác, không phải người được giao', 'khong_du_quyen',
   chayDuoc(t({ nguoi_lam_id: 'nNV' }), bc({ toi: nguoi('nhan_vien', 'nKHAC') }))],
  ['chỉ xem', 'khong_du_quyen', chayDuoc(t(), bc({ toi: nguoi('chi_xem') }))],
  ['chưa đăng nhập', 'khong_du_quyen', chayDuoc(t(), bc({ toi: null }))],
]
for (const [ten, lyDo, kq] of ca) {
  la(`${ten}: không chạy`, kq.chay === false)
  la(`${ten}: đúng lý do`, kq.ly_do === lyDo, String(kq.ly_do))
}

/* ------------------------------- biên khác -------------------------------- */
la('việc chưa giao ai, nhân viên không chạy được',
   chayDuoc(t({ nguoi_lam_id: null }), bc({ toi: nguoi('nhan_vien', 'nNV') })).chay === false)
la('việc chưa giao ai, quản trị vẫn chạy được',
   chayDuoc(t({ nguoi_lam_id: null }), bc()).chay)
la('kho skill rỗng thì không chạy', chayDuoc(t(), bc({ chuan: [] })).ly_do === 'khong_biet_buoc')
// Kiểm demo chặn TRƯỚC mọi thứ khác: demo không có máy chủ, nên dù thiếu id hay
// sai quyền thì lý do hiện ra vẫn phải là demo, cho người đọc hiểu đúng.
la('demo chặn trước cả thiếu id',
   chayDuoc(t({ id: undefined }), bc({ demo: true, toi: null })).ly_do === 'demo')
la('mọi lý do đều có nhãn tiếng Việt',
   ca.every(([, l]) => typeof NHAN_LY_DO[l] === 'string' && NHAN_LY_DO[l].length > 0))

console.log(`chạy được: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
