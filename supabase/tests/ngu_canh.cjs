// Khối ngữ cảnh mang dữ liệu THẬT tới model.
//
// ĐỪNG CHẠY VỚI SUPABASE THẬT.
//
// Phép quan trọng nhất: khối gửi lên phải chứa dự án và việc CÓ THẬT trong
// CSDL, và phải TÔN TRỌNG RLS — người phòng khác không thấy tệp phòng này,
// nên tên tệp ấy cũng không được lọt vào khối gửi cho model.
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const P = 'psql -h /tmp -p 54399 -U postgres -d asktest -tAc';
const sql = (s) => execSync(`${P} "${s}"`).toString().trim().split('\n')[0].trim();
const THAN = '/tmp/claude-0/s/042265866766/scratchpad/agent-than.txt';

let dau = 0, hong = 0;
const chot = (ok, ten, them = '') => {
  if (ok) { dau++; console.log(`✓ ${ten}${them ? ' — ' + them : ''}`); }
  else { hong++; console.log(`✗ HỎNG ${ten}${them ? ' — ' + them : ''}`); }
};

(async () => {
  const duAn = sql("select id from du_an where ma='DAMAU'");
  sql("delete from viec where ten like 'TKNC %'");
  sql(`insert into viec (ten,du_an_id,trang_thai,bat_dau,han,gio_uoc)
       values ('TKNC Audit ky thuat','${duAn}','dang_lam','2027-01-05','2027-01-09',8)`);
  sql("delete from tep where ten like 'TKNC %'");
  sql(`insert into tep (ten,duong_dan,phong_ban_ma,co_chu,doc_duoc,nguoi_tai_id)
       values ('TKNC tep rieng cua digital.csv','digital/tknc.csv','digital',9,true,
               (select id from nguoi where email='nv2@vi-du.vn'))`);

  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1300, height: 950 } })).newPage();
  await p.goto('http://localhost:5178/', { waitUntil: 'domcontentloaded' });
  await p.fill('input[type=email]', 'ql@ask.vn');     // quản lý, phòng SEO
  await p.fill('input[type=password]', '123456');
  await p.click('button:has-text("Vào làm việc")');
  await p.waitForTimeout(2800);

  try { fs.unlinkSync(THAN); } catch {}
  await p.fill('textarea', 'soan ke hoach 3 thang cho Du an Thu Nghiem B');
  // Trang chủ có hai nút khớp chữ "Gửi": một là câu gợi ý "…gửi khách…".
  // Lấy nút có nhãn ĐÚNG BẰNG "Gửi".
  await p.click('[data-o="gui-chat"]');
  await p.waitForTimeout(9000);

  let than = '';
  try { than = fs.readFileSync(THAN, 'utf8'); } catch {}
  chot(than.length > 0, 'app có gửi yêu cầu lên hàm agent');
  let j = {};
  try { j = JSON.parse(than); } catch {}
  const nc = String(j.ngu_canh || '');

  chot(nc.length > 0, 'CÓ KHỐI NGỮ CẢNH trong thân gửi lên', `${nc.length} ký tự`);
  chot(/DAMAU/.test(nc), 'khối mang mã dự án THẬT trong CSDL');
  chot(/Du an Thu Nghiem B/.test(nc), 'và tên dự án thật');
  chot(/TKNC Audit ky thuat/.test(nc),
       'KHỚP ĐÚNG DỰ ÁN trong câu rồi kèm việc đang mở của nó');
  chot(/2027-01-05/.test(nc), 'kèm cả ngày của việc, để model biết chỗ trống');
  chot(/KHÔNG phải câu hỏi/.test(nc), 'nói rõ khối này để đối chiếu');
  chot(/không bịa thêm/.test(nc), 'và cấm model bịa');

  // RLS: người phòng SEO không đọc được tệp phòng Digital, nên tên tệp ấy
  // KHÔNG được lọt vào khối gửi cho model của nhà cung cấp ngoài.
  chot(!/tep rieng cua digital/.test(nc),
       'TÔN TRỌNG RLS: tệp phòng khác không lọt vào khối gửi model');

  // Không gửi thứ không cần: khối đi ra máy chủ ngoài.
  chot(!/@/.test(nc), 'không có email ai trong khối');
  chot(nc.length < 12000, 'khối nằm trong trần, không phình ra vô hạn',
       `${nc.length} ký tự`);

  await b.close();
  sql("delete from viec where ten like 'TKNC %'");
  sql("delete from tep where ten like 'TKNC %'");
  console.log(hong ? `\n${hong} HỎNG / ${dau} đậu` : `\nTất cả đậu (${dau})`);
  process.exit(hong ? 1 : 0);
})();
