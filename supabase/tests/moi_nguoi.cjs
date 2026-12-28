// Kiểm luồng MỜI NGƯỜI: quản trị gửi lời mời kèm vai trò, người nhận bấm
// link, đặt mật khẩu, vào app đúng vai trò đó.
//
// ĐỪNG CHẠY FILE NÀY VỚI SUPABASE THẬT. Nó ghi và xoá bảng loi_moi.
//
// Ba điều phải chốt, không chỉ đọc chữ trên màn:
//
//  1. VAI TRÒ ĐI KÈM LỜI MỜI PHẢI XUỐNG TỚI CSDL. Bấm nút xong thì hỏi thẳng
//     Postgres: vai_tro_duoc_moi(email) có trả về đúng vai trò đã chọn không.
//     Chỉ xem chữ "đã gửi" trên màn thì một bản chỉ sửa giao diện vẫn đậu.
//
//  2. NGƯỜI KHÔNG PHẢI QUẢN TRỊ KHÔNG MỜI ĐƯỢC. Và phải chặn ở HÀM, không
//     phải chỉ ẩn nút: bộ kiểm gọi thẳng hàm bằng token của nhân viên.
//
//  3. LINK MỜI PHẢI DẪN TỚI MÀN ĐẶT MẬT KHẨU, và chắn không cho vào app.
//     Thiếu bước này thì người được mời vào được một lần rồi lần sau không
//     đăng nhập lại được, vì họ chưa hề có mật khẩu.
const { chromium } = require('playwright');
const { execSync } = require('child_process');

const P = 'psql -h /tmp -p 54399 -U postgres -d asktest -tAc';
const sql = (s) => execSync(`${P} "${s}"`).toString().trim();

let dau = 0, hong = 0;
const chot = (ok, ten, them = '') => {
  if (ok) { dau++; console.log(`✓ ${ten}${them ? ' — ' + them : ''}`); }
  else { hong++; console.log(`✗ HỎNG ${ten}${them ? ' — ' + them : ''}`); }
};

const MOI = 'nguoi-moi@vi-du.vn';

async function vao(p, email) {
  await p.goto('http://localhost:5178/', { waitUntil: 'domcontentloaded' });
  await p.fill('input[type=email]', email);
  await p.fill('input[type=password]', '123456');
  await p.click('button:has-text("Vào làm việc")');
  await p.waitForTimeout(2500);
}

(async () => {
  sql(`delete from loi_moi`);
  sql(`delete from nguoi where email='${MOI}'`);

  const b = await chromium.launch({ args: ['--no-sandbox'] });

  // ---------- nhân viên: không thấy ô mời ----------
  let c = await b.newContext({ viewport: { width: 1280, height: 950 } });
  let p = await c.newPage();
  await vao(p, 'nv@ask.vn');
  await p.goto('http://localhost:5178/#/nguoi-dung', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2000);
  chot(await p.locator('input[aria-label="Email người được mời"]').count() === 0,
       'nhân viên KHÔNG thấy ô mời');

  // Và chặn ở HÀM chứ không chỉ ẩn nút: gọi thẳng bằng token của nhân viên.
  const chanOHam = await p.evaluate(async () => {
    const { data, error } = await window.__sb.functions.invoke('moi-nguoi', {
      body: { email: 'len-quyen@vi-du.vn', vai_tro: 'quan_tri' },
    });
    return { co_loi: Boolean(error), data };
  });
  chot(chanOHam.co_loi, 'và HÀM cũng từ chối nhân viên, không chỉ ẩn nút');
  chot(sql(`select count(*) from loi_moi where email='len-quyen@vi-du.vn'`) === '0',
       'nhân viên không ghi được lời mời nào');
  await c.close();

  // ---------- quản trị mời ----------
  c = await b.newContext({ viewport: { width: 1280, height: 1150 } });
  p = await c.newPage();
  await vao(p, 'qt@ask.vn');
  await p.goto('http://localhost:5178/#/nguoi-dung', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2000);
  chot(await p.locator('input[aria-label="Email người được mời"]').count() === 1,
       'quản trị thấy ô mời');

  await p.fill('input[aria-label="Email người được mời"]', MOI);
  await p.selectOption('select[aria-label="Vai trò của người được mời"]', 'quan_ly');
  await p.click('button:has-text("Gửi lời mời")');
  await p.waitForTimeout(6000);

  const bao = await p.locator('[role=status]').first().innerText().catch(() => '');
  chot(/đã gửi/i.test(bao), 'màn báo đã gửi', bao.slice(0, 60));

  // ĐIỀU QUAN TRỌNG NHẤT: vai trò đã xuống tới CSDL chưa.
  chot(sql(`select vai_tro_duoc_moi('${MOI}')`) === 'quan_ly',
       'VAI TRÒ ĐI KÈM LỜI MỜI ĐÃ XUỐNG CSDL',
       sql(`select vai_tro_duoc_moi('${MOI}')`));
  chot(sql(`select count(*) from loi_moi where email='${MOI}' and dung_luc is null`) === '1',
       'và lời mời còn treo, chờ người ta bấm link');

  // Thư thật sự được bảo gửi tới đúng địa chỉ đó.
  const thu = require('fs').readFileSync(process.env.THU_MOI || '/tmp/thu-moi.txt', 'utf8').trim();
  chot(thu === MOI, 'và đã bảo Supabase gửi thư tới đúng email', thu);

  // Email đã có tài khoản: báo rõ, và KHÔNG để lại lời mời treo.
  await p.fill('input[aria-label="Email người được mời"]', 'datontai@vi-du.vn');
  await p.click('button:has-text("Gửi lời mời")');
  await p.waitForTimeout(6000);
  const loi = await p.locator('[role=alert]').first().innerText().catch(() => '');
  chot(/đã có tài khoản/i.test(loi), 'email đã có tài khoản thì báo rõ', loi.slice(0, 50));
  chot(sql(`select count(*) from loi_moi where email='datontai@vi-du.vn'`) === '0',
       'và KHÔNG để lại lời mời treo khi thư không gửi được');
  await c.close();

  // ---------- người được mời bấm link ----------
  // Link của Supabase trả về app kèm mẩu băm #...&type=invite. Dùng phiên
  // của một tài khoản có thật để mô phỏng: điều đang kiểm là app có CHẮN
  // bắt đặt mật khẩu khi thấy type=invite hay không.
  c = await b.newContext({ viewport: { width: 1280, height: 950 } });
  p = await c.newPage();
  await vao(p, 'nv2@ask.vn');
  const phien = await p.evaluate(async () => {
    const { data } = await window.__sb.auth.getSession();
    return { at: data.session.access_token, rt: data.session.refresh_token };
  });
  await c.close();

  c = await b.newContext({ viewport: { width: 1280, height: 950 } });
  p = await c.newPage();
  // expires_in và token_type là BẮT BUỘC: thiếu chúng thì supabase-js không
  // coi đây là link đăng nhập, bỏ qua mẩu băm, và app chỉ hiện màn đăng nhập.
  // Link thật của Supabase luôn có đủ, nên bộ kiểm phải dựng cho giống.
  await p.goto(`http://localhost:5178/#access_token=${phien.at}`
    + `&refresh_token=${phien.rt}&expires_in=3600&token_type=bearer&type=invite`,
    { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3500);

  const chu = await p.locator('body').innerText();
  chot(/đặt mật khẩu/i.test(chu), 'link mời dẫn tới màn ĐẶT MẬT KHẨU');
  chot(!/bảng việc|danh sách dự án/i.test(chu),
       'và CHẮN không cho vào thẳng app khi chưa đặt');
  chot(await p.locator('input[type=password]').count() === 2,
       'có hai ô mật khẩu để gõ lại cho chắc');

  // Gõ lệch nhau thì chặn, không gửi đi.
  await p.locator('input[type=password]').nth(0).fill('matkhaudai123');
  await p.locator('input[type=password]').nth(1).fill('golech999');
  await p.click('button:has-text("Đặt mật khẩu")');
  await p.waitForTimeout(800);
  chot(/chưa giống nhau/i.test(await p.locator('[role=alert]').first().innerText().catch(() => '')),
       'hai ô lệch nhau thì chặn lại');

  // ---------- link mời đã dùng rồi / hết hạn ----------
  // Link của Supabase chỉ dùng được MỘT LẦN. Bấm lần hai thì mẩu băm mang
  // lỗi chứ không mang mã, và app phải nói rõ là mời lại — không thì người
  // ta đứng trước màn đăng nhập trống trơn mà không hiểu vì sao.
  // Ngữ cảnh SẠCH: người được mời bấm link hỏng thì chưa có phiên nào. Dùng
  // lại trang cũ thì nó còn phiên và còn cả lời báo lỗi cũ trên màn.
  await c.close();
  c = await b.newContext({ viewport: { width: 1100, height: 800 } });
  p = await c.newPage();
  await p.goto('http://localhost:5178/#error=access_denied&error_code=otp_expired'
    + '&error_description=Email+link+is+invalid+or+has+expired&sb=',
    { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  const loiLink = await p.locator('[role=alert]').first().innerText().catch(() => '');
  chot(/đã dùng rồi|hết hạn/i.test(loiLink), 'link đã dùng rồi thì nói rõ vì sao',
       loiLink.slice(0, 50));
  chot(/mời lại|lời mời mới/i.test(loiLink), 'và nói luôn phải làm gì tiếp');

  await b.close();
  sql(`delete from loi_moi`);
  console.log(hong ? `\n${hong} HỎNG` : '\nTất cả đậu');
  process.exit(hong ? 1 : 0);
})();
