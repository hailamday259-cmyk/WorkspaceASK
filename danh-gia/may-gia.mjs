/**
 * Máy model giả của kit đo lường.
 *
 * ĐỪNG TRỎ VÀO SUPABASE THẬT. Máy này đứng trước một cổng Supabase cục bộ:
 * nó tự trả lời /functions/v1/agent theo kịch bản trong bo-cau.json, còn mọi
 * đường khác thì đẩy nguyên sang cổng phía sau.
 *
 * Vì sao cần một máy giả riêng thay vì gọi model thật:
 *
 *   Với model thật, một ca trượt thì không biết lỗi của app hay của model —
 *   và model trả lời khác nhau giữa hai lần chạy, nên con số hôm nay không so
 *   được với con số tuần sau. Kịch bản cố định đầu vào của app lại, nên mọi
 *   sai lệch đo được đều là của app.
 *
 *   Đổi lại, máy này KHÔNG đo được chất lượng câu chữ của model, và KHÔNG đo
 *   được thời gian model thật. Hai thứ đó phải chạy chế độ thật (xem README).
 *
 * Máy ghi lại THÂN THẬT mà app gửi lên, kèm mốc thời gian, vào tệp nhật ký —
 * đó là nguồn số liệu cho tiêu chí Prompt.
 */
import http from 'node:http'
import { readFileSync, appendFileSync, writeFileSync } from 'node:fs'

const CONG = Number(process.env.DG_CONG || 54410)
const SAU = process.env.DG_SAU || 'http://localhost:54401'
const NHAT_KY = process.env.DG_NHAT_KY || 'danh-gia/ket-qua/luot.jsonl'
const BO_CAU = process.env.DG_BO_CAU || 'danh-gia/bo-cau.json'

const bo = JSON.parse(readFileSync(BO_CAU, 'utf8'))
writeFileSync(NHAT_KY, '')

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
  'Access-Control-Expose-Headers': 'content-range',
}

/** Điền đủ 14 trường của lược đồ ý định. Thiếu trường là client kiểm trượt. */
function dayDu(v, loaiMacDinh) {
  return {
    loai: v.loai ?? loaiMacDinh,
    ten: v.ten ?? null,
    giai_doan: v.giai_doan ?? null,
    du_an: v.du_an ?? null,
    so_luong: v.so_luong ?? 1,
    nguoi: v.nguoi ?? null,
    han: v.han ?? null,
    som_nhat: v.som_nhat ?? null,
    gio_uoc: v.gio_uoc ?? null,
    uu_tien: v.uu_tien ?? null,
    tu_ngay: v.tu_ngay ?? null,
    den_ngay: v.den_ngay ?? null,
    ly_do: v.ly_do ?? null,
    ten_mien: v.ten_mien ?? null,
  }
}

/**
 * Tìm ca theo câu người dùng.
 *
 * Khớp bằng cách tìm câu của ca NẰM TRONG phần gửi lên, vì app ghép tiêu chí
 * skill vào trước câu. Chọn ca có câu DÀI NHẤT khớp được: "soạn kế hoạch cho
 * Dự án B" chứa trọn câu của ca "soạn kế hoạch", nên khớp ngắn trước là nhận
 * nhầm ca.
 */
function timCa(cauGui) {
  let tot = null
  for (const c of bo.ca) {
    if (cauGui.includes(c.cau) && (!tot || c.cau.length > tot.cau.length)) tot = c
  }
  return tot
}

function ghi(dong) {
  try { appendFileSync(NHAT_KY, JSON.stringify(dong) + '\n') } catch { /* nhật ký hỏng không được làm hỏng lượt đo */ }
}

http.createServer((req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end() }
  let body = ''
  req.on('data', (c) => { body += c })
  req.on('end', async () => {
    if (!req.url.startsWith('/functions/v1/agent')) {
      // Mọi đường khác đẩy sang cổng Supabase cục bộ phía sau.
      try {
        const r = await fetch(SAU + req.url, {
          method: req.method,
          headers: { ...req.headers, host: new URL(SAU).host },
          body: ['GET', 'HEAD'].includes(req.method) ? undefined : body,
        })
        const t = await r.text()
        const h = { ...CORS, 'content-type': r.headers.get('content-type') || 'application/json' }
        const cr = r.headers.get('content-range'); if (cr) h['content-range'] = cr
        res.writeHead(r.status, h); return res.end(t)
      } catch (e) {
        res.writeHead(502, { ...CORS, 'content-type': 'application/json' })
        return res.end(JSON.stringify({ loi: String(e) }))
      }
    }

    const nhan = Date.now()
    let b = {}; try { b = JSON.parse(body || '{}') } catch { /* thân hỏng vẫn phải ghi lại */ }
    const cauGui = String(b.cau || '')
    const ca = timCa(cauGui)

    ghi({ luc: nhan, ma: ca?.ma ?? '(không khớp ca nào)', than: b })

    const tl = ca?.traLoi
    const ra = tl
      ? {
          tom_tat: tl.tom_tat ?? '',
          y_dinh: (tl.viec ?? []).map((v) => dayDu(v, ca.yDinhDung)),
        }
      : { tom_tat: 'Chưa rõ yêu cầu.', y_dinh: [dayDu({ loai: 'khong_hieu', ly_do: 'Câu không thuộc loại nào được hỗ trợ.' }, 'khong_hieu')] }

    res.writeHead(200, { ...CORS, 'content-type': 'application/json' })
    res.end(JSON.stringify(ra))
  })
}).listen(CONG, () => {
  console.log(`máy giả: cổng ${CONG} · đẩy tiếp sang ${SAU} · ${bo.ca.length} ca · nhật ký ${NHAT_KY}`)
})
