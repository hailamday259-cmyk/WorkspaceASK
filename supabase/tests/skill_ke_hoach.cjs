// Skill "Lập kế hoạch SEO/GEO từ tệp timeline" được TỰ ÁP khi người dùng
// nhờ soạn kế hoạch — đúng câu từng báo "không skill nào khớp".
//
// ĐỪNG CHẠY VỚI SUPABASE THẬT.
const { chromium } = require('playwright');

const fs = require('fs');
const { execSync } = require('child_process');
const sql = (q) => execSync(
  `psql -h /tmp -p 54399 -U postgres -d asktest -tAc "${q}"`)
  .toString().trim().split('\n')[0].trim();
const THAN = '/tmp/claude-0/s/042265866766/scratchpad/agent-than.txt';

let dau = 0, hong = 0;
const chot = (ok, ten, them = '') => {
  if (ok) { dau++; console.log(`✓ ${ten}${them ? ' — ' + them : ''}`); }
  else { hong++; console.log(`✗ HỎNG ${ten}${them ? ' — ' + them : ''}`); }
};

(async () => {
  sql("delete from viec where ten like 'TKNC %'");
  // Duyệt kế hoạch là GHI vào bảng viec, mà chính sách viec_ghi_quan_ly đòi
  // quan_ly_du_an(du_an_id) — tức là phải có cờ la_quan_ly trên hàng thành
  // viên. Thiếu cờ thì app từ chối đúng và báo rõ; đây là thiếu ở dữ liệu
  // mẫu, không phải lỗi mã.
  sql("update thanh_vien_du_an t set la_quan_ly=true from nguoi n, du_an d "
    + "where n.id=t.nguoi_id and d.id=t.du_an_id "
    + "and n.email='ql2@vi-du.vn' and d.ma='DAMAU'");
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1300, height: 1000 } })).newPage();
  await p.goto('http://localhost:5178/', { waitUntil: 'domcontentloaded' });
  await p.fill('input[type=email]', 'ql@ask.vn');
  await p.fill('input[type=password]', '123456');
  await p.click('button:has-text("Vào làm việc")');
  await p.waitForTimeout(2800);

  try { fs.unlinkSync(THAN); } catch {}
  await p.fill('textarea',
    'Soan ke hoach SEO 3 thang cho Du an Thu Nghiem B theo tep dinh kem');
  await p.click('[data-o="gui-chat"]');
  await p.waitForTimeout(9000);
  const t = await p.locator('body').innerText();

  chot(!/không skill nào khớp/.test(t),
       'HẾT báo "không skill nào khớp" — đúng lỗi trong ảnh người dùng gửi');
  chot(/Lập kế hoạch SEO\/GEO từ tệp timeline/.test(t),
       'tự áp đúng skill kế hoạch');
  chot(/Lập lịch việc từ kế hoạch/.test(t),
       'áp kèm skill lập lịch — hai skill bù nhau');
  // Áp lặng lẽ thì kết quả sai mà người dùng không biết đường nào mà lần.
  chot(/Tự dùng skill/.test(t), 'NÓI RÕ là tự áp, không áp lặng lẽ');
  chot(/bấm \+ Skill để chọn tay/.test(t), 'và chỉ cách chọn tay nếu muốn khác');

  // Văn skill phải thật sự đi lên model, không chỉ hiện tên trên màn.
  let than = '';
  try { than = fs.readFileSync(THAN, 'utf8'); } catch {}
  const j = JSON.parse(than || '{}');
  const cau = String(j.cau || '');
  chot(/soan_ke_hoach/.test(cau), 'VĂN SKILL đi lên model, không chỉ hiện tên');
  chot(/Không tự thêm\*\* việc GEO|Không tự thêm việc GEO/.test(cau),
       'kèm cả luật cấm tự thêm hạng mục GEO');
  // Chỗ thật sự quan trọng: VIỆC tạo ra có mang mã skill không. Việc không
  // có chuan_ma thì nút "giao cho AI" bị khoá, nên cả lô nằm đó không giao
  // được — đúng thứ luật tự-áp-skill sinh ra để tránh.
  //
  // (Thân gửi lên hàm agent KHÔNG kèm chuan_ma: hàm ấy chỉ ghi lại rồi trả
  //  về, còn mã skill được gắn ở phía trình duyệt lúc dựng việc.)
  await p.click('button:has-text("Xác nhận và gửi duyệt")');
  await p.waitForTimeout(5000);
  const ma = sql("select distinct chuan_ma from viec where ten like 'TKNC %'");
  chot(ma === 'lap_ke_hoach_seo_geo',
       'VIỆC tạo ra mang mã skill, nên giao được cho AI', ma || '(trống)');
  const dem = sql("select count(*) from viec where ten like 'TKNC %'");
  chot(dem === '3', 'ghi đúng 3 việc sau khi DUYỆT', `${dem} việc`);

  await b.close();
  sql("delete from viec where ten like 'TKNC %'");
  console.log(hong ? `\n${hong} HỎNG / ${dau} đậu` : `\nTất cả đậu (${dau})`);
  process.exit(hong ? 1 : 0);
})();
