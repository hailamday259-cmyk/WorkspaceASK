/**
 * Kiểm phần đọc tệp skill và phần dán tiêu chí vào prompt.
 *
 * Chỗ dễ sai mà hại nhất: để nội dung skill lọt vào prompt mà KHÔNG nói rõ
 * nó là tiêu chí — model sẽ tưởng đó là dữ liệu cần tóm tắt, rồi tóm tắt
 * chính cái skill thay vì làm theo nó.
 */
import { docSkillMd, maHopLe, maTuTen, tachDau, tieuDeDau, boDau } from '../docSkillMd'
import { ghepChuan, khoiChuan, TOI_DA_MOI_CHUAN } from '../ghepChuan'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}
const ok = (r: ReturnType<typeof docSkillMd>) => ('loi' in r ? null : r)
const loi = (r: ReturnType<typeof docSkillMd>) => ('loi' in r ? r.loi : '')

// ----------------------------------------------------------- bỏ dấu, mã
la('bỏ dấu tiếng Việt', boDau('Kiểm tra kỹ thuật') === 'kiem tra ky thuat', boDau('Kiểm tra kỹ thuật'))
la('đ thành d', boDau('Đo lường') === 'do luong', boDau('Đo lường'))
la('mã từ tên tiếng Việt', maTuTen('Audit kỹ thuật website') === 'audit-ky-thuat-website',
   maTuTen('Audit kỹ thuật website'))
la('bỏ ký tự lạ khỏi mã', maTuTen('SEO (tổng thể) 2026!') === 'seo-tong-the-2026',
   maTuTen('SEO (tổng thể) 2026!'))
la('không để gạch thừa hai đầu', !maTuTen('— Viết bài —').startsWith('-'))
la('mã hợp lệ', maHopLe('viet-bai-chuan'))
la('mã có dấu cách là KHÔNG hợp lệ', !maHopLe('viet bai'))
la('mã có chữ hoa là KHÔNG hợp lệ', !maHopLe('VietBai'))
la('mã một ký tự là KHÔNG hợp lệ', !maHopLe('a'))

// ------------------------------------------------------------ phần đầu
{
  const { dau: d, than } = tachDau('---\nten: Viết bài\nma: viet-bai\nagent: content\n---\n\n# Nội dung\nBước 1.')
  la('đọc được ten', d.ten === 'Viết bài', d.ten)
  la('đọc được ma', d.ma === 'viet-bai')
  la('đọc được agent', d.agent === 'content')
  la('thân KHÔNG còn phần đầu', !than.includes('ten:') && than.includes('Bước 1.'), than.slice(0,60))
  la('bỏ nháy quanh giá trị', tachDau('---\nten: "Có nháy"\n---\nx').dau.ten === 'Có nháy')
  la('không có phần đầu thì giữ nguyên văn',
     tachDau('# Chỉ có thân\nnội dung').than === '# Chỉ có thân\nnội dung')
  la('lấy tiêu đề đầu', tieuDeDau('abc\n# Tiêu đề thật\n# Sau nữa') === 'Tiêu đề thật')
  la('không có tiêu đề thì null', tieuDeDau('chỉ là chữ') === null)
}

// ---------------------------------------------------------- đọc cả tệp
{
  const r = ok(docSkillMd('bo-qua.md', '---\nten: Audit kỹ thuật\nma: cn-audit\nagent: technical-seo\n---\n\n## Bước 1\nCrawl toàn site.'))
  la('đọc được skill đủ phần đầu', r !== null)
  la('lấy đúng mã từ phần đầu', r?.ma === 'cn-audit', r?.ma)
  la('lấy đúng tên', r?.ten === 'Audit kỹ thuật')
  la('lấy đúng agent', r?.agent_ma === 'technical-seo')
  la('nội dung giữ nguyên các bước', r?.noi_dung.includes('Crawl toàn site.') === true)
  la('nội dung KHÔNG chứa lại phần đầu', r?.noi_dung.includes('agent:') === false)
}
{
  // Không có phần đầu: lấy tên từ tiêu đề, mã tự sinh.
  const r = ok(docSkillMd('ky-thuat.md', '# Viết bài chuẩn SEO\n\nMở bài ngắn.'))
  la('không có phần đầu vẫn đọc được', r !== null, loi(docSkillMd('a.md', '# X\ny')))
  la('tên lấy từ tiêu đề', r?.ten === 'Viết bài chuẩn SEO', r?.ten)
  la('mã tự sinh từ tên', r?.ma === 'viet-bai-chuan-seo', r?.ma)
  la('không có agent thì null', r?.agent_ma === null)
}
{
  // Không tiêu đề, không phần đầu → lấy tên tệp.
  const r = ok(docSkillMd('quy-trinh-onpage.md', 'Chỉ có chữ, không tiêu đề.'))
  la('tên lấy từ tên tệp', r?.ten === 'quy-trinh-onpage', r?.ten)
}

// ------------------------------------------------------------- ca hỏng
la('tệp rỗng thì báo lỗi', /rỗng/.test(loi(docSkillMd('a.md', '   '))))
la('chỉ có phần đầu thì báo lỗi',
   /không có nội dung/.test(loi(docSkillMd('a.md', '---\nten: X\n---\n'))))
la('tệp quá dài thì báo lỗi, KHÔNG cắt lặng lẽ',
   /quá/.test(loi(docSkillMd('a.md', 'x'.repeat(200_000)))))
la('tên toàn ký tự lạ thì ĐÒI mã, không bịa',
   /Thêm dòng/.test(loi(docSkillMd('«».md', '# «»\n\nnội dung'))))

// ------------------------------------------- dán tiêu chí vào prompt
la('không chọn skill nào thì không thêm gì', khoiChuan([]) === '')
{
  const k = khoiChuan([{ ma: 'cn-audit', ten: 'Audit kỹ thuật', noi_dung: 'Phải crawl toàn site.' }])
  la('nói rõ đây là TIÊU CHÍ BẮT BUỘC', k.includes('TIÊU CHÍ BẮT BUỘC'), k.slice(0, 80))
  la('có nội dung skill', k.includes('Phải crawl toàn site.'))
  la('ghi cả tên và mã skill', k.includes('Audit kỹ thuật') && k.includes('cn-audit'))
  la('CẤM bịa số liệu, dù skill nói gì', /bịa số liệu/.test(k))
  la('CẤM tự ghi CSDL không qua duyệt', /vẫn phải để người dùng duyệt/.test(k))
  la('bảo nói rõ khi thiếu dữ liệu, đừng điền bừa', /đừng điền bừa/.test(k))
  la('có đóng khối, để model biết chỗ nào hết tiêu chí', k.includes('HẾT TIÊU CHÍ'))
}
{
  const hai = khoiChuan([
    { ma: 'a', ten: 'A', noi_dung: 'luật A' },
    { ma: 'b', ten: 'B', noi_dung: 'luật B' },
  ])
  la('chọn hai skill thì có cả hai', hai.includes('luật A') && hai.includes('luật B'))
  la('mỗi skill một khối riêng', (hai.match(/### SKILL:/g) || []).length === 2)
}
{
  const dai = khoiChuan([{ ma: 'a', ten: 'A', noi_dung: 'x'.repeat(TOI_DA_MOI_CHUAN + 500) }])
  la('skill quá dài thì cắt', dai.length < TOI_DA_MOI_CHUAN + 2000)
  la('và NÓI RÕ là đã cắt, không giấu', /cắt bớt/.test(dai))
}
{
  const c = ghepChuan([{ ma: 'a', ten: 'A', noi_dung: 'luật A' }], 'Viết 3 bài')
  la('câu của người dùng nằm SAU khối tiêu chí',
     c.indexOf('TIÊU CHÍ') < c.indexOf('Viết 3 bài'))
  la('giữ nguyên câu của người dùng', c.includes('Viết 3 bài'))
  la('không chọn skill thì câu giữ nguyên hoàn toàn',
     ghepChuan([], 'Viết 3 bài') === 'Viết 3 bài')
}

console.log(`\nskill: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
