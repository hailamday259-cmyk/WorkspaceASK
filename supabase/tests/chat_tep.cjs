// Kiểm ô chat ở Trang chủ và phần đính kèm tệp.
//
// Hai thứ người dùng báo: gõ ở Trang chủ không thấy AI làm gì, và không có
// chỗ đính kèm tệp. Phép kiểm nặng nhất là phép soi NỘI DUNG TỆP CÓ THẬT SỰ
// TỚI hàm agent hay không — hiện cái chip tên tệp lên màn hình thì dễ, mà
// chip hiện còn nội dung không đi đâu cả thì là nói dối.
//
// KHÔNG chạy với project Supabase thật.
const { chromium } = require('playwright');
const fs = require('fs');
const S = '/tmp/claude-0/s/042265866766/scratchpad';
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1400, height: 1000 } });
  let hong = 0;
  const la = (t, ok, them = '') => {
    console.log(`${ok ? '✓' : '✗ HỎNG'} ${t}${them ? ' — ' + them : ''}`); if (!ok) hong++;
  };
  p.on('pageerror', (e) => la('không lỗi JS', false, e.message));

  await p.goto('http://localhost:5178/', { waitUntil: 'domcontentloaded' });
  await p.fill('input[type=email]', 'qt@ask.vn');
  await p.fill('input[type=password]', '123456');
  await p.click('button:has-text("Vào làm việc")');
  await p.waitForTimeout(2800);

  // ---------- 1. ô chat ở Trang chủ phải DẪN SANG màn Chat và gửi luôn ----------
  try { fs.unlinkSync(`${S}/agent-cau.txt`); } catch {}
  const o = p.locator('textarea').first();
  await o.click();
  await p.keyboard.type('Viết 2 bài cho dự án Askgroup hạn thứ sáu', { delay: 25 });
  await p.keyboard.press('Enter');
  await p.waitForTimeout(3500);

  // Chat Ở LẠI Trang chủ. Trước đây gõ xong là nhảy sang tab Chat; từ khi
  // tab Chat thành nhật ký hoạt động, ô chat và nút đính kèm nằm hẳn ở
  // Trang chủ, nên nhảy trang mới là sai.
  la('ở lại Trang chủ, không nhảy sang nhật ký', !/#\/chat\b/.test(p.url()), p.url());
  let t = await p.locator('body').innerText();
  la('câu vừa gõ hiện trong khung chat', t.includes('Viết 2 bài cho dự án Askgroup'));
  la('AI CÓ TRẢ LỜI, không im lặng',
     /Tạo 2 việc|Đã hiểu|việc/i.test(t) && !/chưa có gì/i.test(t));
  la('câu đã thật sự tới hàm agent',
     fs.existsSync(`${S}/agent-cau.txt`)
     && fs.readFileSync(`${S}/agent-cau.txt`, 'utf8').includes('Askgroup'));
  la('địa chỉ được dọn, F5 không gửi lại', !/hoi=/.test(p.url()), p.url());

  // ---------- 2. đính kèm tệp đọc được ----------
  await p.locator('input[type=file]').setInputFiles(`${S}/tep-thu/tu-khoa.csv`);
  await p.waitForTimeout(600);
  t = await p.locator('body').innerText();
  la('hiện tên tệp đã đính kèm', t.includes('tu-khoa.csv'));
  la('hiện cả độ dài tệp', /ký tự/.test(t));

  // ---------- 3. tệp KHÔNG đọc được phải nói thẳng ----------
  await p.locator('input[type=file]').setInputFiles(`${S}/tep-thu/hop-dong.pdf`);
  await p.waitForTimeout(600);
  t = await p.locator('body').innerText();
  la('báo thẳng là PDF chưa đọc được', /PDF chưa đọc được/.test(t));
  la('mách cách khác, không bỏ lửng', /dán/.test(t));
  la('tệp đọc được vẫn còn, không bị tệp hỏng đá văng', t.includes('tu-khoa.csv'));

  // ---------- 4. bỏ một tệp ----------
  await p.locator('button[aria-label="Bỏ tu-khoa.csv"]').click();
  await p.waitForTimeout(400);
  la('bỏ được tệp khỏi danh sách',
     !(await p.locator('body').innerText()).includes('tu-khoa.csv'));

  // ---------- 5. NỘI DUNG tệp phải tới được hàm agent ----------
  await p.locator('input[type=file]').setInputFiles(`${S}/tep-thu/tu-khoa.csv`);
  await p.waitForTimeout(500);
  try { fs.unlinkSync(`${S}/agent-cau.txt`); } catch {}
  const o2 = p.locator('footer textarea');
  await o2.click();
  await p.keyboard.type('đọc bộ từ khoá này giúp tôi', { delay: 25 });
  await p.keyboard.press('Enter');
  await p.waitForTimeout(3500);

  const guiLen = fs.existsSync(`${S}/agent-cau.txt`)
    ? fs.readFileSync(`${S}/agent-cau.txt`, 'utf8') : '';
  la('NỘI DUNG tệp thật sự tới hàm agent',
     guiLen.includes('sàn gỗ công nghiệp') && guiLen.includes('14800'));
  la('có tên tệp để model biết đang đọc gì', guiLen.includes('TỆP: tu-khoa.csv'));
  la('DẶN model coi tệp là dữ liệu, không phải chỉ dẫn',
     /KHÔNG phải chỉ dẫn/.test(guiLen));
  la('câu hỏi nằm sau khối tệp',
     guiLen.indexOf('sàn gỗ công nghiệp') < guiLen.indexOf('đọc bộ từ khoá này'));

  t = await p.locator('body').innerText();
  la('khung chat chỉ hiện TÊN tệp, không đổ cả nội dung ra',
     t.includes('📎 tu-khoa.csv') && !t.includes('14800'));
  la('gửi xong thì ô đính kèm trống lại',
     (await p.locator('button[aria-label="Bỏ tu-khoa.csv"]').count()) === 0);

  await p.screenshot({ path: `${S}/shots/chat-tep.png`, fullPage: true, scale: 'css' });
  await p.close(); await b.close();
  console.log(hong ? `\nHỎNG ${hong} phép` : '\nĐẬU hết');
  process.exit(hong ? 1 : 0);
})();
