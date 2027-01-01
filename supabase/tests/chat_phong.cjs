// Chat riêng từng phòng, dùng chung trong phòng.
//
// ĐỪNG CHẠY VỚI SUPABASE THẬT.
//
// Hai phép quan trọng nhất:
//   1. Đồng nghiệp CÙNG PHÒNG đọc được hội thoại của nhau (đó là điểm của
//      "chat chung"), còn người phòng khác thì không.
//   2. Kho skill trong chat chỉ còn chuẩn của AGENT đang mở — không phải cho
//      gọn, mà để model không vớ nhầm chuẩn của phòng làm việc khác.
//
// Lưu ý mô hình: chip trên màn này là AGENT (phòng làm việc), không phải
// phòng ban. Mỗi chip một mạch hội thoại; phòng ban quyết định ai đọc được.
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const P = 'psql -h /tmp -p 54399 -U postgres -d asktest -tAc';
const sql = (s) => execSync(`${P} "${s}"`).toString().trim().split('\n')[0].trim();

let dau = 0, hong = 0;
const chot = (ok, ten, them = '') => {
  if (ok) { dau++; console.log(`✓ ${ten}${them ? ' — ' + them : ''}`); }
  else { hong++; console.log(`✗ HỎNG ${ten}${them ? ' — ' + them : ''}`); }
};

// Chip chọn sẵn chưa chắc là agent ta muốn: bấm đúng "Technical SEO".
const PHONG_LAM_VIEC = 'technical-seo';
async function chonPhong(p) {
  const chip = p.locator('button', { hasText: /^Technical SEO/ }).first();
  if (await chip.count()) { await chip.click(); await p.waitForTimeout(2800); }
  return await chip.count();
}

async function vao(p, email) {
  await p.goto('http://localhost:5178/', { waitUntil: 'domcontentloaded' });
  await p.fill('input[type=email]', email);
  await p.fill('input[type=password]', '123456');
  await p.click('button:has-text("Vào làm việc")');
  await p.waitForTimeout(2500);
  await p.goto('http://localhost:5178/#/phong-lam-viec', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3000);
}

(async () => {
  // Đưa một agent sang phòng Digital, để bộ lọc có gì mà lọc. Trước đó cả 14
  // chuẩn đều thuộc SEO nên phép kiểm sẽ "đậu" mà chẳng chứng minh được gì.
  const soSeo = Number(sql(`select count(*) from chuan_skill
                            where agent_ma='${PHONG_LAM_VIEC}' and dang_dung`));
  const soTong = Number(sql("select count(*) from chuan_skill where dang_dung"));
  chot(soSeo > 0 && soSeo < soTong,
       'cảnh thử: agent này có ít chuẩn hơn tổng kho', `${soSeo} / ${soTong}`);

  // Hai người của phòng SEO phải là thành viên dự án, nếu không RLS của du_an
  // giấu hết dự án và tab phòng chỉ hiện "Chưa có dự án nào".
  sql(`insert into thanh_vien_du_an (du_an_id, nguoi_id, la_quan_ly)
       select (select id from du_an order by ten limit 1), n.id, false
         from nguoi n where n.email in ('ql2@vi-du.vn','nv@vi-du.vn','nv2@vi-du.vn')
       on conflict do nothing`);

  // Phòng trên màn này dựng từ agent đã chọn cho dự án: không có agent thì
  // không có phòng nào, và cũng không có ô chat phòng.
  sql(`insert into agent_du_an (du_an_id, agent_ma)
       select (select id from du_an order by ten limit 1), a.ma from agent a
        where a.phong_ban_ma in ('seo','digital') on conflict do nothing`);

  sql("delete from tin_nhan where phien_id in (select id from phien_chat where tieu_de like 'TK %')");
  sql("delete from phien_chat where tieu_de like 'TK %'");

  const b = await chromium.launch({ args: ['--no-sandbox'] });

  // ---------- người phòng SEO: ô chat nằm ngay trong tab phòng ----------
  let c = await b.newContext({ viewport: { width: 1320, height: 1150 } });
  let p = await c.newPage();
  await vao(p, 'ql@ask.vn');           // ql@ask.vn → ql2@vi-du.vn, phòng SEO
  chot(await chonPhong(p) > 0, 'mở được phòng làm việc Technical SEO');
  let chu = await p.locator('body').innerText();
  chot(!/chưa có chỗ gắn hội thoại/.test(chu), 'lời xin lỗi cũ đã biến mất');
  chot(!/Mở màn Chat/.test(chu), 'nút trỏ sang Nhật ký đã bỏ');
  chot(/dùng chung cả phòng/.test(chu), 'nói rõ hội thoại này cả phòng đọc được');
  chot(await p.locator('textarea').count() > 0, 'có ô nhập chat thật trong tab phòng');

  // Kho skill trong ô chat này phải thu lại còn chuẩn của agent đang mở.
  await p.locator('button:has-text("+ Skill")').first().click();
  await p.waitForTimeout(900);
  const soHien = await p.locator('label:has(input[type=checkbox])').count();
  chot(soHien === soSeo,
       'ô chọn skill CHỈ hiện chuẩn của agent đang mở, không phải cả kho',
       `hiện ${soHien}, agent có ${soSeo}, cả kho ${soTong}`);
  await p.screenshot({ path: '/tmp/claude-0/s/042265866766/scratchpad/chatphong.png', fullPage: true });

  // Giả lập một lượt đã lưu của đồng nghiệp, rồi tải lại xem có đọc được.
  const pid = sql(`insert into phien_chat (nguoi_id,tieu_de,phong_ban_ma,du_an_id,agent_ma)
    values ((select id from nguoi where email='nv@vi-du.vn'),'TK phien SEO','seo',
            (select id from du_an order by ten limit 1),'${PHONG_LAM_VIEC}')
    returning id`);
  sql(`insert into tin_nhan (phien_id,vai,noi_dung) values
       ('${pid}','user','{\\"chu\\":\\"Dong nghiep hoi cau nay\\"}'),
       ('${pid}','assistant','{\\"chu\\":\\"AI da tra loi cau do\\"}')`);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3000);
  await chonPhong(p);
  await p.waitForTimeout(1800);
  chu = await p.locator('body').innerText();
  chot(/Dong nghiep hoi cau nay/.test(chu),
       'ĐỒNG NGHIỆP CÙNG PHÒNG ĐỌC ĐƯỢC câu hỏi của người khác');
  chot(/AI da tra loi cau do/.test(chu), 'và đọc được cả câu AI trả lời');
  await c.close();

  // ---------- người phòng Digital: KHÔNG đọc được ----------
  c = await b.newContext({ viewport: { width: 1320, height: 1000 } });
  p = await c.newPage();
  await vao(p, 'nv@ask.vn');           // nv@ask.vn → nv2@vi-du.vn, phòng Digital
  chu = await p.locator('body').innerText();
  chot(!/Dong nghiep hoi cau nay/.test(chu),
       'NGƯỜI PHÒNG KHÁC KHÔNG ĐỌC ĐƯỢC hội thoại phòng SEO');
  // Và CSDL chặn, không phải giao diện lọc.
  const thang = await p.evaluate(async () => {
    const { data } = await window.__sb.from('phien_chat')
      .select('tieu_de').like('tieu_de', 'TK %');
    return (data || []).map((x) => x.tieu_de).join(',') || '(rỗng)';
  });
  chot(thang === '(rỗng)', 'gọi thẳng CSDL cũng không trả phiên phòng khác', thang);
  await c.close();

  await b.close();
  sql("delete from tin_nhan where phien_id in (select id from phien_chat where tieu_de like 'TK %')");
  sql("delete from phien_chat where tieu_de like 'TK %'");
  console.log(`  (chuẩn hiện trong ô chọn skill: ${soHien})`);
  console.log(hong ? `\n${hong} HỎNG / ${dau} đậu` : `\nTất cả đậu (${dau})`);
  process.exit(hong ? 1 : 0);
})();
