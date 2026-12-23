// Kiểm màn Máy agent: ô khai nơi nối AI, lệnh dựng sẵn, nút thử kết nối.
//
// Phép nặng nhất: KHOÁ API KHÔNG ĐƯỢC HIỆN NGUYÊN VẸN trên màn hình, và không
// được gửi đi đâu. Ảnh chụp màn hình thì đi khắp nơi.
//
// KHÔNG chạy với project Supabase thật.
const { chromium } = require('playwright');
const S = '/tmp/claude-0/s/042265866766/scratchpad';
const KHOA = 'sk-ant-api03-KHOA-GIA-CHI-DE-KIEM-9999';
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1400, height: 1100 },
                                   permissions: ['clipboard-read', 'clipboard-write'] });
  const p = await ctx.newPage();
  let hong = 0;
  const la = (t, ok, x = '') => {
    console.log(`${ok ? '✓' : '✗ HỎNG'} ${t}${x ? ' — ' + x : ''}`); if (!ok) hong++;
  };
  p.on('pageerror', (e) => la('không lỗi JS', false, e.message));

  // bắt mọi request rời trình duyệt, để soi khoá có lọt ra không
  const daGui = [];
  p.on('request', (r) => daGui.push(r.url() + ' ' + (r.postData() || '')));

  await p.goto('http://localhost:5178/', { waitUntil: 'domcontentloaded' });
  await p.fill('input[type=email]', 'qt@ask.vn');
  await p.fill('input[type=password]', '123456');
  await p.click('button:has-text("Vào làm việc")');
  await p.waitForTimeout(2800);
  await p.evaluate(() => { window.location.hash = '#/may-agent'; });
  await p.waitForTimeout(1800);

  let t = await p.locator('main').innerText();
  la('hết sáu dòng "chưa đăng nhập" không bấm được', !/chưa đăng nhập/.test(t));
  // Mặc định OpenAI, vì đó là bên anh đang dùng.
  la('mặc định chọn sẵn OpenAI', (await p.locator('select[aria-label="Bên chạy model"]').inputValue()) === 'openai');
  la('có ô chọn model', await p.locator('input[aria-label^="Model"]').count() > 0);
  la('có ô địa chỉ riêng cho Azure/cổng công ty',
     await p.locator('input[aria-label^="Địa chỉ riêng"]').count() > 0);
  la('có ô nhập khoá API', await p.locator('input[aria-label="Khoá API"]').count() > 0);
  la('có ô nhập địa chỉ webhook',
     await p.locator('input[aria-label^="Địa chỉ bộ chạy"]').count() > 0);
  la('có lệnh dựng sẵn', /supabase secrets set/.test(t));

  // --- gõ khoá, từng phím ---
  await p.locator('select[aria-label="Bên chạy model"]').selectOption('claude');
  await p.waitForTimeout(300);
  const oKhoa = p.locator('input[aria-label="Khoá API"]');
  await oKhoa.click();
  await p.keyboard.type(KHOA, { delay: 8 });
  await p.waitForTimeout(500);
  la('gõ từng phím giữ đủ chữ', (await oKhoa.inputValue()) === KHOA);
  la('ô khoá là ô mật khẩu, không hiện chữ',
     (await oKhoa.getAttribute('type')) === 'password');

  t = await p.locator('main').innerText();
  la('KHOÁ KHÔNG HIỆN NGUYÊN VẸN trên màn hình', !t.includes('KHOA-GIA-CHI-DE-KIEM'));
  la('nhưng có bản che để đối chiếu', /sk-ant-•|•{5,}/.test(t));
  la('lệnh trên màn hình cũng che khoá', !/secrets set ANTHROPIC_API_KEY=sk-ant-api03-R/.test(t));
  la('nói rõ khoá không được lưu', /không được lưu/.test(t));

  // --- soát khoá sai dạng ---
  await oKhoa.fill('sk-proj-nham-cua-openai');
  await p.locator('button:has-text("Chép lệnh thật")').click();
  await p.waitForTimeout(500);
  t = await p.locator('main').innerText();
  la('khoá sai dạng thì nhắc, không chép bừa', /sk-ant-/.test(t));

  // --- địa chỉ nội bộ bị chặn ---
  await oKhoa.fill(KHOA);
  const oUrl = p.locator('input[aria-label^="Địa chỉ bộ chạy"]');
  await oUrl.fill('https://192.168.1.9/chay');
  await p.locator('button:has-text("Chép lệnh thật")').click();
  await p.waitForTimeout(400);
  la('chặn địa chỉ nội bộ', /máy Supabase/.test(await p.locator('main').innerText()));
  await oUrl.fill('http://vi-du.com/chay');
  await p.waitForTimeout(400);
  la('chặn http, nói rõ vì sao', /chữ trần/.test(await p.locator('main').innerText()));

  // --- chép lệnh thật ---
  await oUrl.fill('https://vi-du.up.railway.app');
  await p.waitForTimeout(400);
  await p.locator('button:has-text("Chép lệnh thật")').click();
  await p.waitForTimeout(700);
  const kep = await p.evaluate(() => navigator.clipboard.readText());
  la('bản CHÉP mới có khoá thật', kep.includes(KHOA));
  la('bản chép đặt đúng biến Claude', kep.includes('ANTHROPIC_API_KEY='));
  la('bản chép có cả webhook', kep.includes('BO_CHAY_URL=https://vi-du.up.railway.app'));
  la('bản chép kết bằng lệnh deploy', /functions deploy agent/.test(kep.trim().split('\n').at(-1)));

  // --- đường OpenAI: model và địa chỉ riêng vào đúng biến ---
  await p.locator('select[aria-label="Bên chạy model"]').selectOption('openai');
  await p.waitForTimeout(300);
  await p.locator('input[aria-label="Khoá API"]').fill('sk-proj-GIA-DE-KIEM-0001');
  await p.locator('input[aria-label^="Model"]').fill('gpt-4o');
  await p.locator('input[aria-label^="Địa chỉ riêng"]').fill('https://cong-ty.openai.azure.com');
  await p.waitForTimeout(400);
  await p.locator('button:has-text("Chép lệnh thật")').click();
  await p.waitForTimeout(700);
  const kep2 = await p.evaluate(() => navigator.clipboard.readText());
  la('OpenAI: đặt đúng biến OPENAI_API_KEY', kep2.includes('OPENAI_API_KEY=sk-proj-GIA-DE-KIEM-0001'));
  la('OpenAI: KHÔNG đặt nhầm biến Claude', !kep2.includes('ANTHROPIC'));
  la('OpenAI: đặt model đã chọn', kep2.includes('OPENAI_MODEL=gpt-4o'));
  la('OpenAI: đặt địa chỉ riêng', kep2.includes('OPENAI_BASE_URL=https://cong-ty.openai.azure.com'));
  la('OpenAI: khai đúng nhà cung cấp', kep2.includes('NHA_CUNG_CAP=openai'));
  // Máy chạy thử trỏ vào localhost nên KHÔNG moi được mã dự án — và lúc đó
  // phải nói ra, chứ im lặng bỏ cờ ghim thì người dùng tưởng đã ghim rồi.
  la('không moi được mã thì KHÔNG ghim bừa', !kep2.includes('--remote='));
  la('và nói thẳng ra là chưa ghim',
     /Chưa đọc được mã dự án/.test(await p.locator('main').innerText()));
  la('lệnh deploy có --use-api để khỏi cần Docker', kep2.includes('--use-api'));

  // --- thử kết nối: hàm agent đang CHẾT (404) ---
  await p.locator('button:has-text("Thử kết nối")').click();
  await p.waitForTimeout(3000);
  t = await p.locator('main').innerText();
  la('thử kết nối nói THẬT là hỏng, không báo xanh', !/Nối được/.test(t));
  la('và mách đúng lệnh deploy', /functions deploy agent/.test(t));

  // --- khoá tuyệt đối không rời trình duyệt ---
  la('KHOÁ KHÔNG LỌT VÀO BẤT CỨ REQUEST NÀO',
     !daGui.some((r) => r.includes('KHOA-GIA-CHI-DE-KIEM')),
     daGui.filter((r) => r.includes('KHOA-GIA-CHI-DE-KIEM')).slice(0, 1).join(''));

  await p.screenshot({ path: `${S}/shots/noi-ai.png`, fullPage: true, scale: 'css' });

  // --- nền tối, màn hẹp ---
  const p2 = await (await b.newContext({ viewport: { width: 390, height: 844 },
                                         colorScheme: 'dark' })).newPage();
  await p2.goto('http://localhost:5178/', { waitUntil: 'domcontentloaded' });
  await p2.fill('input[type=email]', 'qt@ask.vn'); await p2.fill('input[type=password]', '123456');
  await p2.click('button:has-text("Vào làm việc")'); await p2.waitForTimeout(2800);
  await p2.evaluate(() => document.documentElement.classList.add('dark'));
  await p2.evaluate(() => { window.location.hash = '#/may-agent'; }); await p2.waitForTimeout(1800);
  const tran = await p2.evaluate(() => Math.max(0,
    document.documentElement.scrollWidth - document.documentElement.clientWidth));
  la(`nền tối 390px: tràn ngang ${tran}px`, tran === 0);
  await p2.screenshot({ path: `${S}/shots/noi-ai-toi.png`, fullPage: true, scale: 'css' });

  await b.close();
  console.log(hong ? `\nHỎNG ${hong} phép` : '\nĐẬU hết');
  process.exit(hong ? 1 : 0);
})();
