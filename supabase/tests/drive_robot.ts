/**
 * KHÔNG chạy với project Supabase thật, và KHÔNG gọi Google thật.
 *
 * Chạy THẬT hàm doc-drive, trỏ vào một Google giả dưới máy. Khoá RSA được
 * sinh ngay trong bộ kiểm, nên repo không chứa khoá nào.
 *
 * Mã tệp trong đây là mã GIẢ. Một mã tệp Google thật là đủ để mở tài liệu
 * đã chia sẻ theo link, nên không bao giờ viết mã thật vào repo.
 */

const CONG_OAUTH = 54430
const CONG_SHEETS = 54431
const CONG_DRIVE = 54432
const CONG_HAM = 8000
const ID = '1ThuNghiemGiaKhongPhaiTaiLieuThat01'

let dau = 0, hong = 0
const la = (ten: string, dat: boolean, them = '') => {
  if (dat) { dau++; console.log(`  ĐẬU  ${ten}`) }
  else { hong++; console.log(`  HỎNG ${ten}${them ? ` — ${them}` : ''}`) }
}

// ---- Khoá RSA sinh tại chỗ, rồi gói thành JSON y như Google phát ----
const cap = await crypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
  true, ['sign', 'verify'],
) as CryptoKeyPair
const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', cap.privateKey))
const b64 = btoa(Array.from(pkcs8, (x) => String.fromCharCode(x)).join(''))
const pem = `-----BEGIN PRIVATE KEY-----\n${(b64.match(/.{1,64}/g) ?? []).join('\n')}\n-----END PRIVATE KEY-----\n`
const EMAIL_ROBOT = 'robot-thu-nghiem@vi-du.vn'
const SA_JSON = JSON.stringify({ client_email: EMAIL_ROBOT, private_key: pem })

// ---- Google giả ----
let soLanXinVe = 0
let jwtNhanDuoc = ''
let duongSheets: string[] = []
let maTraVe = 200

const oauth = Deno.serve({ port: CONG_OAUTH, onListen() {} }, async (r) => {
  soLanXinVe++
  const f = new URLSearchParams(await r.text())
  jwtNhanDuoc = f.get('assertion') ?? ''
  return Response.json({ access_token: 've-gia-cua-bo-kiem', expires_in: 3600 })
})

const sheets = Deno.serve({ port: CONG_SHEETS, onListen() {} }, (r) => {
  const u = new URL(r.url)
  duongSheets.push(u.pathname + u.search)
  if (!r.headers.get('authorization')?.startsWith('Bearer ')) {
    return new Response('thiếu vé', { status: 401 })
  }
  if (maTraVe !== 200) return new Response('x', { status: maTraVe })
  if (u.pathname.endsWith('/values:batchGet')) {
    const ds = u.searchParams.getAll('ranges')
    return Response.json({
      valueRanges: ds.map((t) => ({ values: [['viec', 'gio'], [`cua ${t}`, '4']] })),
    })
  }
  return Response.json({
    sheets: [
      { properties: { title: 'Dashboard' } },
      { properties: { title: 'Cong viec tuan T12027' } },
    ],
  })
})

const drive = Deno.serve({ port: CONG_DRIVE, onListen() {} }, () =>
  new Response('noi dung tai lieu noi bo', { status: 200 }))

const ham = new Deno.Command(Deno.execPath(), {
  args: ['run', '--allow-all', '--no-check', 'supabase/functions/doc-drive/index.ts'],
  env: {
    GOOGLE_SA_JSON: SA_JSON,
    GOOGLE_OAUTH_URL: `http://localhost:${CONG_OAUTH}/token`,
    GOOGLE_SHEETS_URL: `http://localhost:${CONG_SHEETS}`,
    GOOGLE_DRIVE_URL: `http://localhost:${CONG_DRIVE}`,
  },
  stdout: 'null', stderr: 'piped',
}).spawn()
await new Promise((r) => setTimeout(r, 2500))

const goi = (than: unknown) =>
  fetch(`http://localhost:${CONG_HAM}/`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(than),
  })

try {
  console.log('\n--- 1. Sổ Trang tính nội bộ: đọc được, đủ mọi tab ---')
  {
    const r = await goi({ ma_tep: ID, loai: 'trang_tinh', ten: 'so.xlsx' })
    const d = await r.json()
    la('đọc được, không báo lỗi', !d.loi, d.loi)
    la('đi qua robot', d.qua_robot === true)
    la('trả về đủ tên tab', JSON.stringify(d.ten_tab ?? []).includes('T12027'))
    la('nội dung mang dấu SHEET', (d.chu ?? '').includes('### SHEET: Dashboard'))
    la('và có tab thứ hai', (d.chu ?? '').includes('### SHEET: Cong viec tuan T12027'))
    la('có dữ liệu ô, không chỉ tên', (d.chu ?? '').includes('cua Cong viec tuan T12027'))
  }

  console.log('\n--- 2. Hỏi tên tab TRƯỚC, rồi mới tải ---')
  {
    la('có gọi lấy danh sách tab', duongSheets.some((x) => x.includes('fields=sheets.properties.title')))
    la('rồi mới gọi lấy dữ liệu', duongSheets.some((x) => x.includes('values:batchGet')))
    const i = duongSheets.findIndex((x) => x.includes('fields='))
    const j = duongSheets.findIndex((x) => x.includes('batchGet'))
    la('đúng thứ tự đó', i >= 0 && j > i, `${i} rồi ${j}`)
  }

  console.log('\n--- 3. Tấm vé tự khai đúng khuôn Google đòi ---')
  {
    const [h, t] = jwtNhanDuoc.split('.')
    const doc = (x: string) => JSON.parse(atob(x.replace(/-/g, '+').replace(/_/g, '/')))
    la('ký bằng RS256', doc(h).alg === 'RS256')
    la('xưng đúng email robot', doc(t).iss === EMAIL_ROBOT)
    la('xin ĐÚNG quyền CHỈ ĐỌC', doc(t).scope === 'https://www.googleapis.com/auth/drive.readonly')
    la('KHÔNG xin quyền ghi', !String(doc(t).scope).includes('drive.file')
      && doc(t).scope !== 'https://www.googleapis.com/auth/drive')
    la('có hạn dùng', doc(t).exp > doc(t).iat)
    la('chữ ký kiểm được bằng khoá công khai',
      await crypto.subtle.verify('RSASSA-PKCS1-v1_5', cap.publicKey,
        Uint8Array.from(atob(jwtNhanDuoc.split('.')[2].replace(/-/g, '+').replace(/_/g, '/')),
          (c) => c.charCodeAt(0)),
        new TextEncoder().encode(`${h}.${t}`)))
  }

  console.log('\n--- 4. Vé được giữ lại, không xin lại từng tệp ---')
  {
    const truoc = soLanXinVe
    await goi({ ma_tep: ID, loai: 'tai_lieu', ten: 'a.txt' })
    await goi({ ma_tep: ID, loai: 'tai_lieu', ten: 'b.txt' })
    la('hai lượt sau không xin thêm vé nào', soLanXinVe === truoc, `${truoc} → ${soLanXinVe}`)
  }

  console.log('\n--- 5. Tài liệu nội bộ ---')
  {
    const r = await goi({ ma_tep: ID, loai: 'tai_lieu', ten: 'brief.txt' })
    const d = await r.json()
    la('đọc được chữ', (d.chu ?? '').includes('noi dung tai lieu noi bo'))
  }

  console.log('\n--- 6. Chưa chia sẻ cho robot: nói ĐÚNG việc cần làm ---')
  {
    maTraVe = 404
    const r = await goi({ ma_tep: ID, loai: 'trang_tinh', ten: 'so.xlsx' })
    const d = await r.json()
    la('không nói trống không là "không tìm thấy"', !/không tìm thấy/i.test(d.loi ?? ''), d.loi)
    la('nói rõ phải chia sẻ cho robot', /chia sẻ/i.test(d.loi ?? ''), d.loi)
    la('và nêu đúng email robot để dán vào', (d.loi ?? '').includes(EMAIL_ROBOT))
    maTraVe = 200
  }

  console.log('\n--- 7. Mã tệp bậy bị chặn trước khi ghép vào địa chỉ ---')
  {
    const truoc = duongSheets.length
    const r = await goi({ ma_tep: '../../../tokens', loai: 'trang_tinh', ten: 'x' })
    const d = await r.json()
    la('bị từ chối', !!d.loi)
    la('và KHÔNG gọi Google lần nào', duongSheets.length === truoc,
      duongSheets.slice(truoc).join(' | '))
  }

  console.log('\n--- 8. Không bao giờ lộ khoá riêng ra client ---')
  {
    const r = await goi({ ma_tep: ID, loai: 'trang_tinh', ten: 'so.xlsx' })
    const chu = await r.text()
    la('không có khoá riêng trong câu trả lời', !chu.includes('PRIVATE KEY'))
    la('không có vé trong câu trả lời', !chu.includes('ve-gia-cua-bo-kiem'))
    la('không có email robot khi mọi thứ bình thường', !chu.includes(EMAIL_ROBOT))
  }
  console.log('\n--- 9. Tự kiểm robot: không cần tệp nào ---')
  {
    const r = await goi({ kiem_robot: true })
    const d = await r.json()
    la('trả 2xx, không bắt client đoán', r.status >= 200 && r.status < 300, String(r.status))
    la('báo robot đang bật', d.on === true)
    la('in email để dán vào hộp Chia sẻ', d.email_robot === EMAIL_ROBOT, d.email_robot)
    la('nói rõ việc cần làm tiếp', /Người xem/.test(d.cau ?? ''), d.cau)
  }
} finally {
  ham.kill()
  await ham.status
  await oauth.shutdown(); await sheets.shutdown(); await drive.shutdown()
}

console.log(`\nTổng: ${dau} đậu, ${hong} hỏng`)
if (hong) Deno.exit(1)
