/**
 * Chuyển lược đồ JSON Schema của app sang khuôn responseSchema của Gemini.
 *
 * Vì sao phải chuyển: Gemini KHÔNG nhận JSON Schema đầy đủ. Nó nhận một tập
 * con của OpenAPI 3.0, khác ở ba chỗ, và cả ba đều có trong lược đồ ý định
 * của app:
 *
 *   1. `type: ['string', 'null']` — Gemini không nhận mảng kiểu. Phải viết
 *      thành `type: 'string'` kèm `nullable: true`.
 *   2. `additionalProperties: false` — Gemini trả 400. Phải bỏ hẳn.
 *   3. Thứ tự trường — JSON Schema không quy định, nhưng Gemini sinh chữ
 *      theo đúng thứ tự nó nhận được, nên đặt `propertyOrdering` cho kết quả
 *      ổn định giữa các lần gọi.
 *
 * Để riêng thành hàm thuần vì đây là chỗ dễ sai mà im lặng nhất: sai một chi
 * tiết thì Gemini trả 400 với câu khó hiểu, hoặc tệ hơn là trả JSON thiếu
 * trường mà không báo gì. Có hàm riêng thì kiểm được bằng bộ kiểm, không cần
 * đốt credit gọi thật.
 *
 * KHÔNG sửa lược đồ gốc: hàm này luôn dựng vật mới.
 */

type LuocDo = Record<string, unknown>

/** Những khoá Gemini không hiểu. Gửi lên là 400, hoặc bị bỏ qua lặng lẽ. */
const BO_KHOA = new Set([
  'additionalProperties', '$schema', '$id', '$ref', '$defs', 'definitions',
  'strict', 'default', 'examples', 'const',
])

export function sangLuocDoGemini(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(sangLuocDoGemini)
  if (x === null || typeof x !== 'object') return x

  const vao = x as LuocDo
  const ra: LuocDo = {}

  for (const [k, v] of Object.entries(vao)) {
    if (BO_KHOA.has(k)) continue

    // Mảng kiểu → một kiểu + nullable.
    if (k === 'type' && Array.isArray(v)) {
      const kieu = v.filter((t) => t !== 'null')
      if (v.includes('null')) ra.nullable = true
      if (kieu.length === 0) {
        // Chỉ có 'null' thì Gemini không diễn đạt được. Để string nullable,
        // vì mọi trường như thế trong lược đồ này đều là chữ hoặc rỗng.
        ra.type = 'string'
      } else if (kieu.length === 1) {
        ra.type = kieu[0]
      } else {
        // Nhiều kiểu thật (string|number) thì Gemini chịu. Lấy kiểu đầu và
        // nói rõ trong description, còn hơn gửi lên để nó trả 400.
        ra.type = kieu[0]
        ra.description = [vao.description, `Có thể là: ${kieu.join(', ')}.`]
          .filter(Boolean).join(' ')
      }
      continue
    }

    // description có thể đã bị nhánh trên đặt rồi — đừng ghi đè.
    if (k === 'description' && typeof ra.description === 'string') continue

    ra[k] = sangLuocDoGemini(v)
  }

  // Giữ thứ tự trường cho kết quả ổn định giữa các lần gọi.
  if (ra.type === 'object' && ra.properties && typeof ra.properties === 'object') {
    ra.propertyOrdering = Object.keys(ra.properties as LuocDo)
  }

  return ra
}
