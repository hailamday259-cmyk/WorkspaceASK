/**
 * Dựng src/lib/skillCoSan.ts từ supabase/seed/chuan_skill.sql.
 *
 * Để Kho skill hiện được danh sách skill NGAY CẢ KHI chưa ai chạy tệp seed.
 * Trước đây màn Kho skill đọc thẳng bảng chuan_skill; bảng trống thì màn
 * trống, và người dùng tưởng skill bị xoá mất.
 *
 * Tệp seed dùng HAI kiểu trích dẫn: nháy đơn với '' thoát, và $sk$...$sk$.
 * Nên ở đây đọc bằng một bộ quét chuỗi tử tế, không bằng regex — regex trên
 * chuỗi SQL có thoát là cách chắc chắn sẽ sai lúc nào không biết.
 *
 * Chạy: npm run dung-skill
 */
import { readFileSync, writeFileSync } from 'node:fs'

const sql = readFileSync('supabase/seed/chuan_skill.sql', 'utf8')

/** Đọc một chuỗi SQL bắt đầu tại i. Trả về [giá trị, vị trí sau chuỗi]. */
function docChuoi(s, i) {
  if (s[i] === "'") {
    let ra = ''
    for (let j = i + 1; j < s.length; j++) {
      if (s[j] !== "'") { ra += s[j]; continue }
      if (s[j + 1] === "'") { ra += "'"; j++; continue }   // '' là một nháy
      return [ra, j + 1]
    }
    throw new Error('Chuỗi nháy đơn không đóng')
  }
  const d = /^\$(\w*)\$/.exec(s.slice(i))
  if (d) {
    const the = d[0]
    const het = s.indexOf(the, i + the.length)
    if (het < 0) throw new Error(`Chuỗi ${the} không đóng`)
    return [s.slice(i + the.length, het), het + the.length]
  }
  throw new Error(`Không phải chuỗi tại ${i}: ${s.slice(i, i + 30)}`)
}

/** Bỏ khoảng trắng và dấu phân cách, dừng ở ký tự có nghĩa. */
function nhay(s, i, bo) {
  while (i < s.length && bo.includes(s[i])) i++
  return i
}

const ds = []
const DAU = 'insert into chuan_skill (ma, ten, noi_dung, agent_ma) values'
let p = 0
while ((p = sql.indexOf(DAU, p)) >= 0) {
  let i = p + DAU.length
  // Có thể nhiều bộ giá trị trong một câu lệnh, ngăn bằng dấu phẩy.
  for (;;) {
    i = nhay(sql, i, ' \n\r\t,')
    if (sql[i] !== '(') break
    i = nhay(sql, i + 1, ' \n\r\t')
    const [ma, a] = docChuoi(sql, i)
    const [ten, b] = docChuoi(sql, nhay(sql, a, ' \n\r\t,'))
    const [noi_dung, c] = docChuoi(sql, nhay(sql, b, ' \n\r\t,'))
    let d = nhay(sql, c, ' \n\r\t,')
    let agent_ma = ''
    if (sql[d] === "'" || sql[d] === '$') {
      const [g, e] = docChuoi(sql, d); agent_ma = g; d = e
    }
    i = nhay(sql, d, ' \n\r\t)')
    ds.push({ ma, ten, agent_ma, noi_dung })
    if (sql[i] !== ',') break
  }
  p = i
}

if (!ds.length) { console.error('Không đọc được skill nào từ seed.'); process.exit(1) }
const trung = ds.map((d) => d.ma).filter((m, k, a) => a.indexOf(m) !== k)
if (trung.length) { console.error(`Mã trùng trong seed: ${trung.join(', ')}`); process.exit(1) }

writeFileSync('src/lib/skillCoSan.ts', `/**
 * Skill có sẵn trong mã nguồn — TỰ SINH, đừng sửa tay.
 *
 * Sinh bằng: npm run dung-skill, đọc từ supabase/seed/chuan_skill.sql.
 *
 * Có tệp này thì màn Kho skill hiện được danh sách ngay cả khi CSDL chưa
 * nạp seed, và quản trị bấm một nút là nạp hết vào bảng chuan_skill.
 */

export interface SkillCoSan {
  ma: string
  ten: string
  agent_ma: string
  noi_dung: string
}

export const SKILL_CO_SAN: SkillCoSan[] = ${JSON.stringify(ds, null, 2)}

export const SO_SKILL_CO_SAN = ${ds.length}
`)
console.log(`Đã dựng ${ds.length} skill vào src/lib/skillCoSan.ts`)
