/**
 * Kiểm phần dịch lỗi gọi hàm agent.
 *
 * Bản cũ lỗi gì cũng ghi "chưa cấu hình khoá API". Người đọc đi chèn khoá,
 * chèn xong vẫn y nguyên, vì bệnh thật là hàm chưa deploy.
 */
import { thanLoiHam, viCo, viCoHam } from '../agent/viCo'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}

la('404 thì mách deploy', /deploy/.test(viCo(new Error('Function not found'))))
la('404 nêu đúng lệnh', /functions deploy agent/.test(viCo(new Error('404'))))
la('mất mạng thì nói mạng', /mất mạng|CORS/.test(viCo(new TypeError('Failed to fetch'))))
la('mất mạng KHÔNG đổ cho khoá', !/chèn khoá/.test(viCo(new TypeError('Failed to fetch'))))
la('401 thì bảo đăng nhập lại', /đăng nhập|Đăng xuất/.test(viCo(new Error('401 Unauthorized'))))
la('429 thì nói hết hạn mức', /hạn mức/.test(viCo(new Error('429 rate limit'))))
la('503 chưa cấu hình mới nhắc chèn khoá', /chèn khoá/.test(viCo(new Error('chua_cau_hinh'))))
la('lỗi lạ thì đọc nguyên văn', viCo(new Error('xyz lạ hoắc')).includes('xyz lạ hoắc'))
la('MỌI lỗi đều nói rõ vẫn đọc bằng luật',
   ['404', 'Failed to fetch', '401', '429', 'chua_cau_hinh', 'lạ']
     .every((m) => /bộ luật/.test(viCo(new Error(m)))))
la('không ném khi nhận thứ không phải Error', typeof viCo({ a: 1 }) === 'string')
la('không ném khi nhận null', typeof viCo(null) === 'string')

// --- lỗi anh gặp thật trên Supabase ---
const thatSu = 'Failed to send a request to the Edge Function'
la('bắt đúng lỗi "Failed to send a request"', /deploy/.test(viCo(new Error(thatSu))))
la('nêu thẳng lệnh deploy', /functions deploy agent/.test(viCo(new Error(thatSu))))
la('KHÔNG in nguyên câu tiếng Anh ra cho người dùng',
   !viCo(new Error(thatSu)).includes('Failed to send'))

// ------------------------------------------------ viCoHam: hàm Edge bất kỳ
//
// Người dùng gặp đúng ca này với hàm doc-drive: câu lỗi để nguyên tiếng Anh
// rồi nối thêm một lời đoán, nên họ tưởng vướng quyền Google và định đi làm
// OAuth — trong khi câu hỏi chưa đi tới Google lần nào.
{
  const kln = new Error('Failed to send a request to the Edge Function')
  const c = viCoHam(kln, 'doc-drive')
  la('nói đúng tên hàm', c.includes('doc-drive'))
  la('BÁC BỎ hướng quyền Google', /KHÔNG phải/.test(c) && /quyền Google/.test(c))
  la('nói rõ chưa đi tới Google lần nào', /chưa đi tới Google/.test(c))
  la('mách cách soát trước khi deploy', c.includes('functions list'))
  la('mách đúng lệnh deploy', c.includes('npx supabase functions deploy doc-drive --use-api'))
  la('KHÔNG nhắc OAuth hay credential', !/oauth|credential/i.test(c))

  const g = viCoHam(kln, 'doc-drive', 'hqrglhgilnhfjtytquav')
  la('có mã dự án thì ghim vào cả hai lệnh',
       (g.match(/--remote=hqrglhgilnhfjtytquav/g) || []).length === 2)
  la('không có mã thì không ghim bừa', !c.includes('--remote='))

  la('404 nói hàm không có', viCoHam(new Error('404 Not Found'), 'doc-drive').includes('không có hàm doc-drive'))
  la('401 nói phiên đăng nhập', /đăng nhập/.test(viCoHam(new Error('401'), 'doc-drive')))
  la('timeout nói tài liệu quá lớn', /quá lớn/.test(viCoHam(new Error('aborted'), 'doc-drive')))
  la('lỗi lạ thì in nguyên văn chứ không bịa bệnh',
       viCoHam(new Error('chuyện gì đó'), 'doc-drive').includes('chuyện gì đó'))
  la('hàm agent vẫn dùng viCo riêng, có đuôi bộ luật',
       viCo(kln).includes('bộ luật') && !viCoHam(kln, 'agent').includes('bộ luật'))
}


/* ---------------------------------------------------------------------
 * thanLoiHam — bóc câu lỗi mà hàm Edge đã viết sẵn.
 *
 * supabase-js nuốt thân phản hồi khi mã không phải 2xx, và ném đúng một câu
 * tiếng Anh: "Edge Function returned a non-2xx status code". Hàm bên kia đã
 * viết sẵn câu tiếng Việt nói rõ phải sửa gì, nhưng người dùng không bao giờ
 * thấy nó. Đây là bệnh đã xảy ra thật với doc-drive.
 * ------------------------------------------------------------------- */

{
  const giaLoi = (than: string, ma = 500) => {
    const e = new Error('Edge Function returned a non-2xx status code') as Error & {
      context?: Response
    }
    e.context = new Response(than, { status: ma })
    return e
  }

  la('lấy đúng câu trong thân phản hồi',
    (await thanLoiHam(giaLoi('{"loi":"Chưa đặt GOOGLE_SA_JSON."}')))
      === 'Chưa đặt GOOGLE_SA_JSON.')
  la('thân không phải JSON thì trả rỗng, không ném',
    (await thanLoiHam(giaLoi('<html>502 Bad Gateway</html>'))) === '')
  la('JSON nhưng không có trường loi thì trả rỗng',
    (await thanLoiHam(giaLoi('{"on":false}'))) === '')
  la('loi rỗng thì coi như không có', (await thanLoiHam(giaLoi('{"loi":"   "}'))) === '')
  la('lỗi thường, không kèm Response, thì trả rỗng',
    (await thanLoiHam(new Error('mất mạng'))) === '')
  la('không phải Error cũng không ném', (await thanLoiHam('abc')) === '')

  // Chốt cái giá của việc KHÔNG bóc: câu mặc định vô dụng với người đọc.
  la('câu mặc định của supabase-js không nói được gì',
    viCoHam(giaLoi('{"loi":"x"}'), 'doc-drive').includes('non-2xx'))
}

console.log(`vì cớ: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
