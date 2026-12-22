/**
 * Sinh _headers và _redirects cho Cloudflare Pages, vào thẳng dist/.
 *
 * Vì sao sinh lúc build chứ không viết tay: CSP phải ghi đúng tên miền
 * Supabase. Viết tay thì đổi dự án Supabase là CSP chặn mất app, mà lỗi đó
 * chỉ hiện trong console trình duyệt nên rất dễ mất cả buổi để tìm.
 */
import { writeFileSync, existsSync } from 'node:fs'

const DIST = 'dist'
if (!existsSync(DIST)) {
  console.error('Chưa có dist/. Chạy `npm run build` trước.')
  process.exit(1)
}

const url = process.env.VITE_SUPABASE_URL?.trim()
let host = ''
if (url) {
  try {
    host = new URL(url).origin
  } catch {
    console.error(`VITE_SUPABASE_URL không phải URL hợp lệ: ${url}`)
    process.exit(1)
  }
} else {
  // Không đoán một tên miền nào đó: nói ra, vì app sẽ chạy ở chế độ demo.
  console.warn('! VITE_SUPABASE_URL trống — CSP sẽ không cho gọi Supabase.')
  console.warn('  App deploy ra sẽ chạy ở chế độ demo (dữ liệu mẫu).')
}

const noiToi = host ? `${host} ${host.replace(/^http/, 'ws')}` : ''

const csp = [
  `default-src 'self'`,
  `script-src 'self'`,
  // React đặt style thẳng lên thẻ (bề rộng cột Gantt, thanh tải), nên phải
  // cho phép style nội tuyến. Không nới script-src như vậy.
  `style-src 'self' 'unsafe-inline'`,
  `img-src 'self' data:`,
  `font-src 'self'`,
  `connect-src 'self'${noiToi ? ' ' + noiToi : ''}`,
  `frame-ancestors 'none'`,
  `base-uri 'self'`,
  `form-action 'self'`,
  `object-src 'none'`,
].join('; ')

writeFileSync(
  `${DIST}/_headers`,
  `/*
  Content-Security-Policy: ${csp}
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
  Strict-Transport-Security: max-age=31536000; includeSubDomains

# Tên file có băm nội dung nên đổi nội dung là đổi tên: cache vĩnh viễn an toàn.
/assets/*
  Cache-Control: public, max-age=31536000, immutable

# index.html KHÔNG cache, nếu không người dùng vẫn mở bản cũ sau khi deploy.
# Phải ghi cả "/" lẫn "/index.html": Cloudflare khớp theo đường dẫn người dùng
# gõ, mà hầu hết mọi người vào "/" chứ không vào "/index.html".
/
  Cache-Control: no-cache

/index.html
  Cache-Control: no-cache
`,
)

// KHÔNG sinh _redirects.
//
// Luật "/*  /index.html  200" chạy được trên Cloudflare Pages đời cũ, nhưng
// Workers Assets từ chối thẳng: chính /index.html cũng khớp /*, nên nó coi là
// vòng lặp vô hạn và chặn cả lần deploy (code 100324).
//
// App này dùng hash routing (#/gantt), tức là trình duyệt KHÔNG bao giờ gửi
// phần sau dấu # lên máy chủ — mọi đường dẫn thật đều là "/". Nên không cần
// luật nào cả. Trường hợp duy nhất nó từng lo là ai đó gõ tay một đường dẫn
// không có thật, và việc đó do not_found_handling trong wrangler.jsonc lo.

console.log(`dist/_headers: xong.`)
console.log(`  CSP cho phép gọi: ${noiToi || '(không có Supabase)'}`)
