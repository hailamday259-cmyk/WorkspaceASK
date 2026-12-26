/**
 * Tải trang cho agent, có rào.
 *
 * Model tự chọn URL để tải, nên đây là chỗ nguy hiểm nhất trong cả hàm: nếu
 * không chặn, một câu chỉ dẫn giấu trong HTML của trang khách có thể lái model
 * đi tải http://169.254.169.254/ (siêu dữ liệu máy chủ) hay một dịch vụ nội bộ.
 * Vì vậy:
 *
 *   - chỉ cho tải đúng tên miền người giao việc đã khai, và miền con của nó
 *   - chặn IP riêng, localhost, và mọi thứ không phải http/https
 *   - tự đi theo chuyển hướng để ghi lại chuỗi, nhưng kiểm lại rào ở TỪNG chặng
 *     (một 301 ra ngoài là cách vòng qua rào dễ nhất)
 *   - cắt bớt HTML và đặt hạn giờ, để một trang khổng lồ không làm hết bộ nhớ
 */

export const GIOI_HAN_HTML = 120_000

/**
 * Trần cho thân nhị phân (sổ Excel tải từ Google).
 *
 * 8 MB: một sổ báo cáo SEO vài chục sheet thường dưới 2 MB, nhưng sổ có ảnh
 * nhúng thì phình. Trần này chặn việc một link bất kỳ kéo hàng trăm MB về
 * máy chủ rồi mã base64 (base64 còn phình thêm một phần ba).
 */
export const GIOI_HAN_NHI_PHAN = 8 * 1024 * 1024
const HAN_GIO_MS = 15_000
const TOI_DA_CHUYEN_HUONG = 10

const IP_RIENG =
  /^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|fc|fd|fe80:)/i

/** Tên miền hợp lệ: chính nó hoặc miền con. "example.com" không khớp "notexample.com". */
export function thuocMien(host: string, mien: string): boolean {
  const h = host.toLowerCase().replace(/\.$/, '')
  const m = mien.toLowerCase().replace(/^www\./, '').replace(/\.$/, '')
  return h === m || h === `www.${m}` || h.endsWith(`.${m}`)
}

/** Khớp với MỘT trong các tên miền cho phép. */
export function thuocMotMien(host: string, mien: string | string[]): boolean {
  const ds = Array.isArray(mien) ? mien : [mien]
  return ds.some((m) => thuocMien(host, m))
}

export function kiemUrl(
  tho: string, mien: string | string[],
): { url: URL } | { loi: string } {
  let u: URL
  try {
    u = new URL(tho)
  } catch {
    return { loi: 'URL không hợp lệ.' }
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') {
    return { loi: `Chỉ tải được http và https, không tải ${u.protocol}` }
  }
  const host = u.hostname.replace(/^\[|\]$/g, '')
  if (host === 'localhost' || IP_RIENG.test(host)) {
    return { loi: 'Không tải địa chỉ nội bộ.' }
  }
  if (!thuocMotMien(host, mien)) {
    const ds = Array.isArray(mien) ? mien.join(', ') : mien
    return { loi: `Chỉ tải được trong tên miền ${ds}, không tải ${host}` }
  }
  return { url: u }
}

/**
 * Chặng thứ `chang` phải nằm trong danh sách nào.
 *
 * Tách ra thành hàm thuần để bộ kiểm chốt được: chặng 0 là địa chỉ người
 * gọi đưa vào nên rào chặt; từ chặng 1 trở đi là nơi Google tự chuyển tới.
 * Không truyền danh sách chuyển tiếp thì mọi chặng chung một rào, y như cũ.
 */
export function mienChoChang(
  chang: number, mien: string | string[], mienChuyenTiep?: string | string[],
): string | string[] {
  return chang === 0 ? mien : (mienChuyenTiep ?? mien)
}

export interface KetQuaTai {
  url: string
  ma: number | null
  chuoi_chuyen_huong: { tu: string; ma: number; toi: string }[]
  loai: string | null
  /** Thân phản hồi dạng base64, chỉ có khi gọi với nhiPhan = true. */
  nhi_phan?: string
  dai: number | null
  cat_bot: boolean
  noi_dung: string | null
  loi: string | null
}

/**
 * Tải một URL, tự đi theo chuyển hướng và ghi lại chuỗi.
 *
 * `mien` rào CHẶNG ĐẦU — tức là địa chỉ người gọi đưa vào.
 * `mienChuyenTiep` rào CÁC CHẶNG SAU. Không truyền thì dùng chung `mien`.
 *
 * Vì sao tách hai thứ này, và đây là lỗi đã cắn thật: Google nhận yêu cầu
 * tải sổ ở docs.google.com rồi CHUYỂN HƯỚNG sang một máy CDN tên kiểu
 * doc-0k-4s-sheets.googleusercontent.com để trả tệp. Rào một tên miền duy
 * nhất thì chặng đầu qua được, chặng sau bị chặn, và người dùng đọc được
 * một câu rất khó hiểu về một tên miền họ chưa bao giờ nghe tới.
 *
 * Nới thẳng rào thành "cho cả googleusercontent.com" là sai hướng: thế thì
 * người gọi cũng đưa thẳng được địa chỉ googleusercontent vào. Chặng đầu là
 * thứ người ngoài đặt được, nên nó phải chặt NHẤT; các chặng sau do Google
 * đặt, nhưng vẫn phải nằm trong danh sách, và vẫn bị chặn địa chỉ nội bộ.
 */
export async function taiTrang(
  tho: string, mien: string | string[], nhiPhan = false,
  mienChuyenTiep?: string | string[],
): Promise<KetQuaTai> {
  const ra: KetQuaTai = {
    url: tho, ma: null, chuoi_chuyen_huong: [], loai: null,
    dai: null, cat_bot: false, noi_dung: null, loi: null,
  }

  let hienTai = tho
  for (let i = 0; i <= TOI_DA_CHUYEN_HUONG; i++) {
    const kiem = kiemUrl(hienTai, mienChoChang(i, mien, mienChuyenTiep))
    if ('loi' in kiem) { ra.loi = kiem.loi; return ra }

    const dung = AbortSignal.timeout(HAN_GIO_MS)
    let r: Response
    try {
      r = await fetch(kiem.url, {
        redirect: 'manual',
        signal: dung,
        headers: { 'User-Agent': 'SEODO-audit-bot' },
      })
    } catch (e) {
      ra.loi = `Không tải được: ${e instanceof Error ? e.message : String(e)}`
      return ra
    }

    if (r.status >= 300 && r.status < 400) {
      const toi = r.headers.get('location')
      if (!toi) { ra.ma = r.status; ra.loi = 'Chuyển hướng không có Location.'; return ra }
      const tuyetDoi = new URL(toi, kiem.url).toString()
      ra.chuoi_chuyen_huong.push({ tu: hienTai, ma: r.status, toi: tuyetDoi })
      // Huỷ thân phản hồi để khỏi rò kết nối khi chuỗi dài.
      await r.body?.cancel()
      hienTai = tuyetDoi
      continue
    }

    ra.url = kiem.url.toString()
    ra.ma = r.status
    ra.loai = r.headers.get('content-type')

    // Sổ Excel là NHỊ PHÂN. Gọi r.text() lên nó thì ra một mớ ký tự hỏng,
    // và chỗ nhận ở trên tưởng là chữ. Phải lấy byte rồi mã base64.
    if (nhiPhan) {
      const byte = new Uint8Array(await r.arrayBuffer())
      ra.dai = byte.length
      if (byte.length > GIOI_HAN_NHI_PHAN) {
        ra.loi = `Tệp nặng ${Math.round(byte.length / 1024)} KB, quá mức cho phép.`
        return ra
      }
      let nhiPhanChuoi = ''
      // btoa không nhận chuỗi dài tuỳ ý qua spread: chia khúc cho chắc.
      for (let i = 0; i < byte.length; i += 8192) {
        nhiPhanChuoi += String.fromCharCode(...byte.subarray(i, i + 8192))
      }
      ra.nhi_phan = btoa(nhiPhanChuoi)
      return ra
    }

    const chu = await r.text()
    ra.dai = chu.length
    ra.cat_bot = chu.length > GIOI_HAN_HTML
    ra.noi_dung = ra.cat_bot ? chu.slice(0, GIOI_HAN_HTML) : chu
    return ra
  }

  ra.loi = `Quá ${TOI_DA_CHUYEN_HUONG} lần chuyển hướng — nhiều khả năng là vòng lặp.`
  return ra
}

/** Bốn biến thể http/https × www/không-www, để chấm mục chuyển hướng về một địa chỉ. */
export async function bonBienThe(mien: string): Promise<KetQuaTai[]> {
  const m = mien.replace(/^www\./, '')
  return await Promise.all(
    [`http://${m}/`, `http://www.${m}/`, `https://${m}/`, `https://www.${m}/`]
      .map((u) => taiTrang(u, mien)),
  )
}
