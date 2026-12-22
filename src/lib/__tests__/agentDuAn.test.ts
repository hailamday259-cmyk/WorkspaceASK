/**
 * Kiểm phần ghép màn Agent của dự án.
 *
 * Chỗ dễ sai và sai thì nguy: "luồng dùng được" phải CÓ CĂN CỨ. Nói một chuẩn
 * nghề dùng được ở dự án trong khi agent giữ chuẩn đó chưa tham gia, hoặc khi
 * chuẩn không khai agent nào, là nói không có căn cứ — rồi người ta giao việc
 * theo đó.
 */
import {
  aiNhanDuoc, daChon, demNhanSu, gomTheoNhom, gopAgent, luongChoDuAn, TEN_NHOM,
} from '../agentDuAn'
import type { Agent, AgentDuAn, ChuanSkill, Nguoi } from '../database.types'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}

const ag = (ma: string, thu_tu: number, nhom = 'seo'): Agent =>
  ({ ma, ten: 'Agent ' + ma, nhom, mo_ta: null, thu_tu, dang_dung: true })
const ad = (agent_ma: string, nguoi_phu_trach_id: string | null = null): AgentDuAn =>
  ({ id: 'ad-' + agent_ma, du_an_id: 'da1', agent_ma, nguoi_phu_trach_id,
     ghi_chu: null, nguoi_them_id: null, tao_luc: '', sua_luc: '' })
const ch = (ma: string, agent_ma: string | null, dang_dung = true): ChuanSkill =>
  ({ id: 'c-' + ma, ma, ten: 'Chuẩn ' + ma, noi_dung: '', agent_ma,
     phien_ban: 1, dang_dung, tao_luc: '', sua_luc: '' })
const NGUOI: Nguoi[] = [
  { id: 'n1', email: 'a@vi-du.vn', ho_ten: 'Người A', vai_tro: 'nhan_vien',
    quy_gio_ngay: 8, dang_lam: true, tao_luc: '' } as Nguoi,
]

const DANH_MUC = [ag('content', 70), ag('account', 10, 'dieu_phoi'), ag('qc', 80)]

// ------------------------------------------------------------- ghép
const trong = gopAgent(DANH_MUC, [])
la('dự án chưa chọn ai vẫn thấy đủ danh mục', trong.length === 3, String(trong.length))
la('chưa chọn thì ban là null', trong.every((d) => d.ban === null))
la('sắp theo thu_tu, không theo thứ tự truyền vào',
   trong.map((d) => d.agent.ma).join(',') === 'account,content,qc',
   trong.map((d) => d.agent.ma).join(','))

const co = gopAgent(DANH_MUC, [ad('content', 'n1')], NGUOI)
const dContent = co.find((d) => d.agent.ma === 'content')!
la('agent đã chọn thì có ban', dContent.ban !== null)
la('gắn đúng người phụ trách', dContent.nguoiPhuTrach?.ho_ten === 'Người A')
la('agent khác không bị lây', co.filter(daChon).length === 1)

const khuyet = gopAgent(DANH_MUC, [ad('content', 'khong-co-nguoi-nay')], NGUOI)
la('người phụ trách không tìm thấy thì để null, không vỡ',
   khuyet.find((d) => d.agent.ma === 'content')!.nguoiPhuTrach === null)

const la_thua = gopAgent(DANH_MUC, [ad('agent-da-go')])
la('agent đã gỡ khỏi danh mục thì không dựng dòng ma', la_thua.length === 3)

// ------------------------------------------------------------ đếm
la('chưa chọn ai: 0 và 0',
   demNhanSu(trong).daChon === 0 && demNhanSu(trong).coNguoi === 0)
const d2 = demNhanSu(gopAgent(DANH_MUC, [ad('content', 'n1'), ad('qc')], NGUOI))
la('đếm đúng: chọn 2, có người 1',
   d2.daChon === 2 && d2.coNguoi === 1, JSON.stringify(d2))
la('coNguoi không bao giờ vượt daChon', d2.coNguoi <= d2.daChon)

// ------------------------------- luồng dùng được: phải có căn cứ
const CHUAN = [ch('c1', 'content'), ch('c2', 'qc'), ch('c3', null), ch('c4', 'offpage')]
const chon1 = gopAgent(DANH_MUC, [ad('content')])
const l1 = luongChoDuAn(chon1, CHUAN)
la('chỉ hiện luồng của agent ĐÃ tham gia',
   l1.length === 1 && l1[0].ma === 'c1', l1.map((c) => c.ma).join(','))
la('KHÔNG hiện luồng của agent chưa tham gia',
   !luongChoDuAn(chon1, CHUAN).some((c) => c.ma === 'c2'))
la('KHÔNG hiện chuẩn không khai agent nào',
   !luongChoDuAn(chon1, CHUAN).some((c) => c.ma === 'c3'))
la('KHÔNG hiện chuẩn của agent ngoài danh mục dự án',
   !luongChoDuAn(chon1, CHUAN).some((c) => c.ma === 'c4'))
la('chưa chọn agent nào thì không có luồng nào',
   luongChoDuAn(trong, CHUAN).length === 0)
la('chuẩn đã tắt thì không hiện',
   luongChoDuAn(chon1, [ch('c1', 'content', false)]).length === 0)
la('chọn thêm agent thì luồng nhiều lên',
   luongChoDuAn(gopAgent(DANH_MUC, [ad('content'), ad('qc')]), CHUAN).length === 2)

// ------------------------------------------------------------ nhóm
const cum = gomTheoNhom(gopAgent(DANH_MUC, []))
la('gom thành đúng số cụm', cum.length === 2, JSON.stringify(cum.map((c) => c.nhom)))
la('cụm đầu là nhóm của agent thu_tu nhỏ nhất', cum[0].nhom === 'dieu_phoi')
la('không mất dòng nào khi gom',
   cum.reduce((s, c) => s + c.dong.length, 0) === 3)
la('mọi nhóm trong danh mục đều có tên tiếng Việt',
   ['dieu_phoi', 'seo', 'ads', 'noi_bo'].every((n) => (TEN_NHOM[n] ?? '').length > 0))

// ------------------------------------------- ai nhận vai trò được
{
  const ds: Nguoi[] = [
    { id: 'm1', ho_ten: 'Nhân viên trong dự án', vai_tro: 'nhan_vien' } as Nguoi,
    { id: 'm2', ho_ten: 'Chỉ xem trong dự án',   vai_tro: 'chi_xem'   } as Nguoi,
    { id: 'm3', ho_ten: 'Quản lý trong dự án',   vai_tro: 'quan_ly'   } as Nguoi,
    { id: 'x1', ho_ten: 'Nhân viên NGOÀI dự án', vai_tro: 'nhan_vien' } as Nguoi,
  ]
  const tv = [{ nguoi_id: 'm1' }, { nguoi_id: 'm2' }, { nguoi_id: 'm3' }]
  const duoc = aiNhanDuoc(ds, tv).map((n) => n.id)
  la('mời thành viên làm được việc', duoc.includes('m1') && duoc.includes('m3'),
     duoc.join(','))
  la('KHÔNG mời tài khoản chỉ xem', !duoc.includes('m2'), duoc.join(','))
  la('KHÔNG mời người ngoài dự án', !duoc.includes('x1'), duoc.join(','))
  la('đúng 2 người được mời', duoc.length === 2, String(duoc.length))
  la('dự án chưa có thành viên thì không mời ai', aiNhanDuoc(ds, []).length === 0)
}

console.log(`agent dự án: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
