// Kiểm trang Người dùng & phân quyền, và phần thiết bị.
//
// Hai phép nặng nhất ở đây:
//
//  1. ĐỔI VAI TRÒ PHẢI LÀ QUYỀN THẬT. Không chỉ đọc chữ trên màn: hạ một tài
//     khoản xuống "Chỉ xem" rồi đăng nhập bằng chính tài khoản đó và đòi nó
//     mất quyền ghi. Chỉ xem ô select đổi giá trị thì một bản chỉ sửa giao
//     diện mà không đụng CSDL vẫn đậu.
//  2. THU HỒI MÁY ĐANG NGỒI phải tự đăng xuất. Thu hồi mà vẫn ngồi làm tiếp
//     được thì tính năng này vô nghĩa. App canh mỗi 60 giây, nên bộ kiểm
//     TUA ĐỒNG HỒ thay vì ngồi đợi.
//
// KHÔNG chạy với project Supabase thật.
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const P = `psql -h /tmp -p 54399 -U postgres -d asktest -tAc`;
const sql = (s) => execSync(`${P} "${s}"`).toString().trim();
// Cổng giả của bộ kiểm đăng nhập bằng nv@ask.vn, nhưng id của nó ứng với
// hàng nv2@vi-du.vn trong CSDL. Hai người trong bảng cùng tên "Nhân viên",
// nên mọi phép dò phải đi bằng EMAIL — lược đồ chỉ bắt email là duy nhất.
const EMAIL_NV = 'nv2@vi-du.vn';

(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  let hong = 0;
  const la = (t, ok, them = '') => {
    console.log(`${ok ? '✓' : '✗ HỎNG'} ${t}${them ? ' — ' + them : ''}`); if (!ok) hong++;
  };
  const vao = async (email) => {
    const p = await b.newPage({ viewport: { width: 1500, height: 1000 } });
    p.on('pageerror', (e) => la('không lỗi JS', false, e.message));
    await p.goto('http://localhost:5178/', { waitUntil: 'domcontentloaded' });
    await p.fill('input[type=email]', email);
    await p.fill('input[type=password]', '123456');
    await p.click('button:has-text("Vào làm việc")');
    await p.waitForTimeout(3000);
    return p;
  };

  sql('delete from thiet_bi');
  sql(`update nguoi set vai_tro='nhan_vien' where email='${EMAIL_NV}'`);

  // ---------- 1. mở app là tự khai máy ----------
  let p = await vao('nv@ask.vn');
  await p.waitForTimeout(2500);
  la('mở app là tự khai thiết bị', Number(sql('select count(*) from thiet_bi')) === 1,
     `${sql('select count(*) from thiet_bi')} dòng`);
  la('ghi đúng trình duyệt', sql("select trinh_duyet from thiet_bi limit 1") === 'Chrome',
     sql("select trinh_duyet from thiet_bi limit 1"));
  la('ghi cả hệ điều hành và màn hình',
     !!sql("select he_dieu_hanh||' '||man_hinh from thiet_bi limit 1"),
     sql("select he_dieu_hanh||' '||man_hinh from thiet_bi limit 1"));

  // ---------- 2. nhân viên chỉ thấy máy của mình, không sửa được vai trò ----
  await p.goto('http://localhost:5178/#/nguoi-dung', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2200);
  la('nhân viên KHÔNG có ô đổi vai trò',
     (await p.locator('select[aria-label^="Vai trò"]').count()) === 0);
  la('nhân viên KHÔNG có ô đổi quỹ giờ',
     (await p.locator('input[aria-label^="Quỹ giờ"]').count()) === 0);
  la('nhưng vẫn thấy máy của mình',
     (await p.locator('button[aria-label^="Thu hồi"]').count()) === 1);
  await p.close();

  // ---------- 3. quản trị đổi vai trò, và đó là QUYỀN THẬT ----------
  p = await vao('qt@ask.vn');
  await p.goto('http://localhost:5178/#/nguoi-dung', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  la('quản trị thấy ô đổi vai trò',
     (await p.locator('select[aria-label^="Vai trò"]').count()) > 0);
  la('quản trị KHÔNG tự đổi vai trò của chính mình',
     /không tự đổi vai trò của mình/.test(await p.locator('body').innerText()));

  await p.locator(`select[aria-label="Vai trò của ${EMAIL_NV}"]`).selectOption('chi_xem');
  await p.waitForTimeout(1800);
  la('vai trò đã ghi xuống CSDL',
     sql(`select vai_tro from nguoi where email='${EMAIL_NV}'`) === 'chi_xem',
     sql(`select vai_tro from nguoi where email='${EMAIL_NV}'`));
  await p.close();

  // quyền thật: tài khoản vừa bị hạ phải mất quyền ghi
  p = await vao('nv@ask.vn');
  await p.goto('http://localhost:5178/#/don-viec', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2200);
  la('HẠ VAI TRÒ LÀ MẤT QUYỀN THẬT: không xoá được việc nữa',
     /Chỉ quản trị và quản lý xoá được việc/.test(await p.locator('body').innerText()));
  await p.close();

  // ---------- 4. thu hồi máy đang ngồi thì bị đăng xuất ----------
  sql(`update nguoi set vai_tro='nhan_vien' where email='${EMAIL_NV}'`);
  p = await vao('nv@ask.vn');
  await p.waitForTimeout(2500);
  la('đang ở trong app', !/Vào làm việc/.test(await p.locator('body').innerText()));

  sql("update thiet_bi set thu_hoi_luc=now()");
  // App canh mỗi 60 giây, nên phép này ĐỢI THẬT hơn một phút.
  //
  // Đã thử tua đồng hồ bằng p.clock: không ăn, vì hẹn giờ được đặt lúc đăng
  // nhập, TRƯỚC khi đồng hồ giả được cài, nên nó vẫn chạy theo giờ thật. Cài
  // đồng hồ giả từ đầu thì lại bóp méo cả lúc app khởi động. Đợi thật tốn 70
  // giây nhưng đo đúng thứ người dùng gặp, nên chọn đợi.
  console.log('   (đợi 70 giây cho vòng canh thu hồi…)');
  await p.waitForTimeout(70_000);
  const t = await p.locator('body').innerText();
  la('THU HỒI MÁY ĐANG NGỒI thì bị đá ra đăng nhập lại', /Vào làm việc/.test(t));
  la('và nói rõ vì sao', /thu hồi/i.test(t), t.match(/[^\n]*thu hồi[^\n]*/i)?.[0]);

  console.log(hong ? `\n${hong} HỎNG` : '\nTất cả đậu');
  await b.close();
  process.exit(hong ? 1 : 0);
})();
