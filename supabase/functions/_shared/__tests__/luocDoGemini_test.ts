/**
 * Lược đồ gửi sang Gemini phải đúng khuôn của Gemini, không phải khuôn của
 * OpenAI. Sai chỗ này thì hoặc 400 khó hiểu, hoặc JSON thiếu trường mà
 * không ai báo — nên kiểm ở đây, không đốt credit gọi thật.
 */
import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts'
import { sangLuocDoGemini } from '../luocDoGemini.ts'
import { LUOC_DO_YDINH } from '../yDinh.ts'

const g = sangLuocDoGemini(LUOC_DO_YDINH) as Record<string, any>

Deno.test('bỏ sạch additionalProperties ở mọi tầng', () => {
  assertEquals(JSON.stringify(g).includes('additionalProperties'), false)
})

Deno.test('không còn mảng kiểu nào', () => {
  const soat = (x: any): boolean =>
    Array.isArray(x) ? x.some(soat)
    : x && typeof x === 'object'
      ? Object.entries(x).some(([k, v]) => (k === 'type' && Array.isArray(v)) || soat(v))
      : false
  assertEquals(soat(g), false)
})

Deno.test('type nullable chuyển đúng, không mất kiểu', () => {
  const t = g.properties.y_dinh.items.properties.ten
  assertEquals(t.type, 'string')
  assertEquals(t.nullable, true)
  const s = g.properties.y_dinh.items.properties.so_luong
  assertEquals(s.type, 'integer')
  assertEquals(s.nullable, true)
})

Deno.test('trường bắt buộc không bị gắn nullable oan', () => {
  assertEquals(g.properties.tom_tat.type, 'string')
  assertEquals(g.properties.tom_tat.nullable, undefined)
  assertEquals(g.properties.y_dinh.items.properties.loai.nullable, undefined)
})

Deno.test('giữ nguyên enum, required, description', () => {
  // 6 loại ý định: tao_viec, soan_ke_hoach, giao_ai, xep_lai_lich, bao_nghi,
  // khong_hieu. 14 trường bắt buộc: 13 trường cũ + giai_doan. Hai con số này
  // chỉ cốt bắt chuyện lược đồ bị rơi mất trường khi chuyển sang dạng Gemini,
  // nên thêm ý định thật thì sửa số ở đây là đúng.
  assertEquals(g.properties.y_dinh.items.properties.loai.enum.length, 6)
  assertEquals(g.properties.y_dinh.items.required.length, 14)
  assertEquals(typeof g.properties.y_dinh.items.properties.ten_mien.description, 'string')
})

Deno.test('có propertyOrdering, đủ và đúng thứ tự', () => {
  assertEquals(g.propertyOrdering, ['tom_tat', 'y_dinh'])
  assertEquals(g.properties.y_dinh.items.propertyOrdering[0], 'loai')
  assertEquals(
    g.properties.y_dinh.items.propertyOrdering.length,
    Object.keys(g.properties.y_dinh.items.properties).length,
  )
})

Deno.test('KHÔNG sửa lược đồ gốc', () => {
  assertEquals((LUOC_DO_YDINH as any).additionalProperties, false)
  assertEquals(
    JSON.stringify((LUOC_DO_YDINH as any).properties.y_dinh.items.properties.ten.type),
    '["string","null"]',
  )
})

Deno.test('mảng chỉ có null thì vẫn ra kiểu diễn đạt được', () => {
  const r = sangLuocDoGemini({ type: ['null'] }) as any
  assertEquals(r.type, 'string')
  assertEquals(r.nullable, true)
})
