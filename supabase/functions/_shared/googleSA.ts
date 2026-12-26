/**
 * Lấy vé vào Google bằng TÀI KHOẢN ROBOT (service account).
 *
 * Vì sao cần: đường cũ chỉ đọc được tài liệu đã mở "Bất kỳ ai có link".
 * Tài liệu nội bộ của công ty thì Google trả về trang đăng nhập, và app
 * đành chịu. Robot giải chuyện đó mà KHÔNG phải bắt từng người bấm đồng ý:
 * chia sẻ thư mục cho email của robot đúng như chia sẻ cho một đồng nghiệp,
 * thế là xong, một lần cho mọi tệp trong đó.
 *
 * BỐN ĐIỀU KHÔNG ĐƯỢC BỎ:
 *
 * 1. KHOÁ RIÊNG CHỈ SỐNG TRONG BIẾN MÔI TRƯỜNG CỦA MÁY CHỦ. Nó không vào
 *    cơ sở dữ liệu, không vào bundle trình duyệt, không vào câu trả lời.
 *    Ai cầm được nó là đọc được mọi tệp đã chia sẻ cho robot.
 *
 * 2. QUYỀN CHỈ ĐỌC. Scope là drive.readonly. Robot không sửa, không xoá
 *    được gì, kể cả khi có người lừa được nó gọi nhầm chỗ.
 *
 * 3. ĐỊA CHỈ GỌI DO MÁY CHỦ DỰNG, NGƯỜI DÙNG CHỈ ĐƯA MÃ TỆP. Đây là chỗ
 *    khác hẳn đường công khai. Đường công khai không mang vé nên tải nhầm
 *    địa chỉ chỉ phí công; đường này MANG VÉ, nên nếu để người dùng đặt
 *    địa chỉ thì họ sai khiến được máy chủ cầm vé đi gọi chỗ khác. Mã tệp
 *    bị soi bằng mẫu chặt trước khi ghép vào địa chỉ.
 *
 * 4. VÉ ĐƯỢC GIỮ LẠI DÙNG TIẾP. Mỗi lần xin vé là một lần ký RSA và một
 *    vòng gọi mạng. Vé sống một giờ; xin lại cho từng tệp là phí.
 */

/** Chỉ đọc. Không bao giờ xin quyền ghi. */
const PHAM_VI = 'https://www.googleapis.com/auth/drive.readonly'

/** Xin vé mới khi vé cũ còn dưới ngần này giây, cho khỏi hết hạn giữa chừng. */
const DEM_TRUOC = 120

export interface RobotGoogle { email: string; khoaRiengPem: string }

/** Mã tệp Google: chữ, số, gạch ngang, gạch dưới. Không gì khác. */
export function maTepHopLe(id: string): boolean {
  return /^[A-Za-z0-9_-]{10,200}$/.test(id)
}

export function gocOAuth(): string {
  return Deno.env.get('GOOGLE_OAUTH_URL') ?? 'https://oauth2.googleapis.com/token'
}
export function gocSheets(): string {
  return Deno.env.get('GOOGLE_SHEETS_URL') ?? 'https://sheets.googleapis.com'
}
export function gocDrive(): string {
  return Deno.env.get('GOOGLE_DRIVE_URL') ?? 'https://www.googleapis.com'
}

/**
 * Đọc hồ sơ robot từ biến môi trường.
 *
 * Trả về null khi chưa cấu hình — đó là trạng thái bình thường, không phải
 * lỗi: app vẫn chạy đường công khai như trước.
 */
export function docRobot(): RobotGoogle | null {
  const tho = Deno.env.get('GOOGLE_SA_JSON')
  if (!tho || !tho.trim()) return null
  let h: { client_email?: unknown; private_key?: unknown }
  try { h = JSON.parse(tho) } catch { throw new Error('GOOGLE_SA_JSON không phải JSON hợp lệ.') }
  const email = String(h.client_email ?? '')
  const khoa = String(h.private_key ?? '')
  if (!email || !khoa) {
    throw new Error('GOOGLE_SA_JSON thiếu client_email hoặc private_key.')
  }
  return { email, khoaRiengPem: khoa }
}

function b64url(b: Uint8Array | string): string {
  const s = typeof b === 'string'
    ? b
    : Array.from(b, (x) => String.fromCharCode(x)).join('')
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

async function napKhoa(pem: string): Promise<CryptoKey> {
  const than = pem
    .replace(/-----BEGIN [A-Z ]+-----/g, '')
    .replace(/-----END [A-Z ]+-----/g, '')
    .replace(/\s+/g, '')
  const der = Uint8Array.from(atob(than), (c) => c.charCodeAt(0))
  return await crypto.subtle.importKey(
    'pkcs8', der.buffer as ArrayBuffer,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign'],
  )
}

/** Dựng và ký tấm vé tự khai (JWT) mà Google đổi lấy access token. */
export async function kyJwt(r: RobotGoogle, bayGio = Math.floor(Date.now() / 1000)): Promise<string> {
  const dau = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const than = b64url(JSON.stringify({
    iss: r.email,
    scope: PHAM_VI,
    aud: gocOAuth(),
    iat: bayGio,
    exp: bayGio + 3600,
  }))
  const khoa = await napKhoa(r.khoaRiengPem)
  const chuKy = new Uint8Array(await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5', khoa, new TextEncoder().encode(`${dau}.${than}`),
  ))
  return `${dau}.${than}.${b64url(chuKy)}`
}

let veDangGiu: { token: string; hetHan: number } | null = null

/** Chỉ dùng trong bộ kiểm: quên vé đang giữ. */
export function quenVe(): void { veDangGiu = null }

export async function layVe(): Promise<string> {
  const bayGio = Math.floor(Date.now() / 1000)
  if (veDangGiu && veDangGiu.hetHan - DEM_TRUOC > bayGio) return veDangGiu.token

  const r = docRobot()
  if (!r) throw new Error('CHUA_CAU_HINH_ROBOT')

  const jwt = await kyJwt(r, bayGio)
  const res = await fetch(gocOAuth(), {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  })
  const chu = await res.text()
  if (!res.ok) {
    // KHÔNG ném nguyên văn: thân lỗi của Google có khi vọng lại cả tấm vé
    // đã ký, mà tấm vé ấy đổi được thành quyền đọc thật.
    throw new Error(`Google không cấp vé cho robot (${res.status}). `
      + 'Kiểm lại GOOGLE_SA_JSON và xem đã bật Drive API chưa.')
  }
  let d: { access_token?: unknown; expires_in?: unknown }
  try { d = JSON.parse(chu) } catch { throw new Error('Google trả vé không phải JSON.') }
  const token = String(d.access_token ?? '')
  if (!token) throw new Error('Google trả vé rỗng.')
  const song = Number(d.expires_in ?? 3600)
  veDangGiu = { token, hetHan: bayGio + (Number.isFinite(song) ? song : 3600) }
  return token
}
