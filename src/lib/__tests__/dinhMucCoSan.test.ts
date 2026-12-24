/**
 * Bảng định mức giờ phải tra được, không chỉ phải tồn tại.
 *
 * App tra định mức bằng cách so tên việc với tên định mức, và nếu HAI dòng
 * khớp ngang nhau thì nó bỏ cả hai, quay về tạm tính 2 giờ. Nghĩa là đặt
 * tên cẩu thả làm hỏng bảng mà không ai thấy: bảng vẫn đầy, giờ vẫn sai.
 *
 * Bộ kiểm này chốt bốn điều:
 *   1. tệp sinh ra khớp tệp .sql (không ai sửa tay rồi quên chạy lại);
 *   2. không mã trùng, không tên trùng sau khi bỏ dấu;
 *   3. mọi dòng có giờ dương và hợp lý (không ai gõ nhầm 60 thành 600);
 *   4. tra đúng tên đầy đủ của MỌI dòng đều ra đúng dòng đó — đây là điều
 *      quan trọng nhất, vì nó chứng minh cả bảng dùng được.
 */
import { readFileSync } from 'node:fs'
import { DINH_MUC_CO_SAN, SO_DINH_MUC_CO_SAN } from '../dinhMucCoSan'

let dau = 0, hong = 0
const la = (t: string, ok: boolean, ct = '') => {
  if (ok) { dau++; return }
  hong++; console.error(`HỎNG: ${t}${ct ? ' — ' + ct : ''}`)
}

/* -------------------------------------------------- 1. khớp tệp nguồn */
const sql = readFileSync('supabase/seed/dinh_muc_viec.sql', 'utf8')
la('số dòng trong mã khớp hằng số', DINH_MUC_CO_SAN.length === SO_DINH_MUC_CO_SAN,
   `${DINH_MUC_CO_SAN.length} vs ${SO_DINH_MUC_CO_SAN}`)
const thieuTrongSql = DINH_MUC_CO_SAN.filter((d) => !sql.includes(`'${d.ma}'`))
la('mọi mã trong mã nguồn đều có trong tệp .sql', thieuTrongSql.length === 0,
   thieuTrongSql.map((d) => d.ma).join(', '))

/* ------------------------------------------------------- 2. không trùng */
const boDau = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[đĐ]/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim()

const maTrung = DINH_MUC_CO_SAN.map((d) => d.ma)
  .filter((m, i, a) => a.indexOf(m) !== i)
la('không mã nào trùng', maTrung.length === 0, maTrung.join(', '))

const tenTrung = DINH_MUC_CO_SAN.map((d) => boDau(d.ten))
  .filter((t, i, a) => a.indexOf(t) !== i)
la('không tên nào trùng sau khi bỏ dấu', tenTrung.length === 0, tenTrung.join(', '))

/* ---------------------------------------------------------- 3. số giờ */
const gioXau = DINH_MUC_CO_SAN.filter((d) => !(d.gio_uoc > 0 && d.gio_uoc <= 16))
la('mọi dòng có giờ dương và không quá 16 giờ (hai ngày công)',
   gioXau.length === 0, gioXau.map((d) => `${d.ma}=${d.gio_uoc}`).join(', '))
la('mọi dòng đều có nhóm', DINH_MUC_CO_SAN.every((d) => d.nhom.length > 0))

/* --------------------------------------- 4. tra tên đầy đủ ra đúng dòng */
// Chép đúng luật so khớp của src/lib/agent/chay.ts. Chép chứ không gọi
// trực tiếp vì hàm ấy không xuất ra; nếu luật bên kia đổi mà quên đổi đây
// thì điều 4 mất ý nghĩa — nên để nguyên tên hàm cho dễ tìm.
function khop(ten: string): string[] {
  const t = boDau(ten)
  const diem = DINH_MUC_CO_SAN.map((d) => {
    const c = boDau(d.ten)
    if (c === t) return { d, n: 3 }
    if (c.startsWith(t) || t.startsWith(c)) return { d, n: 2 }
    if (c.includes(t) || t.includes(c)) return { d, n: 1 }
    return { d, n: 0 }
  }).filter((r) => r.n > 0).sort((a, b) => b.n - a.n)
  if (!diem.length) return []
  if (diem.length > 1 && diem[0].n === diem[1].n) return []  // hoà thì không đoán
  return [diem[0].d.ma]
}

const traHong = DINH_MUC_CO_SAN.filter((d) => khop(d.ten)[0] !== d.ma)
la('tra bằng tên đầy đủ thì MỌI dòng đều ra đúng dòng đó',
   traHong.length === 0,
   traHong.map((d) => `«${d.ten}» → ${khop(d.ten)[0] ?? 'hoà, không đoán'}`).join(' | '))

// Vài câu người thật hay gõ, viết không dấu.
for (const [cau, mong] of [
  ['audit technical', 'kt_audit_crawl'],
  ['Audit content', 'ct_audit_content'],
  ['phan tich doi thu', 'pt_doi_thu'],
  ['xay dung keyword map', 'pt_keyword_map'],
  ['dat guest post', 'op_guest_post'],
] as [string, string][]) {
  la(`tra «${cau}» ra ${mong}`, khop(cau)[0] === mong, khop(cau)[0] ?? 'không ra gì')
}

console.log(`dinhMucCoSan: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
