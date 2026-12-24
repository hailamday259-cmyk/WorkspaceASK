/**
 * Skill dạy model tìm dòng nào thì mã phải sinh ra ĐÚNG dòng ấy.
 *
 * Đây là chỗ hỏng lặng lẽ nhất: đổi câu chữ trong mã, skill vẫn dạy theo
 * câu cũ, model đi tìm một dòng không còn tồn tại và kết luận sai. Không
 * có bộ kiểm nào khác bắt được, vì cả hai bên đều "chạy đúng" riêng rẽ.
 */
import { catTheoSheet } from '../catBang'
import { SKILL_CO_SAN } from '../skillCoSan'

let dau = 0, hong = 0
const la = (t: string, ok: boolean, ct = '') => {
  if (ok) { dau++; return }
  hong++; console.error(`HỎNG: ${t}${ct ? ' — ' + ct : ''}`)
}

const skill = SKILL_CO_SAN.find((s) => s.ma === 'doc_bang_csv_xlsx')
la('có skill đọc bảng trong mã nguồn', !!skill)

const so = (ten: string[]) =>
  `Sổ Excel có ${ten.length} sheet có dữ liệu: ${ten.join(', ')}.\n\n`
  + ten.map((t) => `### SHEET: ${t}\nSTT,Việc\n1,Làm gì đó`).join('\n\n')

if (skill) {
  const t = skill.noi_dung

  // --- dấu mà skill bảo model dò, phải là dấu mã thật sự in ra ---
  la('skill dạy dò dấu ### SHEET:', t.includes('### SHEET:'))
  la('mã thật in ra dấu ### SHEET:',
     catTheoSheet(so(['Tổng quan']), 'hỏi gì đó', 100_000).chu.includes('### SHEET: Tổng quan'))

  const thieu = catTheoSheet(so(['Tổng quan', 'Bảng từ khoá']),
    'soạn việc theo sheet Công việc tuần T1/2027', 100_000).chu
  la('mã in ra lời báo "không sheet nào mang tên đó"', /KHÔNG sheet nào/.test(thieu), thieu.slice(-200))
  la('skill dạy đúng dấu đó', t.includes('KHÔNG sheet nào'))
  la('mã nêu tên thật của mọi sheet kèm theo', thieu.includes('Tổng quan, Bảng từ khoá'))

  const dai = 'x'.repeat(4000)
  const cat = catTheoSheet(
    `Sổ Excel có 2 sheet có dữ liệu: A, B.\n\n### SHEET: A\n${dai}\n\n### SHEET: B\n${dai}`,
    'tóm tắt', 4300)
  la('mã in ra lời báo "CHƯA GỬI ... SHEET"', /CHƯA GỬI \d+ SHEET/.test(cat.chu), cat.chu.slice(-160))
  la('skill dạy đúng dấu đó', t.includes('CHƯA GỬI'))

  // --- hai lý do phải được dạy là KHÁC NHAU, vì lời khuyên ngược nhau ---
  la('skill phân biệt rõ hai lý do', /Hai lý do khác hẳn nhau/.test(t))
  la('skill cấm nói "chưa được gửi" cho trường hợp sổ không có sheet',
     /không nói «nội dung sheet chưa được gửi»/.test(t))

  // --- bài học về dấu gạch chéo, thứ gây ra chính lỗi người dùng gặp ---
  la('skill nói rõ Excel không cho dấu / trong tên sheet',
     t.includes('không cho') && t.includes('/ ? *'))
  la('skill dạy khớp tên bỏ qua dấu câu', /Bỏ qua dấu câu và khoảng trắng/.test(t))
  la('skill dạy gọi sheet bằng tên thật khi hai tên khác nhau',
     /gọi sheet bằng tên thật/.test(t))

  // --- luật cứng phải còn nguyên trong mọi skill ---
  la('skill vẫn mang luật cứng không bịa số liệu', t.includes('Không bịa số liệu'))
}

// --- mọi skill trong kho đều phải mang luật cứng ---
for (const s of SKILL_CO_SAN) {
  if (!s.ma.startsWith('doc_') && !s.ma.startsWith('lap_')) continue
  la(`skill ${s.ma} mang luật cứng`, s.noi_dung.includes('Không bịa số liệu'), s.ma)
}

console.log(`\nskillKhopMa: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
