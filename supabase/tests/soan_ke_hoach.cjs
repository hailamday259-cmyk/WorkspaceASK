// Ý định thứ 5 chạy thật trên trình duyệt: câu soạn kế hoạch không còn báo
// "nằm ngoài thao tác hỗ trợ", việc hiện theo giai đoạn, và việc trùng với
// Bảng việc được CẢNH BÁO chứ không bị bỏ lặng.
//
// ĐỪNG CHẠY VỚI SUPABASE THẬT.
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const P = 'psql -h /tmp -p 54399 -U postgres -d asktest -tAc';
const sql = (s) => execSync(`${P} "${s}"`).toString().trim().split('\n')[0].trim();

let dau = 0, hong = 0;
const chot = (ok, ten, them = '') => {
  if (ok) { dau++; console.log(`✓ ${ten}${them ? ' — ' + them : ''}`); }
  else { hong++; console.log(`✗ HỎNG ${ten}${them ? ' — ' + them : ''}`); }
};

async function vao(p) {
  await p.goto('http://localhost:5178/', { waitUntil: 'domcontentloaded' });
  await p.fill('input[type=email]', 'ql@ask.vn');
  await p.fill('input[type=password]', '123456');
  await p.click('button:has-text("Vào làm việc")');
  await p.waitForTimeout(2800);
}

// Hai phần chạy với hai chế độ máy agent giả khác nhau, nên người gọi đổi
// AGENT_MODE rồi chạy lại tệp này với PHAN=2. Không tự pkill từ trong đây:
// `pkill -f gateway.cjs` khớp luôn cái shell mà execSync vừa mở để chạy
// chính câu lệnh ấy, nên nó tự giết mình.
const PHAN = process.env.PHAN || '1';

(async () => {
  const duAn = sql("select id from du_an where ma='DAMAU'");
  sql("delete from viec where ten like 'TKNC %'");
  // Việc NÀY trùng tên với việc đầu trong kế hoạch giả → phải ra cảnh báo.
  sql(`insert into viec (ten,du_an_id,trang_thai,bat_dau,han,gio_uoc)
       values ('TKNC Audit ky thuat','${duAn}','dang_lam','2027-01-05','2027-01-09',8)`);

  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1300, height: 1000 } })).newPage();

  await vao(p);

 if (PHAN === '1') {
  await p.fill('textarea',
    'Soan ke hoach SEO 3 thang cho Du an Thu Nghiem B theo tep dinh kem');
  await p.click('[data-o="gui-chat"]');
  await p.waitForTimeout(9000);
  const t = await p.locator('body').innerText();

  chot(!/nằm ngoài các loại ý định hỗ trợ/.test(t)
       && !/nằm ngoài các thao tác hỗ trợ/.test(t),
       'KHÔNG còn báo "nằm ngoài thao tác hỗ trợ"');
  chot(/Việc sẽ tạo \(3\)/.test(t), 'dựng đủ 3 việc của kế hoạch');
  // innerText trả về chữ ĐÃ qua CSS text-transform, nên nhãn đọc ra là
  // "GIAI DOAN 1". So không phân biệt hoa thường: viết hoa là cách trình
  // bày, không phải nội dung.
  chot(/giai doan 1/i.test(t) && /giai doan 2/i.test(t), 'hiện nhãn cả hai giai đoạn');
  chot((t.match(/giai doan 1/gi) || []).length === 1,
       'nhãn giai đoạn KHÔNG lặp lại ở mọi dòng', 'gộp đúng một lần');
  chot(/đã có việc «TKNC Audit ky thuat»/.test(t),
       'CẢNH BÁO việc trùng với Bảng việc');
  chot(/hạn 09\/01|hạn 9\/1/.test(t), 'kèm hạn của việc đang có, để so được');
  chot(/1 việc trong kế hoạch\s*trùng tên/.test(t.replace(/\s+/g, ' ')
         .replace('1 việc trong kế hoạch trùng tên', '1 việc trong kế hoạch\ntrùng tên'))
       || /trùng tên với việc đang mở/.test(t),
       'có dòng tổng kết số việc trùng');
  chot(/KHÔNG tự bỏ/.test(t), 'nói rõ app không tự bỏ việc trùng');
  // Hai việc kia không trùng thì KHÔNG được gắn cờ oan.
  chot((t.match(/đã có việc/g) || []).length === 1,
       'chỉ gắn cờ đúng 1 việc, không cảnh báo oan hai việc kia');

  // Chưa bấm duyệt thì CSDL không được đổi. Đây là luật xuyên suốt cả app:
  // agent không bao giờ ghi thẳng.
  const dem = sql("select count(*) from viec where ten like 'TKNC %'");
  chot(dem === '1', 'CHƯA ghi gì vào CSDL khi chưa duyệt', `${dem} việc`);

 } else {
  // --- phần 2: kế hoạch không có dự án thì phải hỏi lại ---
  await p.fill('textarea', 'Soan ke hoach cho quy 1');
  await p.click('[data-o="gui-chat"]');
  await p.waitForTimeout(9000);
  const t2 = await p.locator('body').innerText();
  chot(/chưa rõ thuộc dự án nào/.test(t2),
       'kế hoạch KHÔNG có dự án thì HỎI LẠI, không tạo lửng lơ');
  chot(!/Việc sẽ tạo/.test(t2), 'và không dựng việc nào cả');
 }

  await b.close();
  sql("delete from viec where ten like 'TKNC %'");
  console.log(hong ? `\n${hong} HỎNG / ${dau} đậu` : `\nTất cả đậu (${dau})`);
  process.exit(hong ? 1 : 0);
})();
