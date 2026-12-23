/**
 * Kiểm phần đọc danh sách model.
 *
 * Hai lỗi hại nhất: (1) vứt mất model mà người dùng đang cần, (2) để model
 * không trò chuyện được lẫn lên đầu rồi họ chọn phải, lỗi chỉ hiện lúc gửi.
 */
import { docDanhSachModel, timModel, xepModel, xetModel } from '../agent/locModel'

let dau = 0, hong = 0
const la = (t: string, ok: boolean, ct = '') => {
  if (ok) { dau++; return }
  hong++; console.error(`HỎNG: ${t}${ct ? ' — ' + ct : ''}`)
}

// --------------------------------------------------- nhận ra loại model
la('gpt-4o hợp chat', xetModel('gpt-4o').hopChat)
la('gpt-4o-mini hợp chat', xetModel('gpt-4o-mini').hopChat)
la('o3 hợp chat', xetModel('o3').hopChat)
la('claude-opus-5-6 hợp chat', xetModel('claude-opus-5-6').hopChat)
la('embedding KHÔNG hợp chat', !xetModel('text-embedding-3-large').hopChat)
la('và nói rõ nó làm gì', xetModel('text-embedding-3-large').viec === 'nhúng văn bản')
la('whisper KHÔNG hợp chat', !xetModel('whisper-1').hopChat)
la('tts KHÔNG hợp chat', !xetModel('tts-1-hd').hopChat)
la('dall-e KHÔNG hợp chat', !xetModel('dall-e-3').hopChat)
la('gpt-image KHÔNG hợp chat', !xetModel('gpt-image-1').hopChat)
la('moderation KHÔNG hợp chat', !xetModel('omni-moderation-latest').hopChat)
la('davinci cũ KHÔNG hợp chat', !xetModel('davinci-002').hopChat)
la('realtime KHÔNG hợp chat', !xetModel('gpt-4o-realtime-preview').hopChat)
la('transcribe KHÔNG hợp chat', !xetModel('gpt-4o-transcribe').hopChat)

// ------------------------------------------------------ đọc dạng OpenAI
{
  const d = docDanhSachModel({ data: [
    { id: 'text-embedding-3-small', created: 1700000000 },
    { id: 'gpt-4o-mini', created: 1720000000 },
    { id: 'gpt-5', created: 1760000000 },
    { id: 'dall-e-3', created: 1690000000 },
  ] })
  la('đọc đủ 4 model, KHÔNG vứt cái nào', d.length === 4, String(d.length))
  la('model chat lên trước', d[0].hopChat && d[1].hopChat)
  la('mới nhất lên đầu', d[0].ma === 'gpt-5', d[0].ma)
  la('loại khác xuống cuối', !d[2].hopChat && !d[3].hopChat)
  la('giữ mốc thời gian', d[0].tao === 1760000000)
}

// --------------------------------------------------- đọc dạng Anthropic
{
  const d = docDanhSachModel({ data: [
    { id: 'claude-opus-5-6', created_at: '2026-04-01T00:00:00Z' },
    { id: 'claude-haiku-5-5', created_at: '2025-10-01T00:00:00Z' },
  ] })
  la('đọc được created_at dạng chữ', d.length === 2 && d[0].tao !== null)
  la('mới nhất lên đầu', d[0].ma === 'claude-opus-5-6', d[0].ma)
}

// ------------------------------------------------------------- ca hỏng
la('không phải mảng thì trả rỗng, KHÔNG ném lỗi', docDanhSachModel({ data: 'x' }).length === 0)
la('thiếu data thì trả rỗng', docDanhSachModel({}).length === 0)
la('null thì trả rỗng', docDanhSachModel(null).length === 0)
la('phần tử thiếu id thì bỏ qua', docDanhSachModel({ data: [{ x: 1 }, { id: 'gpt-4o' }] }).length === 1)
la('id rỗng thì bỏ qua', docDanhSachModel({ data: [{ id: '  ' }] }).length === 0)
la('trùng id thì chỉ giữ một', docDanhSachModel({ data: [{ id: 'a' }, { id: 'a' }] }).length === 1)
la('nhận cả mảng chuỗi', docDanhSachModel({ data: ['gpt-4o'] })[0]?.ma === 'gpt-4o')
la('created_at hỏng thì tao là null',
   docDanhSachModel({ data: [{ id: 'a', created_at: 'bậy' }] })[0]?.tao === null)

// ---------------------------------------------------------------- xếp
{
  const x = xepModel([
    { ma: 'b', hopChat: true, viec: null, tao: null },
    { ma: 'a', hopChat: true, viec: null, tao: null },
  ])
  la('không có mốc thời gian thì xếp theo tên', x[0].ma === 'a')
}

// --------------------------------------------------------------- tìm
{
  const d = docDanhSachModel({ data: [{ id: 'gpt-4o' }, { id: 'gpt-5' }, { id: 'claude-opus-5-6' }] })
  la('tìm theo mảnh tên', timModel(d, 'gpt').length === 2)
  la('không phân biệt hoa thường', timModel(d, 'GPT').length === 2)
  la('chữ rỗng thì giữ nguyên', timModel(d, '  ').length === 3)
  la('không khớp thì rỗng', timModel(d, 'khongcogi').length === 0)
}

console.log(`\nlocModel: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
