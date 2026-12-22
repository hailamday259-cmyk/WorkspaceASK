/**
 * Kiểm phần đọc câu trả lời của bộ chạy đặt riêng.
 *
 * Đây là chỗ dễ sai lặng lẽ nhất của cả đường Railway: máy chủ bên kia không
 * do app này viết, nên nếu đọc hụt một trường thì màn hình vẫn xanh mà nói
 * sai — y như lỗi "0 ký tự" đã mắc một lần ở bộ tóm tắt tiến trình.
 */
import {
  docBuoc, docMoHinh, docSanPham, docSoTai, docTienTrinh, docTon, kiemDiaChiChay,
} from '../railway.ts'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}

/* ------------------------------- địa chỉ ------------------------------- */
{
  const ok = kiemDiaChiChay('https://abc.up.railway.app/chay')
  la('nhận https', 'url' in ok, JSON.stringify(ok))
  la('chặn http ra ngoài', 'loi' in kiemDiaChiChay('http://abc.up.railway.app/chay'))
  la('cho http localhost để kiểm thử', 'url' in kiemDiaChiChay('http://localhost:7000/chay'))
  la('chặn địa chỉ nội bộ', 'loi' in kiemDiaChiChay('https://192.168.1.9/chay'))
  la('chặn địa chỉ siêu dữ liệu đám mây', 'loi' in kiemDiaChiChay('https://169.254.169.254/'))
  la('chặn giao thức lạ', 'loi' in kiemDiaChiChay('file:///etc/passwd'))
  la('chặn chuỗi không phải địa chỉ', 'loi' in kiemDiaChiChay('abc.railway.app'))
}

/* -------------------------------- bước --------------------------------- */
{
  const b = docBuoc({ cong_cu: 'tai_trang', tham_so: { url: 'https://vi-du.com/' },
    tom_tat: 'mã 200', hong: false, giay: 1.2 })
  la('đọc đúng tên trường tiếng Việt', b?.cong_cu === 'tai_trang' && b?.giay === 1.2)
}
{
  // Cùng một bước nhưng máy chủ đặt tên kiểu Anh.
  const b = docBuoc({ tool: 'fetch_page', input: { url: 'https://vi-du.com/' },
    summary: 'status 200', ms: 1234 })
  la('đọc được tên trường tiếng Anh', b?.cong_cu === 'fetch_page', JSON.stringify(b))
  la('đổi mili giây sang giây', b?.giay === 1.2, String(b?.giay))
  la('không có cờ lỗi thì không phải bước hỏng', b?.hong === false)
}
{
  la('bước báo error là bước hỏng', docBuoc({ tool: 'x', error: 'timeout' })?.hong === true)
  la('bước ok:false là bước hỏng', docBuoc({ tool: 'x', ok: false })?.hong === true)
  la('bước status failed là bước hỏng', docBuoc({ name: 'x', status: 'failed' })?.hong === true)
  la('lấy lời lỗi làm tóm tắt khi không có tóm tắt',
     docBuoc({ tool: 'x', error: 'quá hạn' })?.tom_tat === 'quá hạn')
}
{
  la('không có tên công cụ thì bỏ bước', docBuoc({ summary: 'gì đó' }) === null)
  la('không phải object thì bỏ', docBuoc('tai_trang') === null)
  la('mảng không phải một bước', docBuoc(['a']) === null)
  la('null thì bỏ', docBuoc(null) === null)
}
{
  const b = docBuoc({ tool: 'x', arguments: 'chuỗi chứ không phải object' })
  la('tham số không phải object thì bọc lại chứ không vứt',
     b?.tham_so.gia_tri === 'chuỗi chứ không phải object', JSON.stringify(b?.tham_so))
}
{
  const b = docBuoc({ tool: 'x', summary: 'y'.repeat(900) })
  la('tóm tắt dài bị cắt', (b?.tom_tat.length ?? 0) <= 201, String(b?.tom_tat.length))
}
{
  const b = docBuoc({ tool: 'x' })
  la('không mô tả gì thì nói thẳng là không mô tả',
     b?.tom_tat === 'máy chủ không mô tả bước này', b?.tom_tat)
  la('giây thiếu thì về 0 chứ không NaN', b?.giay === 0)
}
{
  la('giây âm bị bỏ qua', docBuoc({ tool: 'x', giay: -5 })?.giay === 0)
  la('giây không phải số bị bỏ qua', docBuoc({ tool: 'x', giay: 'nhanh' })?.giay === 0)
}

/* ----------------------------- cả tiến trình ---------------------------- */
{
  const t = docTienTrinh({ tien_trinh: [{ tool: 'a' }, { khong_co_ten: 1 }, { tool: 'b' }] })
  la('bỏ bước không đọc được, giữ các bước còn lại', t.length === 2, String(t.length))
}
{
  la('tên trường steps cũng đọc được', docTienTrinh({ steps: [{ tool: 'a' }] }).length === 1)
  la('tên trường trace cũng đọc được', docTienTrinh({ trace: [{ tool: 'a' }] }).length === 1)
  la('không có tiến trình thì rỗng, không phải lỗi', docTienTrinh({ san_pham: 'x' }).length === 0)
  la('tiến trình không phải mảng thì rỗng', docTienTrinh({ tien_trinh: 'nhiều' }).length === 0)
}
{
  const nhieu = { tien_trinh: Array.from({ length: 500 }, () => ({ tool: 'a' })) }
  la('chặn trần số bước', docTienTrinh(nhieu).length === 200, String(docTienTrinh(nhieu).length))
}

/* ------------------------------ sản phẩm -------------------------------- */
{
  la('đọc san_pham', 'chu' in docSanPham({ san_pham: 'bảng audit' }))
  la('đọc dau_ra', 'chu' in docSanPham({ dau_ra: 'bảng audit' }))
  la('đọc output', 'chu' in docSanPham({ output: 'bảng audit' }))
}
{
  const r = docSanPham({ choices: [{ message: { content: 'trả lời' } }] })
  la('đọc được dạng tương thích OpenAI', 'chu' in r && r.chu === 'trả lời')
}
{
  la('thiếu sản phẩm là LỖI, không phải chuỗi rỗng', 'loi' in docSanPham({ tien_trinh: [] }))
  la('sản phẩm toàn khoảng trắng cũng là lỗi', 'loi' in docSanPham({ san_pham: '   ' }))
  la('máy chủ báo lỗi thì trả lỗi đó', 'loi' in docSanPham({ error: 'hết hạn mức' }))
  la('không phải object là lỗi', 'loi' in docSanPham('ok'))
  la('null là lỗi', 'loi' in docSanPham(null))
}

/* -------------------------- số trang và token --------------------------- */
{
  la('lấy so_lan_tai máy chủ báo', docSoTai({ so_lan_tai: 7 }, []) === 7)
  const b = docTienTrinh({ tien_trinh: [{ tool: 'tai_trang' }, { tool: 'tai_trang' }, { tool: 'khac' }] })
  la('không báo thì đếm bước tải trang', docSoTai({}, b) === 2, String(docSoTai({}, b)))
}
{
  const t = docTon({ usage: { prompt_tokens: 100, completion_tokens: 20 } })
  la('đọc token kiểu OpenAI', t.vao === 100 && t.ra === 20, JSON.stringify(t))
  const v = docTon({ ton: { vao: 5, ra: 6 } })
  la('đọc token kiểu tiếng Việt', v.vao === 5 && v.ra === 6)
  la('không báo token thì 0, không đoán', docTon({}).vao === 0)
}
{
  la('đọc tên mô hình', docMoHinh({ model: 'gpt-4o-mini' }) === 'gpt-4o-mini')
  la('không báo mô hình thì nói không rõ', docMoHinh({}) === 'không rõ')
}

console.log(`bộ chạy riêng: ${dau} đậu, ${hong} hỏng`)
if (hong) Deno.exit(1)
