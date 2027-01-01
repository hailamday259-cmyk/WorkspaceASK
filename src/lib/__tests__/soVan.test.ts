import { demSo, soVan, TRAN_DONG } from '../soVan'

let dau = 0, hong = 0
function la(dieu: boolean, ten: string, them = '') {
  if (dieu) { dau++; console.log(`  ✓ ${ten}`) }
  else { hong++; console.log(`  ✗ HỎNG ${ten}${them ? ' — ' + them : ''}`) }
}
const chu = (s: ReturnType<typeof soVan>) =>
  s.map((d) => (d.loai === 'giu' ? ' ' : d.loai === 'them' ? '+' : '-') + d.chu).join('\n')

console.log('\n--- so văn theo dòng ---')

la(soVan('a\nb', 'a\nb').every((d) => d.loai === 'giu'), 'hai bản giống hệt thì không có gì đổi')
la(soVan('', '').length === 1, 'hai bản rỗng vẫn trả về một dòng rỗng')

{
  const s = soVan('a\nb\nc', 'a\nX\nc')
  la(chu(s) === ' a\n-b\n+X\n c', 'đổi một dòng giữa', chu(s))
  const d = demSo(s)
  la(d.them === 1 && d.bo === 1 && d.giu === 2, 'đếm đúng', JSON.stringify(d))
}

{
  // Chèn thêm dòng là ca hay gặp nhất với văn skill: thêm một gạch đầu dòng.
  const s = soVan('- một\n- hai', '- một\n- một rưỡi\n- hai')
  la(chu(s) === ' - một\n+- một rưỡi\n - hai', 'chèn thêm một dòng', chu(s))
  la(demSo(s).bo === 0, 'chèn thêm thì KHÔNG báo là xoá dòng nào')
}

{
  const s = soVan('a\nb\nc', 'a\nc')
  la(chu(s) === ' a\n-b\n c', 'xoá một dòng', chu(s))
}

{
  // Văn cũ rỗng: mọi thứ là thêm. Đừng báo là "đổi".
  const s = soVan('', 'a\nb')
  la(demSo(s).bo <= 1 && demSo(s).them >= 2, 'bản cũ rỗng thì gần như toàn là thêm',
     JSON.stringify(demSo(s)))
}

{
  // Trần: quá dài thì nói thẳng, không trả bảng sai.
  const dai = Array.from({ length: TRAN_DONG + 1 }, (_, i) => `d${i}`).join('\n')
  const s = soVan(dai, dai + '\nthem')
  la(s.length === 3 && s.some((x) => x.chu.includes('Quá dài')),
     'quá dài thì nói thẳng là không so được', String(s.length))
}

{
  // Dòng trùng lặp nhiều lần — chỗ dễ làm thuật toán so lệch.
  const s = soVan('x\nx\nx', 'x\nx')
  la(demSo(s).giu === 2 && demSo(s).bo === 1, 'ba dòng giống nhau bớt còn hai',
     JSON.stringify(demSo(s)))
}

console.log(`\nso văn: ${dau} đậu, ${hong} hỏng`)
if (hong > 0) throw new Error(`${hong} phép hỏng`)
