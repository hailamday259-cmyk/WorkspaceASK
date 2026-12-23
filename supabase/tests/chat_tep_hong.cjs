// Khi hàm agent CHẾT mà người dùng vẫn đính kèm tệp.
//
// Đây đúng cảnh anh gặp: hàm agent không gọi được, bộ luật nhảy vào đỡ, dính
// chữ "lên lịch" rồi trả về "Xếp lại lịch TOÀN BỘ việc chưa xong" — một việc
// khác hẳn, nói chắc nịch, mà cái tệp thì không ai đọc. Bộ luật không mở nổi
// file, nên có tệp là phải nói thẳng ra, không được đoán.
//
// KHÔNG chạy với project Supabase thật.
const { chromium } = require('playwright');
const S = '/tmp/claude-0/s/042265866766/scratchpad';
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1400, height: 1000 } });
  let hong = 0;
  const la = (t, ok, x = '') => {
    console.log(`${ok ? '✓' : '✗ HỎNG'} ${t}${x ? ' — ' + x : ''}`); if (!ok) hong++;
  };
  p.on('pageerror', (e) => la('không lỗi JS', false, e.message));

  await p.goto('http://localhost:5178/', { waitUntil: 'domcontentloaded' });
  await p.fill('input[type=email]', 'qt@ask.vn');
  await p.fill('input[type=password]', '123456');
  await p.click('button:has-text("Vào làm việc")');
  await p.waitForTimeout(2800);
  await p.evaluate(() => { window.location.hash = '#/chat'; });
  await p.waitForTimeout(2000);

  // câu thật anh đã gõ, kèm tệp
  await p.locator('input[type=file]').setInputFiles(`${S}/tep-thu/tu-khoa.csv`);
  await p.waitForTimeout(500);
  await p.locator('footer textarea').click();
  await p.keyboard.type(
    'T muốn lên lịch tháng 12 dựa theo file đính kèm ở mục Timeline tổng thể dự kiến 2026. '
    + 'Hãy soạn rồi tự động thêm vào task giúp t', { delay: 10 });
  await p.keyboard.press('Enter');
  await p.waitForTimeout(3500);

  const t = await p.locator('main').innerText();
  la('KHÔNG còn hứa "Xếp lại lịch toàn bộ việc chưa xong"',
     !/Xếp lại lịch toàn bộ/.test(t));
  la('nói thẳng là chưa đọc được tệp', /CHƯA ĐƯỢC ĐỌC|chưa đọc được tệp/i.test(t));
  la('mách rằng cần hàm agent', /hàm agent/.test(t));
  // Hai bệnh khác nhau, lời khuyên phải khác nhau. Bản đầu gộp làm một câu.
  const che = process.env.AGENT_MODE === 'khongco';
  la(che ? 'chưa deploy: mách thẳng lệnh deploy'
         : 'deploy rồi mà thiếu khoá: mách chèn khoá',
     che ? /functions deploy agent/.test(t) : /chèn khoá/.test(t),
     (t.match(/(npx supabase|\.\/supabase)[^\n]*/) || [''])[0]);
  la(che ? 'chưa deploy: KHÔNG đổ cho khoá API'
         : 'thiếu khoá: KHÔNG bảo đi deploy',
     che ? !/chèn khoá/.test(t) : !/functions deploy/.test(t));
  la('KHÔNG in nguyên câu tiếng Anh', !/Failed to send a request|non-2xx/.test(t));
  la('không ghi việc nào vào CSDL', !/Đã ghi|Đã tạo \d+ việc/.test(t));

  await p.screenshot({ path: `${S}/shots/chat-hong.png`, fullPage: true, scale: 'css' });
  await p.close(); await b.close();
  console.log(hong ? `\nHỎNG ${hong} phép` : '\nĐẬU hết');
  process.exit(hong ? 1 : 0);
})();
