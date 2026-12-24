/**
 * Dựng src/lib/dinhMucCoSan.ts từ supabase/seed/dinh_muc_viec.sql.
 *
 * Vì sao phải sinh ra tệp TS: màn Lộ trình setup đọc thẳng bảng
 * dinh_muc_viec. Ai chưa chạy tệp seed thì bảng trống, và MỌI việc tạo từ
 * chat đều bị tạm tính 2 giờ mà không ai biết vì sao. Có danh sách trong
 * mã nguồn thì app hiện được ngay và nạp được bằng một nút.
 *
 * Đọc SQL bằng bộ quét chuỗi chứ KHÔNG bằng regex. Regex trên chuỗi SQL có
 * thoát ('' bên trong nháy) là cách chắc chắn sẽ sai lúc nào không biết —
 * đã dính một lần với tệp skill, đọc được 1 trên 13 dòng mà không báo lỗi.
 *
 * Chạy: npm run dung-dinh-muc
 */
import { readFileSync, writeFileSync } from 'node:fs'

const sql = readFileSync('supabase/seed/dinh_muc_viec.sql', 'utf8')

/** Đọc một chuỗi SQL bắt đầu tại dấu nháy ở vị trí i. Trả [giá trị, vị trí sau]. */
function docChuoi(s, i) {
  if (s[i] !== "'") throw new Error(`không phải chuỗi tại ${i}`)
  let r = ''
  i += 1
  for (;;) {
    if (i >= s.length) throw new Error('chuỗi không đóng')
    if (s[i] === "'") {
      if (s[i + 1] === "'") { r += "'"; i += 2; continue }
      return [r, i + 1]
    }
    r += s[i]; i += 1
  }
}

/** Đọc một số tại vị trí i. */
function docSo(s, i) {
  let r = ''
  while (i < s.length && /[0-9.]/.test(s[i])) { r += s[i]; i += 1 }
  if (!r) throw new Error(`không phải số tại ${i}`)
  return [Number(r), i]
}

const bo = (s, i) => { while (i < s.length && /\s/.test(s[i])) i += 1; return i }

// Bỏ phần đầu tới sau "values".
const dau = sql.toLowerCase().indexOf(' values')
if (dau < 0) throw new Error('không thấy từ khoá values')

const ds = []
let i = dau + ' values'.length
for (;;) {
  i = bo(sql, i)
  // Bỏ chú thích dòng.
  while (sql.startsWith('--', i)) { i = sql.indexOf('\n', i); if (i < 0) break; i = bo(sql, i) }
  if (i < 0 || sql[i] !== '(') break
  i = bo(sql, i + 1)
  const [ma, a] = docChuoi(sql, i);        i = bo(sql, a); i = bo(sql, i + 1)
  const [ten, b] = docChuoi(sql, i);       i = bo(sql, b); i = bo(sql, i + 1)
  const [gio, c] = docSo(sql, i);          i = bo(sql, c); i = bo(sql, i + 1)
  const [nhom, d] = docChuoi(sql, i);      i = bo(sql, d); i = bo(sql, i + 1)
  const [ghi, e] = docChuoi(sql, i);       i = bo(sql, e)
  if (sql[i] !== ')') throw new Error(`thiếu ) sau dòng ${ma}`)
  ds.push({ ma, ten, gio_uoc: gio, nhom, ghi_chu: ghi })
  i = bo(sql, i + 1)
  if (sql[i] === ',') { i += 1; continue }
  break
}

if (ds.length < 50) throw new Error(`chỉ đọc được ${ds.length} dòng — bộ quét sai`)
const trung = ds.map((d) => d.ma).filter((m, k, a) => a.indexOf(m) !== k)
if (trung.length) throw new Error(`mã trùng: ${trung.join(', ')}`)

const q = (s) => JSON.stringify(s)
const out = `/* TỆP NÀY DO MÁY SINH RA — đừng sửa tay.
 * Sinh từ supabase/seed/dinh_muc_viec.sql bằng: npm run dung-dinh-muc
 * Sửa số giờ thì sửa tệp .sql rồi chạy lại lệnh trên.
 */

export interface DinhMucCoSan {
  ma: string
  ten: string
  gio_uoc: number
  nhom: string
  ghi_chu: string
}

export const SO_DINH_MUC_CO_SAN = ${ds.length}

export const DINH_MUC_CO_SAN: DinhMucCoSan[] = [
${ds.map((d) => `  { ma: ${q(d.ma)}, ten: ${q(d.ten)}, gio_uoc: ${d.gio_uoc}, nhom: ${q(d.nhom)}, ghi_chu: ${q(d.ghi_chu)} },`).join('\n')}
]
`
writeFileSync('src/lib/dinhMucCoSan.ts', out)
console.log(`Đã dựng src/lib/dinhMucCoSan.ts với ${ds.length} định mức.`)
