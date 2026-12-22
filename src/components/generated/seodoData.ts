// Dữ liệu mẫu cho SEODO Workflow — phản ánh cấu trúc thật của hệ thống.

export type NavItem = {
  id: string;
  label: string;
  badge?: string;
  children?: NavItem[];
};

export type NavGroup = { title?: string; items: NavItem[] };

export const NAV: NavGroup[] = [
  {
    items: [
      { id: "trang-chu", label: "Trang chủ" },
      { id: "chat", label: "Chat" },
      { id: "viec-cua-toi", label: "Việc của tôi", badge: "16" },
      {
        id: "du-an",
        label: "Phòng dự án",
        children: [
          { id: "du-an", label: "Danh sách dự án" },
          { id: "ke-hoach", label: "Kế hoạch & Gantt" },
          { id: "phong-lam-viec", label: "Phòng làm việc" },
          { id: "ho-so-du-an", label: "Thông tin hồ sơ dự án" },
          { id: "quan-ly-du-an", label: "Quản lý dự án" },
          { id: "bao-cao", label: "Báo cáo toàn công ty" },
        ],
      },
    ],
  },
  {
    title: "Công ty",
    items: [
      { id: "la-ban", label: "La bàn công ty" },
      { id: "lo-trinh-setup", label: "Lộ trình setup", badge: "4" },
    ],
  },
  {
    title: "Tri thức",
    items: [
      {
        id: "agent",
        label: "Agent & Skill",
        children: [
          { id: "agent", label: "Danh sách agent" },
          { id: "kho-skill", label: "Kho skill" },
          { id: "tu-dong", label: "Tự động" },
        ],
      },
      { id: "day-skill", label: "Dạy skill" },
    ],
  },
  {
    title: "Vận hành",
    items: [
      { id: "may-agent", label: "Máy agent & tài khoản AI" },
      { id: "huong-dan", label: "Hướng dẫn" },
    ],
  },
];

export const BREADCRUMB: Record<string, string[]> = {
  "trang-chu": ["Trang chủ"],
  chat: ["Chat"],
  "viec-cua-toi": ["Việc của tôi"],
  "du-an": ["Phòng dự án", "Danh sách dự án"],
  "ke-hoach": ["Dự án", "Dự án D · GEO", "Kế hoạch"],
  "phong-lam-viec": ["Dự án", "Dự án D · GEO", "Phòng SEO"],
  "ho-so-du-an": ["Phòng dự án", "Thông tin hồ sơ dự án"],
  "quan-ly-du-an": ["Phòng dự án", "Quản lý dự án"],
  "bao-cao": ["Phòng dự án", "Báo cáo toàn công ty"],
  "la-ban": ["Công ty", "La bàn công ty"],
  "lo-trinh-setup": ["Công ty", "Lộ trình setup"],
  agent: ["Agent & Skill", "Danh sách agent"],
  "kho-skill": ["Agent & Skill", "Kho skill"],
  "tu-dong": ["Agent & Skill", "Tự động"],
  "day-skill": ["Tri thức", "Dạy skill"],
  "may-agent": ["Vận hành", "Máy agent & tài khoản AI"],
  "huong-dan": ["Vận hành", "Hướng dẫn"],
  kaizen: ["Kaizen"],
};

export const PROJECTS = [
  { code: "DA-A", name: "Dự án A · SEO", pic: "Người phụ trách A" },
  { code: "DA-B", name: "Dự án B — SEO", pic: "Người phụ trách B" },
  { code: "DA-C", name: "Dự án C · SEO", pic: "Người phụ trách A" },
  { code: "DA-D", name: "Dự án D · GEO", pic: "Người phụ trách C" },
];

export const AGENTS = [
  "Account",
  "Quản trị dự án",
  "Technical SEO",
  "Chiến lược SEO",
  "Chuyển đổi",
  "Entity",
  "Content",
  "QC",
  "Offpage",
  "GEO",
  "ChatGPT Ads",
  "Facebook Ads",
  "Google Ads",
  "Viết nội dung quảng cáo",
  "Chiến lược marketing",
  "Phản biện",
  "Thợ skill",
];

export const AGENT_GROUPS = [
  {
    title: "Sản xuất dự án · SEO, GEO",
    path: "01-san-xuat-du-an",
    agents: [
      { name: "Account", skills: 12, flows: 0 },
      { name: "Quản trị dự án", skills: 5, flows: 0 },
      { name: "Technical SEO", skills: 8, flows: 0 },
      { name: "Chiến lược SEO", skills: 9, flows: 0 },
      { name: "Chuyển đổi", skills: 4, flows: 0 },
      { name: "Entity", skills: 7, flows: 0 },
      { name: "Content", skills: 6, flows: 1 },
      { name: "QC", skills: 5, flows: 1 },
      { name: "Offpage", skills: 8, flows: 0 },
      { name: "GEO", skills: 1, flows: 0 },
    ],
  },
  {
    title: "Sản xuất dự án · Ads cho khách",
    path: "01-san-xuat-du-an/ads",
    agents: [
      { name: "ChatGPT Ads", skills: 13, flows: 0 },
      { name: "Facebook Ads", skills: 20, flows: 0 },
      { name: "Google Ads", skills: 19, flows: 0 },
      { name: "Viết nội dung quảng cáo", skills: 12, flows: 0 },
    ],
  },
  {
    title: "Marketing",
    path: "02-marketing",
    agents: [{ name: "Chiến lược marketing", skills: 23, flows: 0 }],
  },
  {
    title: "Chưa duyệt",
    path: "00-cong-ty/chua-duyet",
    pending: true,
    agents: [
      { name: "Phản biện", skills: 1, flows: 0 },
      { name: "Thợ skill", skills: 3, flows: 0 },
    ],
  },
];

// Mã trạng thái phải trùng enum TrangThaiViec trong database.types.ts, nếu
// không thì màn hình mẫu và màn hình thật nói hai thứ tiếng khác nhau. Bản cũ
// dùng "ai", "cho", "dang-lam", "dung", "chua-lam" và thêm một trạng thái "tre"
// không có trong CSDL — trễ là so hạn với hôm nay, không phải một trạng thái.
export const TASK_STATUSES = [
  { id: "xong", label: "Xong", tone: "emerald" },
  { id: "ai_dang_chay", label: "AI đang chạy", tone: "violet" },
  { id: "cho_nguoi", label: "Chờ người", tone: "amber" },
  { id: "dang_lam", label: "Người đang làm", tone: "sky" },
  { id: "dang_dung", label: "Đang dừng", tone: "zinc" },
  { id: "chua_lam", label: "Chưa làm", tone: "zinc" },
  { id: "huy", label: "Huỷ", tone: "zinc" },
] as const;

export type Task = {
  code: string;
  name: string;
  group: string;
  owner: string;
  start: number; // ngày trong tháng 12
  end: number;
  status: string;
  sub?: boolean;
  flow?: string;
};

export const TASKS: Task[] = [
  { code: "KH07-24", name: "Công việc tuần này của Dự án D: 14–18/12", group: "Offpage", owner: "Người phụ trách D", start: 14, end: 18, status: "cho_nguoi" },
  { code: "KH07-24.11", name: "Lên kế hoạch User Search", group: "Offpage", owner: "Người phụ trách D", start: 14, end: 18, status: "chua_lam", sub: true },
  { code: "KH07-24.12", name: "Lên kế hoạch textlink báo", group: "Offpage", owner: "Người phụ trách D", start: 14, end: 18, status: "chua_lam", sub: true },
  { code: "KH07-24.13", name: "Viết + đăng 2 bài lên web vệ tinh", group: "Offpage", owner: "Người phụ trách D", start: 14, end: 18, status: "chua_lam", sub: true },
  { code: "KH07-24.1", name: "Share Quora + Reddit: 5 lượt", group: "Offpage", owner: "Người phụ trách D", start: 14, end: 18, status: "chua_lam", sub: true },
  { code: "KH07-26", name: "Công việc Content tuần này: 14–18/12", group: "Content", owner: "Người phụ trách D", start: 14, end: 18, status: "cho_nguoi" },
  { code: "KH07-26.1", name: "Brief 15 bài", group: "Content", owner: "Người phụ trách D", start: 14, end: 18, status: "chua_lam", sub: true },
  { code: "KH07-26.2", name: "Đăng 15 bài lên web", group: "Content", owner: "Người phụ trách D", start: 14, end: 18, status: "chua_lam", sub: true },
  { code: "KH07-27", name: "Đăng bài Facebook (2 bài)", group: "Content", owner: "Người phụ trách A", start: 15, end: 16, status: "dang_lam" },
  { code: "KH07-28", name: "Đăng bài social matrix, Pinterest + LinkedIn", group: "Offpage", owner: "Người phụ trách A", start: 15, end: 17, status: "dang_lam" },
  { code: "KH07-29", name: "Thực thi social profile (10 profile)", group: "Offpage", owner: "Người phụ trách A", start: 15, end: 18, status: "dang_lam" },
  { code: "KH07-19", name: "brief key: cải tạo nhà 1 tầng thành 2 tầng", group: "Chiến lược SEO", owner: "Người phụ trách D", start: 10, end: 10, status: "cho_nguoi", flow: "/viet-brief" },
  { code: "KH07-8", name: "Báo brief và bài mới được duyệt", group: "Chiến lược SEO", owner: "Người phụ trách D", start: 8, end: 8, status: "xong" },
  { code: "KH07-25", name: "Hoàn tất công việc báo brief của Dự án D", group: "Báo cáo", owner: "Người phụ trách D", start: 15, end: 15, status: "xong" },
  { code: "KH07-7", name: "01 · Bài đăng mạng xã hội hằng tuần", group: "Chiến lược SEO", owner: "Người phụ trách D", start: 1, end: 8, status: "chua_lam", flow: "/bai-mang-xa-hoi" },
];

export const MY_TASKS = [
  { name: "Đăng ký bộ social entity 100 cho nhóm bài SEO", due: "15/12", project: "Dự án B — SEO" },
  { name: "Audit backlink", due: "15/12", project: "Dự án A · SEO" },
  { name: "Audit technical", due: "15/12", project: "Dự án A · SEO" },
  { name: "Đăng bài Facebook (2 bài)", due: "16/12", project: "Dự án D · GEO" },
  { name: "Check technical", due: "16/12", project: "Dự án C · SEO" },
  { name: "Đăng bài social matrix, Pinterest + LinkedIn (4 bài)", due: "17/12", project: "Dự án D · GEO" },
  { name: "Audit content (5 bài)", due: "17/12", project: "Dự án A · SEO" },
  { name: "Audit backlink", due: "17/12", project: "Dự án C · SEO" },
  { name: "Hỗ trợ bài viết vệ tinh (2 bài)", due: "18/12", project: "Dự án D · GEO" },
  { name: "Thực thi social profile (10 profile)", due: "18/12", project: "Dự án D · GEO" },
];

export const ROOMS = [
  { name: "Content", project: "Dự án D · GEO", open: 5, waiting: 3 },
  { name: "Chiến lược SEO", project: "Dự án D · GEO", open: 6, waiting: 3 },
  { name: "Offpage", project: "Dự án A · SEO", open: 1, waiting: 1 },
  { name: "Offpage", project: "Dự án D · GEO", open: 6, waiting: 1 },
  { name: "Offpage", project: "Dự án B — SEO", open: 2, waiting: 1 },
  { name: "Báo cáo", project: "Dự án D · GEO", open: 1, waiting: 1 },
  { name: "Chiến lược SEO", project: "Dự án B — SEO", open: 4, waiting: 0 },
  { name: "Content", project: "Dự án B — SEO", open: 1, waiting: 0 },
  { name: "Technical", project: "Dự án D · GEO", open: 0, waiting: 0 },
  { name: "Audit", project: "Dự án D · GEO", open: 0, waiting: 0 },
];

export const SESSIONS = [
  {
    id: "#495",
    title: "KẾ HOẠCH CÔNG VIỆC TUẦN — 4 DỰ ÁN SEO",
    status: "Chờ bạn",
    project: "Dự án A · SEO",
    excerpt:
      "Em đã dời cả 15 việc về tuần này. Việc T2 và T3 của Dự án D, Dugarco, Dakhien dồn vào hôm nay, từ 15/12 đến 19/12.",
    machine: "Máy agent VPS",
    time: "11:29 15/12/2026",
  },
  {
    id: "#500",
    title: "Tìm 5 site guest post (PR) + giá — 5 link",
    status: "Chờ bạn",
    project: "Dự án B — SEO",
    excerpt:
      "Tôi đã tìm được 5 site đăng bài khách ngành may mặc, nhưng việc mới xong khoảng 60%: chưa site nào công bố giá.",
    machine: "Máy agent VPS",
    time: "11:17 15/12/2026",
  },
  {
    id: "#298",
    title: 't cần viết bài cho từ khóa chính "how hoodies are made"',
    status: "Chờ bạn",
    project: "Dự án B — SEO",
    excerpt:
      "Bản nháp bài «how hoodies are made» đã qua QC, 82/100. Em chưa làm bước tiếp theo vì nó đưa kết quả ra ngoài.",
    machine: "Máy agent VPS",
    time: "09:46 10/12/2026",
  },
];

export const KPIS = [
  { code: "K1", name: "Tối thiểu 100% Bộ từ khoá thương hiệu 1 đạt TOP 1-2", actual: 100, target: 100, unit: "%", milestone: "16/06" },
  { code: "K2", name: "Tối thiểu 50% Bộ từ khoá thương hiệu 2 đạt TOP 1-5", actual: 92, target: 50, unit: "%", milestone: "16/06" },
  { code: "K3", name: "Tối thiểu 50% Bộ từ khoá B2B đạt TOP 1-10", actual: 72, target: 50, unit: "%", milestone: "16/06" },
  { code: "K4", name: "Tối thiểu 50% Bộ từ khóa ngành đạt TOP 1-10", actual: 70, target: 50, unit: "%", milestone: "16/06" },
];

export const KPI_ROWS = [
  { contract: "— chưa nhập số hợp đồng —", project: "DA-A duy trì", pic: "Người phụ trách A", type: "Duy trì", phase: "Cố định hằng tháng", warn: "Cần theo dõi", kpi: "Tối thiểu 30% bộ từ khoá cam kết đạt TOP 1-5", unit: "%", target: 80, actual: 31, progress: 39 },
  { contract: "— chưa nhập số hợp đồng —", project: "DA-A duy trì", pic: "Người phụ trách A", type: "Duy trì", phase: "Cố định hằng tháng", warn: "Bình thường", kpi: "Tối thiểu 30% bộ từ khoá đạt TOP 1-10", unit: "%", target: 30, actual: 26, progress: 87 },
  { contract: "— chưa nhập số hợp đồng —", project: "DA-A duy trì", pic: "Người phụ trách A", type: "Duy trì", phase: "Cố định hằng tháng", warn: "Cần theo dõi", kpi: "Organic traffic trung bình tháng", unit: "Traffic", target: 2000, actual: 260, progress: 13 },
  { contract: "— chưa nhập số hợp đồng —", project: "DA-B 2026", pic: "Người phụ trách B", type: "Đẩy", phase: "GĐ2 · Giữa", warn: "Bình thường", kpi: "Organic traffic giai đoạn 2", unit: "Traffic", target: 1500, actual: 0, progress: 0 },
  { contract: "— chưa nhập số hợp đồng —", project: "DA-B 2026", pic: "Người phụ trách B", type: "Đẩy", phase: "GĐ3 · Cuối", warn: "Bình thường", kpi: "Bộ từ khoá cam kết đạt TOP 1-10", unit: "%", target: 60, actual: 0, progress: 0 },
  { contract: "— chưa nhập số hợp đồng —", project: "DA-D", pic: "Người phụ trách F", type: "Đẩy", phase: "GĐ3", warn: "Đạt", kpi: "Website đạt 20.000 organic traffics/tháng", unit: "Traffic", target: 20000, actual: 13600, progress: 68 },
];

export const COMPASS = [
  { code: "C-CT-01", title: "Tầm nhìn, sứ mệnh", file: "C-CT-01-tam-nhin-su-menh.md", updated: "11/12/2026", state: "Đã duyệt" },
  { code: "C-CT-02", title: "Giá trị cốt lõi, văn hoá", file: "C-CT-02-gia-tri-cot-loi.md", updated: "06/12/2026", state: "Đã duyệt" },
  { code: "C-CT-03", title: "Cơ cấu tổ chức", file: "C-CT-03-co-cau-to-chuc.md", updated: "06/12/2026", state: "Nháp" },
  { code: "C-CT-04", title: "Mục tiêu quý từng phòng", file: "C-CT-04-chien-luoc-okr/README.md", updated: "12/12/2026", state: "Chờ duyệt" },
  { code: "C-CT-05", title: "Khách mục tiêu", file: "C-CT-05-khach-muc-tieu.md", updated: "06/12/2026", state: "Đã duyệt" },
  { code: "C-CT-06", title: "Dịch vụ và khung giá", file: "C-CT-06-dich-vu-va-gia.md", updated: "12/12/2026", state: "Đã duyệt" },
  { code: "C-CT-07", title: "Luật không làm", file: "C-CT-07-luat-khong-lam.md", updated: "06/12/2026", state: "Đã duyệt" },
  { code: "C-CT-08", title: "Bộ số được nói ra ngoài", file: "C-CT-08-bo-so-cong-khai.md", updated: "12/12/2026", state: "Đã duyệt" },
  { code: "C-CT-09", title: "Brand Kit, Brand Guideline", file: "C-CT-09-brand-kit.md", updated: "06/12/2026", state: "Nháp" },
  { code: "C-CT-10", title: "Chuẩn chất lượng tối thiểu", file: "C-CT-10-chuan-chat-luong.md", updated: "06/12/2026", state: "Nháp" },
  { code: "C-CT-11", title: "Sổ quyết định", file: "C-CT-11-so-quyet-dinh.md", updated: "06/12/2026", state: "Nháp" },
  { code: "C-CT-12", title: "Luật dữ liệu và agent", file: "C-CT-12-luat-du-lieu.md", updated: "06/12/2026", state: "Chờ duyệt" },
];

export const SKILL_SAMPLES = [
  { name: "bao-cao-thang", agent: "Account", when: "Soạn bộ báo cáo tháng gửi khách gồm báo cáo công việc (PDF), KPI trên Looker Studio và mail gửi khách. Dùng đầu mỗi tháng, gửi ngày 03–05.", state: "đã duyệt" },
  { name: "bao-cao-tuan", agent: "Account", when: "Soạn báo cáo tuần nội bộ dạng email, mở bằng 3 chỉ số rủi ro. Nộp trước 17h thứ Sáu.", state: "đã duyệt" },
  { name: "kiem-quyen-truy-cap", agent: "Account", when: "Kiểm từng quyền khách bàn giao (hosting, admin web, GSC, GA4, GTM, GBP, tên miền) bằng lần truy cập thật.", state: "đã duyệt" },
  { name: "giam-sat-tuan", agent: "Quản trị dự án", when: "Chấm 3 chỉ số rủi ro mỗi tuần và báo leo thang khi 2/3 chỉ số đỏ.", state: "đã duyệt" },
  { name: "audit-technical", agent: "Technical SEO", when: "Crawl website và chấm đủ 26 hạng mục Tiêu chuẩn Technical, kèm URL và bằng chứng cho từng lỗi.", state: "đã duyệt" },
  { name: "soat-bo-cuc-web-ban-hang", agent: "Technical SEO", when: "Chấm bố cục web bán hàng theo bộ 230 tiêu chí. Chỉ dùng cho khách có giỏ hàng.", state: "đã duyệt" },
  { name: "cau-truc-silo", agent: "Chiến lược SEO", when: "Dựng cấu trúc Silo / Topic Cluster Level 0→3 và menu bám silo, kèm mindmap.", state: "đã duyệt" },
  { name: "bo-lsi", agent: "Chiến lược SEO", when: "Lên bộ 40–80 LSI cho từng URL đích, giao số lần xuất hiện tối thiểu.", state: "đã duyệt" },
  { name: "keyword-map", agent: "Chiến lược SEO", when: "Lập Keyword Map, mỗi dòng một URL đích và một từ khoá chính, không từ khoá nào bị hai URL cùng nhận.", state: "đã duyệt" },
  { name: "viet-brief", agent: "Content", when: "Viết brief cho từng bài theo quy trình 9 bước, từ Keyword Map và bộ LSI.", state: "đã duyệt" },
  { name: "qc-content-tieu-chuan", agent: "QC", when: "Chấm lớp tiêu chuẩn của bài theo HTML ngữ nghĩa và dấu vết văn máy.", state: "đã duyệt" },
  { name: "ads-google", agent: "Google Ads", when: "Vận hành và tối ưu tài khoản Google Ads theo bộ tiêu chí G1–G60.", state: "đã duyệt" },
];

export const TEACH_QUEUE = [
  {
    kind: "Bài học ★",
    content:
      "Tìm tài khoản Google Ads của một khách trên trình duyệt: tự mở các tài khoản quản lý để tìm, chỉ hỏi khi có nhiều tài khoản trùng tên.",
    from: "Agent Học · Phiên #439 · Thái Doãn Kiên",
    target: "Skill công ty › ke-hoach-internal-link",
    review: "Duyệt được, nên sửa trước",
    tone: "amber",
  },
  {
    kind: "Bài học ★",
    content:
      "Đo trang đích của quảng cáo Google: lấy URL cuối cùng (final URL) của quảng cáo, không lấy đường dẫn hiển thị.",
    from: "Agent Học · Phiên #439 · Thái Doãn Kiên",
    target: "Skill công ty › ads-google",
    review: "Không thấy rủi ro",
    tone: "emerald",
  },
  {
    kind: "Skill mới",
    content:
      "bao-cao-phan-tich-muc-chua-kiem — tách «chưa làm nhưng làm được ngay» khỏi «không có nguồn hoặc không có quyền».",
    from: "Agent Học · Phiên #439",
    target: "Skill mới (seodo-skills)",
    review: "Duyệt được, nên sửa trước",
    tone: "amber",
  },
  {
    kind: "Lời dạy trong chat",
    content:
      "Bất kì yêu cầu nào nói về phân tích quảng cáo thì phải hỏi phân tích cái gì, vì phân tích quảng cáo rộng lắm.",
    from: "Thái Doãn Kiên · bình luận ở việc «Check quảng cáo Google»",
    target: "Skill công ty › ads-google",
    review: "Không nên duyệt nguyên văn",
    tone: "red",
  },
];

export const SETUP_PROJECTS = [
  { code: "DA-D", name: "Dự án D · GEO", percent: 44, missing: 16, ask: 2, approved: 0 },
  { code: "DA-A", name: "Dự án A · SEO", percent: 0, missing: 29, ask: 0, approved: 0 },
  { code: "DA-C", name: "Dự án C · SEO", percent: 0, missing: 29, ask: 0, approved: 0 },
  { code: "DA-B", name: "Dự án B — SEO", percent: 37, missing: 18, ask: 2, approved: 4 },
];

export const GUIDES = [
  ["00", "Trợ lý làm được gì", ""],
  ["01", "Việc đầu tiên trong 5 phút", "1:43"],
  ["02", "Làm quen màn hình", "2:32"],
  ["03", "Tuần của tôi: một bảng cho mọi việc", "1:45"],
  ["04", "Tạo nhóm và dự án", "2:10"],
  ["05", "Lập kế hoạch và bắt đầu việc", "3:40"],
  ["06", "Timeline: dòng cha con và Gantt", "4:34"],
  ["07", "Họp tuần: dời việc, biên bản", "1:27"],
  ["08", "Mẫu theo phòng ban, nhập từ Excel", "3:33"],
  ["09", "Dùng bảng kế hoạch như Excel", "3:09"],
  ["10", "Kanban, lịch tháng và chế độ xem", "1:54"],
  ["11", "Thêm cột, cột AI và bình luận", "2:38"],
  ["12", "Ví dụ thật: nhập gì, AI trả ra gì", "3:26"],
  ["13", "Lặp theo lịch", "1:03"],
  ["14", "Cho cả dự án tự chạy", "2:10"],
  ["15", "Việc con: chia nhỏ việc", "1:42"],
  ["16", "Gắn KPI ngay trong kế hoạch", "2:24"],
  ["17", "Tự động hoá: «Khi… thì…»", "1:16"],
  ["18", "Duyệt, trả về và làm phần việc của bạn", "2:23"],
  ["19", "Kết quả, tài liệu và KPI", "1:20"],
  ["20", "Thư viện cách làm việc", "3:05"],
  ["21", "Sửa quy trình chi tiết", "2:17"],
  ["22", "Bộ quy trình, tài liệu và tệp .zip", "1:42"],
  ["23", "Quy trình tổng: ghép quy trình trọn gói", "12:12"],
  ["24", "Kết nối website, MXH, Google, Telegram", "3:14"],
  ["25", "AI học từ góp ý của bạn", "0:52"],
  ["26", "Máy chủ MCP", "1:08"],
  ["27", "Quản trị hệ thống", "1:42"],
  ["28", "Đăng mạng xã hội theo lịch", "4:36"],
  ["29", "Quản lý tổng và tình hình hợp đồng", "3:10"],
  ["30", "Dự án trọng điểm theo quý", "1:00"],
  ["31", "Giao bước cho nhân sự nộp link", "1:22"],
  ["32", "Đăng bài hàng loạt từ file", "3:59"],
  ["33", "Quảng cáo AI: Google Ads, Meta Ads", "1:45"],
  ["34", "Agent & Skill", "6:46"],
  ["35", "Phòng làm việc", "1:01"],
  ["36", "Điều phối dự án", "0:58"],
  ["37", "Danh sách dự án và thêm dự án mới", "0:49"],
  ["38", "Hồ sơ dự án, La bàn và công cụ của khách", "0:54"],
  ["39", "Dạy skill và Dạy agent", "0:51"],
  ["40", "Máy chạy agent, nhân sự nghỉ việc, khoá dự án", "1:05"],
];
