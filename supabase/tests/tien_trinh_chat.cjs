// Kiểm khối tiến trình sống trong chat.
//
// Trước đây cả lượt chat chỉ hiện đúng một dòng "Đang đọc câu và chạy thử
// lịch…". Một lượt thật đi qua bảy tám bước, và khi nó đứng lâu thì không ai
// biết nó đứng ở đâu.
//
// Phép kiểm nặng nhất ở đây KHÔNG phải là "có hiện chữ gì đó". Dễ nhất là
// vẽ một hoạt ảnh cho đỡ sốt ruột, và nó trông y hệt. Nên bộ này chốt rằng
// từng bước mang GHI CHÚ ĐÚNG với việc thật đã xảy ra — tên model đã trả
// lời, số ý định đếm được, số việc xếp được — và rằng khối tiến trình Ở LẠI
// sau khi xong chứ không biến mất.
//
// KHÔNG chạy với project Supabase thật.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1400, height: 1100 } });
  let hong = 0;
  const la = (t, ok, them = '') => {
    console.log(`${ok ? '✓' : '✗ HỎNG'} ${t}${them ? ' — ' + them : ''}`); if (!ok) hong++;
  };
  p.on('pageerror', (e) => la('không lỗi JS', false, e.message));

  // Hàm agent giả: trả về hai ý định, và CHẬM 1,2 giây để bắt được lúc
  // khối tiến trình đang chạy chứ không chỉ lúc đã xong.
  await p.route('**/functions/v1/agent', async (r) => {
    await new Promise((x) => setTimeout(x, 1200));
    await r.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({
        tom_tat: 'Tạo 2 việc cho dự án Thu Nghiem',
        nguon: 'llm', ben: 'gemini', mo_hinh: 'gemini-2.5-flash-thu',
        y_dinh: [
          { loai: 'tao_viec', ten: 'Audit technical', so_luong: 1, du_an: 'Thu Nghiem',
            nguoi: null, han: '2027-02-01', som_nhat: null, gio_uoc: 3, uu_tien: 3,
            tu_ngay: null, den_ngay: null, ly_do: null, ten_mien: null },
          { loai: 'tao_viec', ten: 'Viet bai chuan SEO', so_luong: 1, du_an: 'Thu Nghiem',
            nguoi: null, han: '2027-02-02', som_nhat: null, gio_uoc: 2, uu_tien: 3,
            tu_ngay: null, den_ngay: null, ly_do: null, ten_mien: null },
        ],
      }),
    });
  });

  // Ô chat nằm ở TRANG CHỦ, không phải tab Chat — tab Chat giờ là nhật ký
  // hoạt động.
  await p.goto('http://localhost:5178/', { waitUntil: 'domcontentloaded' });
  await p.fill('input[type=email]', 'qt@ask.vn');
  await p.fill('input[type=password]', '123456');
  await p.click('button:has-text("Vào làm việc")');
  await p.waitForTimeout(2800);

  const o = p.locator('textarea').first();
  await o.click();
  await p.keyboard.type('Soan lich audit technical cho du an Thu Nghiem truoc 1/2/2027', { delay: 8 });
  await p.keyboard.press('Enter');

  // ---------- 1. ĐANG chạy thì phải thấy bước, không phải một dòng chung ----------
  await p.waitForTimeout(600);
  let t = await p.locator('body').innerText();
  // KHÔNG phân biệt hoa thường: nhãn có class uppercase của Tailwind, và
  // innerText của trình duyệt trả về chữ ĐÃ BIẾN HOA theo CSS.
  la('hiện nhãn "Đang làm"', /đang làm/i.test(t), t.slice(0, 120));
  la('nêu đúng bước đang chờ model', /Hỏi model/.test(t));
  la('KHÔNG còn dòng chung chung cũ', !/Đang đọc câu và chạy thử lịch/.test(t));

  // ---------- 2. xong rồi thì tiến trình Ở LẠI ----------
  await p.waitForTimeout(3500);
  t = await p.locator('body').innerText();
  la('có câu trả lời', /Tạo 2 việc/.test(t));
  la('khối tiến trình KHÔNG biến mất', /Hỏi model/.test(t));
  la('hết "Đang làm" khi đã xong', !/đang làm/i.test(t));

  // ---------- 3. ghi chú phải ĐÚNG việc thật, không phải chữ trang trí ----------
  la('nêu đúng tên model đã trả lời', /gemini-2\.5-flash-thu/.test(t));
  la('đếm đúng số ý định model trả về', /2 ý định/.test(t));
  la('có bước chọn skill', /Chọn skill/.test(t));
  la('có bước khớp dự án và xếp lịch', /Khớp dự án|xếp lịch/i.test(t));
  la('nêu số việc xếp được', /2 việc/.test(t));

  // ---------- 4. lượt thứ hai không trộn tiến trình với lượt trước ----------
  await o.click();
  await p.keyboard.type('Them viec viet bai cho du an Thu Nghiem', { delay: 8 });
  await p.keyboard.press('Enter');
  await p.waitForTimeout(4200);
  const soKhoi = await p.locator('text=Hỏi model').count();
  la('mỗi lượt có khối tiến trình riêng', soKhoi >= 2, `đếm được ${soKhoi}`);

  console.log(hong ? `\n${hong} HỎNG` : '\nTất cả đậu');
  await b.close();
  process.exit(hong ? 1 : 0);
})();
