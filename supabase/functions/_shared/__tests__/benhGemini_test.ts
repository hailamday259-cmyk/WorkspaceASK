/**
 * Gemini báo lỗi khác hẳn OpenAI và Claude, nên bộ xếp loại phải biết riêng.
 * Chỗ nguy nhất: khoá sai thì Gemini trả 400 chứ không phải 401 — xếp nhầm
 * là người dùng đọc "Thử lại sau" rồi ngồi thử mãi với một cái khoá hỏng.
 */
import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts'
import { xepLoaiBenh } from '../benhNhaCungCap.ts'

Deno.test('khoá sai: Gemini trả 400 nhưng phải xếp thành lỗi khoá', () => {
  const b = xepLoaiBenh(
    'Gemini trả 400: {"error":{"code":400,"message":"API key not valid. '
    + 'Please pass a valid API key.","status":"INVALID_ARGUMENT"}}', 'gemini')
  assertEquals(b.ma, 401)
  assertEquals(b.cau.includes('GEMINI_API_KEY'), true)
})

Deno.test('chưa bật API thì nói đúng việc cần làm', () => {
  const b = xepLoaiBenh(
    'Gemini trả 403: Generative Language API has not been used in project 123 before',
    'gemini')
  assertEquals(b.ma, 403)
  assertEquals(b.cau.includes('Generative Language API'), true)
})

Deno.test('hết hạn mức', () => {
  const b = xepLoaiBenh('Gemini trả 429: RESOURCE_EXHAUSTED', 'gemini')
  assertEquals(b.ma, 429)
})

Deno.test('sai tên model thì chỉ đúng BIẾN của Gemini, không phải OPENAI_MODEL', () => {
  const b = xepLoaiBenh(
    'Gemini trả 404: models/gemini-khong-co is not found for API version v1beta', 'gemini')
  assertEquals(b.ma, 404)
  assertEquals(b.cau.includes('GEMINI_MODEL'), true)
  assertEquals(b.cau.includes('OPENAI_MODEL'), false)
})

Deno.test('không làm hỏng cách xếp lỗi của OpenAI và Claude', () => {
  assertEquals(xepLoaiBenh('OpenAI trả 401: incorrect api key', 'openai').ma, 401)
  assertEquals(
    xepLoaiBenh('OpenAI trả 404: model_not_found', 'openai').cau.includes('OPENAI_MODEL'),
    true)
  assertEquals(
    xepLoaiBenh('Claude trả 404: does not exist', 'claude').cau.includes('ANTHROPIC_MODEL'),
    true)
  assertEquals(xepLoaiBenh('Claude trả 500', 'claude').ma, 502)
})
