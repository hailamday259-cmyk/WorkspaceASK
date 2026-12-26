// Kiểm việc LƯU đoạn chat vào phien_chat / tin_nhan, và màn nhật ký đọc lại.
//
// Hai bảng này có từ migration đầu tiên nhưng chưa từng có chỗ nào ghi vào:
// mọi đoạn chat chỉ sống trong bộ nhớ trình duyệt, F5 là mất, "Gần đây"
// luôn trống, và nhật ký chỉ hiện được "Sửa việc" từ trigger bảng viec.
//
// Phép kiểm nặng nhất ở đây là phép ĐI VÒNG: chat ở Trang chủ, RỜI ĐI, rồi
// mở màn nhật ký và soi lại đúng câu đã hỏi cùng tên tệp đã gửi. Chỉ kiểm
// "có gọi insert" thì một bản ghi hỏng vẫn đậu.
//
// KHÔNG chạy với project Supabase thật.
const { chromium } = require('playwright');
const S = '/tmp/claude-0/s/042265866766/scratchpad';
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1400, height: 1000 } });
  let hong = 0;
  const la = (t, ok, them = '') => {
    console.log(`${ok ? '✓' : '✗ HỎNG'} ${t}${them ? ' — ' + them : ''}`); if (!ok) hong++;
  };
  p.on('pageerror', (e) => la('không lỗi JS', false, e.message));

  await p.route('**/functions/v1/agent', async (r) => {
    await r.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ tom_tat: 'Da hieu, tao 1 viec',
        nguon: 'llm', ben: 'gemini', mo_hinh: 'gemini-thu-nghiem', y_dinh: [] }) });
  });

  await p.goto('http://localhost:5178/', { waitUntil: 'domcontentloaded' });
  await p.fill('input[type=email]', 'qt@ask.vn');
  await p.fill('input[type=password]', '123456');
  await p.click('button:has-text("Vào làm việc")');
  await p.waitForTimeout(2800);

  const CAU = 'Soan lich cho du an Thu Nghiem theo tep dinh kem';
  await p.locator('input[type=file]').setInputFiles(`${S}/tep-thu/tu-khoa.csv`);
  await p.waitForTimeout(700);
  const o = p.locator('textarea').first();
  await o.click();
  await p.keyboard.type(CAU, { delay: 6 });
  await p.keyboard.press('Enter');
  await p.waitForTimeout(4000);

  // Giữ lại ĐÚNG câu agent hiện trên màn chat, để sau so với nhật ký.
  // Không so với tom_tat của mock: app có quyền thay tóm tắt (ví dụ khi
  // model không trả ý định nào mà câu lại có tệp kèm), và nhật ký phải
  // chép lại thứ NGƯỜI DÙNG ĐÃ THẤY, không phải thứ máy chủ đã gửi.
  const chuChat = await p.locator('body').innerText();
  const dapAn = (chuChat.match(/Chưa đọc được[^\n]*|Da hieu[^\n]*/) || [''])[0];

  // ---------- 1. RỜI ĐI rồi quay lại: dữ liệu phải nằm trong CSDL ----------
  await p.goto('http://localhost:5178/#/chat', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  let t = await p.locator('body').innerText();
  la('màn nhật ký có tab Đoạn chat', /Đoạn chat/.test(t));
  la('hiện đoạn chat vừa tạo', t.includes(CAU.slice(0, 30)), t.slice(0, 160));
  la('nói rõ có tệp kèm', /1 tệp/.test(t));

  // ---------- 2. mở ra xem từng lượt ----------
  // Neo vào "N lượt" — chỉ nút của khối đoạn chat mới có chuỗi đó. Dò theo
  // tiêu đề thì trúng cả mục "Gần đây" ở thanh bên, và mỗi lần chạy lại bộ
  // kiểm là thêm một phiên trùng tên nữa.
  await p.locator('button').filter({ hasText: /\d+ lượt/ }).first().click();
  await p.waitForTimeout(900);
  t = await p.locator('body').innerText();
  // innerText trả về chữ ĐÃ BIẾN HOA theo CSS (class uppercase), nên dò
  // không phân biệt hoa thường.
  la('thấy lượt của người hỏi', /người hỏi/i.test(t));
  la('và nguyên văn câu đã hỏi', t.includes(CAU));
  la('thấy lượt của agent', /\bagent\b/i.test(t));
  la('và ĐÚNG câu agent đã trả lời trên màn chat',
     !!dapAn && t.includes(dapAn), dapAn || 'không bắt được câu trả lời');
  la('GHI ĐÚNG TÊN TỆP đã gửi', /tu-khoa\.csv/.test(t));
  la('ghi cả độ dài tệp', /ký tự/.test(t));
  la('GHI ĐÚNG MODEL đã trả lời', /gemini-thu-nghiem/.test(t));
  la('ghi lại các bước đã chạy', /Hỏi model/.test(t));

  // ---------- 3. tab kia vẫn còn, không bị thay mất ----------
  await p.locator('button:has-text("Thay đổi dữ liệu")').click();
  await p.waitForTimeout(800);
  t = await p.locator('body').innerText();
  la('tab Thay đổi dữ liệu vẫn xem được', !/người hỏi/i.test(t));

  console.log(hong ? `\n${hong} HỎNG` : '\nTất cả đậu');
  await b.close();
  process.exit(hong ? 1 : 0);
})();
