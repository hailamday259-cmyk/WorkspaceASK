/**
 * Gemini báo lỗi khác hẳn OpenAI và Claude, nên bộ xếp loại phải biết riêng.
 * Chỗ nguy nhất: khoá sai thì Gemini trả 400 chứ không phải 401 — xếp nhầm
 * là người dùng đọc "Thử lại sau" rồi ngồi thử mãi với một cái khoá hỏng.
 */
import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts'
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

/* ---------------------------------------------------------------------
 * Lỗi đã cắn thật: người dùng chat kèm tệp, nhận đúng một câu
 * "502 Không gọi được Gemini. Thử lại sau." Câu ấy sai hai đường: nó giấu
 * nguyên nhân, và nó khuyên thử lại cho một lỗi thử lại không bao giờ hết.
 * ------------------------------------------------------------------- */

Deno.test('400 của Gemini không được nói «thử lại sau»', () => {
  const b = xepLoaiBenh(
    'Gemini trả 400: {"error":{"code":400,"message":"Invalid JSON payload received.'
    + ' Unknown name \\"foo\\".","status":"INVALID_ARGUMENT"}}',
    'gemini',
  )
  assertEquals(b.ma, 400)
  assert(!/thử lại sau/i.test(b.cau), b.cau)
  assert(b.cau.includes('Invalid JSON payload'), b.cau)
  assert(b.cau.includes('INVALID_ARGUMENT'), b.cau)
})

Deno.test('lỗi lạ vẫn phải nêu lý do thật, không nuốt', () => {
  const b = xepLoaiBenh('Gemini trả 418: chuyện gì đó rất lạ', 'gemini')
  assert(b.cau.includes('chuyện gì đó rất lạ'), b.cau)
})

Deno.test('lý do đưa ra client KHÔNG bao giờ kèm khoá', () => {
  for (const khoa of [
    'AIzaSyFAKE0000000000000000000000000000',
    'sk-proj-FAKE000000000000000000000000',
    'sb_secret_FAKE0000000000',
  ]) {
    const b = xepLoaiBenh(`Gemini trả 400: khoá ${khoa} bị từ chối`, 'gemini')
    assert(!b.cau.includes(khoa), b.cau)
    assert(b.cau.includes('khoá đã ẩn'), b.cau)
  }
  // Cả JWT, vì khoá máy chủ của Supabase cũng có dạng ấy.
  const j = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0'
  const b = xepLoaiBenh(`OpenAI trả 400: token ${j} hỏng`, 'openai')
  assert(!b.cau.includes(j), b.cau)
})

Deno.test('lý do dài bị cắt, không ném cả thân lỗi ra màn hình', () => {
  const b = xepLoaiBenh('Gemini trả 400: ' + 'x'.repeat(5000), 'gemini')
  assert(b.cau.length < 400, String(b.cau.length))
})

Deno.test('lỗi khoá vẫn được bắt trước, không rơi xuống nhánh 400', () => {
  const b = xepLoaiBenh(
    'Gemini trả 400: {"error":{"code":400,"message":"API key not valid.",'
    + '"status":"INVALID_ARGUMENT"}}',
    'gemini',
  )
  assertEquals(b.ma, 401)
  assert(b.cau.includes('GEMINI_API_KEY'), b.cau)
})
