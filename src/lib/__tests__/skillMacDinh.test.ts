/**
 * Kiểm phần tự chọn skill theo tác vụ.
 *
 * Hai hướng hỏng phải canh đều: KHÔNG áp khi đáng lẽ phải áp (người dùng
 * mất tiêu chí nghề), và áp bừa khi không nên (câu chạy theo tiêu chí
 * chẳng liên quan, mà người dùng không ngờ tới).
 */
import { cauNoiSkill, laTepBang, skillMacDinh } from '../agent/skillMacDinh'

let dau = 0, hong = 0
const la = (t: string, ok: boolean, ct = '') => {
  if (ok) { dau++; return }
  hong++; console.error(`HỎNG: ${t}${ct ? ' — ' + ct : ''}`)
}

const KHO = ['lap_ke_hoach_seo_geo',
  'lap_lich_tu_ke_hoach', 'doc_bang_csv_xlsx', 'v62_2_3_plan_tong_the',
  'v62_1_4_ke_hoach_onsite', 'cn_technical_crawl_audit', 'cn_layout_audit',
  'cn_onpage_fix_spec']
const ma = (cau: string, tep: string[] = [], chon: string[] = []) =>
  skillMacDinh(cau, tep, KHO, chon).map((x) => x.ma)

// ------------------------------------------------------- nhận ra tệp bảng
la('.xlsx là bảng', laTepBang('Bao cao SEO.xlsx'))
la('.csv là bảng', laTepBang('tu-khoa.csv'))
la('.XLSX viết hoa vẫn là bảng', laTepBang('A.XLSX'))
la('.txt không phải bảng', !laTepBang('ghi-chu.txt'))
la('tên không có đuôi thì không phải bảng', !laTepBang('baocao'))

// -------------------------------------------------------------- lên lịch
la('câu lên lịch → skill lập lịch',
   ma('Tạo timeline 15 việc SEO cho tuần sau').includes('lap_lich_tu_ke_hoach'))
la('câu "soạn lịch công việc" → skill lập lịch',
   ma('Soạn lịch công việc tháng 1/2027').includes('lap_lich_tu_ke_hoach'))
la('câu "tạo việc" → skill lập lịch',
   ma('Tạo việc viết 3 bài cho dự án A').includes('lap_lich_tu_ke_hoach'))
la('gõ KHÔNG DẤU vẫn nhận ra',
   ma('soan lich cong viec thang 1').includes('lap_lich_tu_ke_hoach'))

// ---------------------------------------------- tệp bảng thì luôn áp skill đọc bảng
la('đính kèm .xlsx → skill đọc bảng',
   ma('tóm tắt giúp tôi', ['Bao cao.xlsx']).includes('doc_bang_csv_xlsx'))
la('đính kèm .txt thì KHÔNG áp skill đọc bảng',
   !ma('tóm tắt giúp tôi', ['ghi-chu.txt']).includes('doc_bang_csv_xlsx'))
{
  const r = ma('Soạn lịch công việc theo sheet trong tệp', ['Bao cao.xlsx'])
  la('vừa lên lịch vừa có bảng thì áp CẢ HAI skill', r.length === 2, r.join(','))
  la('skill đọc bảng đứng trước, vì phải đọc được rồi mới lên lịch',
     r[0] === 'doc_bang_csv_xlsx', r.join(','))
}

// -------------------------------------------------------- các tác vụ khác
la('audit technical → skill audit kỹ thuật',
   ma('Audit technical cho website dự án A').includes('cn_technical_crawl_audit'))
la('audit bố cục → skill audit bố cục',
   ma('Audit bố cục trang chủ').includes('cn_layout_audit'))
la('plan tổng thể → skill plan tổng thể',
   ma('Dựng plan tổng thể cho dự án A').includes('v62_2_3_plan_tong_the'))
la('kế hoạch onsite → skill onsite',
   ma('Lên kế hoạch onsite cho dự án A').includes('v62_1_4_ke_hoach_onsite'))

// -------------------------------------- KHÔNG áp bừa, đây là nửa quan trọng
la('câu hỏi vu vơ thì không áp skill nào', ma('hôm nay có gì mới không').length === 0,
   ma('hôm nay có gì mới không').join(','))
la('câu hỏi về dữ liệu cũng không áp', ma('dự án A còn bao nhiêu việc chưa xong').length === 0)
la('NGƯỜI DÙNG ĐÃ CHỌN TAY thì không áp gì thêm',
   ma('Tạo timeline 15 việc', ['a.xlsx'], ['cn_layout_audit']).length === 0)

// ------------------------------------------ kho chưa có skill thì không bịa
la('kho trống thì không áp gì',
   skillMacDinh('Tạo timeline 15 việc', ['a.xlsx'], []).length === 0)
la('kho thiếu đúng skill đó thì bỏ qua, không áp skill khác thay',
   skillMacDinh('Tạo timeline 15 việc', [], ['cn_layout_audit']).length === 0)

// ----------------------------------------------------- câu nói cho người dùng
{
  const ds = skillMacDinh('Soạn lịch theo tệp', ['a.xlsx'], KHO)
  const s = cauNoiSkill(ds, (m) => m === 'doc_bang_csv_xlsx' ? 'Đọc bảng' : 'Lập lịch')
  la('có nêu tên skill', s.includes('Đọc bảng') && s.includes('Lập lịch'), s)
  la('có nêu lý do', s.includes('tệp bảng'), s)
  la('có mách cách chọn tay', s.includes('+ Skill'), s)
  la('không áp gì thì không nói gì', cauNoiSkill([], (m) => m) === '')
}

console.log(`\nskillMacDinh: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)

// ---------------------------------- skill nào được gắn vào từng việc tạo ra
{
  const { chuanChoViec } = await import('../agent/skillMacDinh')
  la('một skill nghề thì gắn chính nó',
     chuanChoViec(['lap_lich_tu_ke_hoach']) === 'lap_lich_tu_ke_hoach')
  la('đọc bảng + lập lịch thì gắn SKILL NGHỀ, không gắn skill đọc bảng',
     chuanChoViec(['doc_bang_csv_xlsx', 'lap_lich_tu_ke_hoach']) === 'lap_lich_tu_ke_hoach',
     String(chuanChoViec(['doc_bang_csv_xlsx', 'lap_lich_tu_ke_hoach'])))
  la('CHỈ có skill đọc bảng thì đành gắn nó, còn hơn để trống',
     chuanChoViec(['doc_bang_csv_xlsx']) === 'doc_bang_csv_xlsx')
  la('không skill nào thì trả null', chuanChoViec([]) === null)
  la('nhiều skill nghề thì lấy cái đầu',
     chuanChoViec(['cn_layout_audit', 'lap_lich_tu_ke_hoach']) === 'cn_layout_audit')
}

console.log(`skillMacDinh (gắn vào việc): ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)


// ------------------------------------------- skill lập kế hoạch SEO/GEO
//
// Đây là CÂU THẬT người dùng gửi trong ảnh báo lỗi. Trước đây nó không khớp
// luật nào, nên chat báo "không skill nào khớp" dù kho có skill lập lịch.
la('CÂU THẬT trong ảnh lỗi nay khớp skill kế hoạch',
   ma('Soan ke hoach SEO 3 thang cho du an X theo tep dinh kem')
     .includes('lap_ke_hoach_seo_geo'))
la('và khớp cả skill lập lịch — hai skill bù nhau, không thay nhau',
   ma('Soan ke hoach SEO 3 thang cho du an X')
     .includes('lap_lich_tu_ke_hoach'))
la('câu nhắc timeline cũng khớp',
   ma('Dung lich viec theo sheet TIMELINE GIAI DOAN 2')
     .includes('lap_ke_hoach_seo_geo'))
la('câu nhắc lộ trình cũng khớp',
   ma('Len lo trinh 6 thang cho du an A').includes('lap_ke_hoach_seo_geo'))
la('tệp .xlsx kèm kế hoạch thì áp cả skill đọc bảng',
   ma('Soan ke hoach theo tep', ['timeline.xlsx'])
     .includes('doc_bang_csv_xlsx'))

// Hướng hỏng ngược: áp bừa. Câu không dính dáng kế hoạch thì đừng khớp.
la('câu audit KHÔNG kéo theo skill kế hoạch',
   !ma('Audit ky thuat website vi-du.vn').includes('lap_ke_hoach_seo_geo'))
la('câu báo nghỉ KHÔNG kéo theo skill kế hoạch',
   !ma('Toi xin nghi phep thu 5 tuan sau').includes('lap_ke_hoach_seo_geo'))
la('người dùng đã chọn tay thì KHÔNG áp gì cả',
   ma('Soan ke hoach SEO 3 thang', [], ['cn_layout_audit']).length === 0)

// Kho chưa nạp thì im, chứ không gửi một mã trống để model đoán.
la('kho trống thì không áp skill kế hoạch',
   skillMacDinh('Soan ke hoach SEO 3 thang', [], []).length === 0)

console.log(`skillMacDinh (kế hoạch SEO/GEO): ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
