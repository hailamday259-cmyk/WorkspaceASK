// Kiểm bảng hạn mức AI: số THẬT đọc từ header của lần gọi model gần nhất.
//
// Phép quan trọng nhất là phép "số cũ": hạn mức hồi theo cửa sổ ngắn, nên số
// đọc mười phút trước không nói được gì về bây giờ. Vẽ nó như số hiện tại là
// dựng lại đúng cái đồng hồ bịa của bản mẫu, chỉ khác là bịa bằng dữ liệu
// thật đã hết hạn.
//
// Chạy lại được: tự dọn bảng han_muc_ai trước. Chạy cổng giả với
//   AGENT_MODE=ok AGENT_BEN=openai
// KHÔNG chạy với project Supabase thật.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1400, height: 1100 } });
  const p = await ctx.newPage();
  let hong = 0;
  const la = (t, ok, x='') => { console.log(`${ok?'✓':'✗ HỎNG'} ${t}${x?' — '+x:''}`); if(!ok) hong++; };
  // Dọn trước, không thì lần chạy thứ hai đã có sẵn dòng cũ và phép "chưa gọi
  // lần nào" không bao giờ đúng.
  require('child_process').execSync(
    `psql -h /tmp -p 54399 -U postgres -d asktest -q -c "truncate han_muc_ai;"`, { stdio:'ignore' });

  await p.goto('http://localhost:5178/', { waitUntil: 'domcontentloaded' });
  await p.fill('input[type=email]','qt@ask.vn'); await p.fill('input[type=password]','123456');
  await p.click('button:has-text("Vào làm việc")'); await p.waitForTimeout(2500);

  // 1. Chưa gọi model lần nào thì NÓI THẾ, đừng hiện bảng rỗng hay 0%.
  await p.click('button:text-is("Hạn mức AI")'); await p.waitForTimeout(1200);
  const the = () => p.locator('[aria-label="Bảng hạn mức AI"]').innerText();
  let t = await the();
  la('chưa gọi lần nào thì nói rõ', /Chưa gọi model lần nào/.test(t), t.slice(0,120));
  la('và KHÔNG vẽ 0%', !/\b0%/.test(t), t.slice(0,120));
  la('KHÔNG còn đồng hồ bịa "5 giờ"',
     !/5 giờ \d+%/.test(await p.locator('main').innerText()));

  // 2. Chat một câu -> hàm agent trả header -> app ghi lại.
  await p.evaluate(() => { window.location.hash = '#/chat'; });
  await p.waitForTimeout(1500);
  await p.fill('textarea', 'tạo 2 việc viết bài cho Askgroup hạn thứ sáu');
  await p.click('button:has-text("Gửi")'); await p.waitForTimeout(4000);

  await p.evaluate(() => { window.location.hash = '#/'; });
  await p.waitForTimeout(1800);
  await p.click('button:text-is("Hạn mức AI")'); await p.waitForTimeout(1500);
  t = await the();
  la('đã có số thì hiện phần trăm lượt gọi', /Lượt gọi đã dùng/.test(t), t.slice(0,200));
  la('tính đúng 10% lượt (còn 450/500)', /\b10%/.test(t), t.slice(0,300));
  la('tính đúng 25% token (còn 150.000/200.000)', /\b25%/.test(t));
  la('hiện con số thật, không chỉ phần trăm', /450/.test(t) && /150\.000/.test(t));
  if (process.env.HAN_MUC === 'cu') {
    // Không chờ thật 60 giây: chèn thẳng một dòng ghi lúc 10 phút trước, rồi
    // mở lại màn. Vẫn đi qua đúng mã thật (cuRoi đọc cột luc), chỉ khỏi ngồi
    // đợi. cuRoi lấy sàn 60 giây nên cửa sổ 1 giây của cổng giả chưa đủ cũ.
    require('child_process').execSync(
      `psql -h /tmp -p 54399 -U postgres -d asktest -q -c "truncate han_muc_ai;" -c "`
      + `insert into han_muc_ai (luc, nha, mo_hinh, con_luot, tong_luot, hoi_luot_giay,`
      + ` con_token, tong_token, hoi_token_giay) values (now() - interval '10 minutes',`
      + ` 'openai', 'gpt-4o-mini', 450, 500, 1, 150000, 200000, 1);"`, { stdio:'ignore' });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(2500);
    await p.click('button:text-is("Hạn mức AI")');
    await p.waitForTimeout(1500);
    t = await the();
    // PHÉP QUAN TRỌNG NHẤT. Cổng giả khai cửa sổ hồi 1 giây, nên sau vài giây
    // số đọc được đã vô nghĩa — hạn mức thật đã hồi. Màn hình phải NÓI THẲNG
    // là số cũ. Không nói thì đây lại đúng là cái đồng hồ bịa của bản mẫu,
    // chỉ khác là lần này bịa bằng dữ liệu thật đã hết hạn.
    la('số quá cửa sổ hồi thì NÓI LÀ CŨ', /đã quá cửa sổ hồi/.test(t), t.slice(-200));
    la('và mách cách đọc lại', /Chat một câu để đọc lại/.test(t));
    la('KHÔNG nói "Đọc lúc" như thể còn mới', !/Đọc lúc \d{2}:\d{2} từ/.test(t));
  } else {
    la('nói rõ đọc lúc nào', /Đọc lúc \d{2}:\d{2}/.test(t), t.slice(0,300));
    la('khai đúng nhà cung cấp', /openai/i.test(t));
    la('số còn mới thì KHÔNG báo cũ', !/đã quá cửa sổ hồi/.test(t));
  }

  await p.screenshot({ path: '/tmp/claude-0/s/042265866766/scratchpad/shots/hanmuc.png', fullPage: true, scale: 'css' });

  // 3. Nền tối, màn hẹp.
  await p.emulateMedia({ colorScheme: 'dark' });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(600);
  const tran = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  la('nền tối 390px: tràn ngang 0px', tran === 0, `${tran}px`);

  await b.close();
  console.log(hong ? `\nHỎNG ${hong}` : '\nĐẬU hết');
  process.exit(hong?1:0);
})();
