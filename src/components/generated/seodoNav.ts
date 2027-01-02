// Điều hướng và dữ liệu khung — khớp bản SEODO Workflow ngày 21/12/2026.

export type NavItem = { id: string; label: string; badge?: string };

export const NAV_MAIN: NavItem[] = [
  { id: "trang-chu", label: "Trang chủ" },
  { id: "chat", label: "Chat" },
  { id: "viec-cua-toi", label: "Việc của tôi", badge: "20" },
  { id: "du-an", label: "Danh sách dự án" },
  { id: "khach-hang", label: "Khách hàng" },
  { id: "bang-viec", label: "Bảng việc" },
  { id: "don-viec", label: "Dọn việc" },
  { id: "ho-so-du-an", label: "Thông tin hồ sơ dự án" },
  { id: "xep-lich", label: "Xếp lịch" },
  { id: "gantt", label: "Gantt theo giờ" },
  { id: "kaizen-ai", label: "Kaizen AI" },
  { id: "phong", label: "Dashboard phòng" },
  { id: "hang-doi", label: "Hàng đợi agent" },
  { id: "kho-tep", label: "Kho tệp" },
  { id: "quan-tri-muc-tieu", label: "Quản trị mục tiêu" },
  { id: "bao-cao", label: "Báo cáo toàn công ty" },
];

export const RECENT_CHATS = [
  { id: "chat-495", code: "#495", title: "# KẾ HOẠCH CÔNG VIỆC TUẦN — 4 DỰ ÁN SEO", waiting: true },
  { id: "chat-298", code: "#298", title: 't cần viết bài cho từ khóa chính "how hoodies are made" cho dự án Dự án C', waiting: true },
];

export const BREADCRUMB: Record<string, string[]> = {
  "trang-chu": ["Trang chủ"],
  chat: ["Chat"],
  "chat-495": ["Chat"],
  "viec-cua-toi": ["Việc của tôi"],
  "du-an": ["Phòng dự án", "Danh sách dự án"],
  "bang-viec": ["Phòng dự án", "Bảng việc"],
  "don-viec": ["Phòng dự án", "Dọn việc"],
  "ke-hoach": ["Dự án", "Dự án D · GEO", "Kế hoạch"],
  "phong-lam-viec": ["Dự án", "Dự án D · GEO", "Phòng SEO"],
  "ho-so-du-an": ["Phòng dự án", "Thông tin hồ sơ dự án"],
  "xep-lich": ["Phòng dự án", "Xếp lịch"],
  "gantt": ["Phòng dự án", "Gantt theo giờ"],
  "kaizen-ai": ["Kaizen AI"],
  "quan-tri-muc-tieu": ["Phòng dự án", "Quản trị mục tiêu"],
  "bao-cao": ["Phòng dự án", "Báo cáo toàn công ty"],
  "la-ban": ["Cài đặt", "La bàn công ty"],
  "lo-trinh-setup": ["Cài đặt", "Lộ trình setup"],
  agent: ["Cài đặt", "Agent & Skill"],
  "kho-skill": ["Cài đặt", "Kho skill"],
  "tu-dong": ["Cài đặt", "Tự động"],
  "day-skill": ["Cài đặt", "Dạy skill"],
  "phong-ban": ["Cài đặt", "Phòng ban"],
  phong: ["Phòng ban", "Dashboard"],
  "hang-doi": ["Phòng ban", "Hàng đợi agent"],
  "kho-tep": ["Phòng ban", "Kho tệp"],
  "nguoi-dung": ["Cài đặt", "Người dùng & phân quyền"],
  "ho-so-toi": ["Cài đặt", "Hồ sơ của tôi"],
  "may-agent": ["Cài đặt", "Máy agent & tài khoản AI"],
  "huong-dan": ["Cài đặt", "Hướng dẫn"],
  kaizen: ["Kaizen"],
};

// Các trang nằm trong khu Cài đặt (gear ở chân sidebar).
export const SETTINGS_NAV: NavItem[] = [
  { id: "la-ban", label: "La bàn công ty" },
  { id: "lo-trinh-setup", label: "Lộ trình setup", badge: "5" },
  { id: "agent", label: "Agent & Skill" },
  { id: "kho-skill", label: "Kho skill" },
  { id: "tu-dong", label: "Tự động" },
  { id: "day-skill", label: "Dạy skill" },
  { id: "phong-ban", label: "Phòng ban" },
  { id: "nguoi-dung", label: "Người dùng & phân quyền" },
  { id: "ho-so-toi", label: "Hồ sơ của tôi" },
  { id: "may-agent", label: "Máy agent & tài khoản AI" },
  { id: "huong-dan", label: "Hướng dẫn" },
];

export const PROJECT_OPTIONS = [
  "Agent tự chọn theo nội dung",
  "DA-A · Dự án A · SEO",
  "DA-B · Dự án B — SEO",
  "Dự án D · GEO",
  "DA-C · Dự án C · SEO",
  "Dự án F · SEO",
];

export const AGENT_OPTIONS = [
  "Agent tự chọn",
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
  "Đối soát tài khoản",
  "QC phần mềm",
  "Phản biện",
  "Thợ skill",
];

export const HOME_ROOMS = [
  { name: "Offpage", project: "Dự án D · GEO", open: 6, running: 0, waiting: 1 },
  { name: "Content", project: "Dự án D · GEO", open: 1, running: 0, waiting: 1 },
  { name: "Chiến lược SEO", project: "Dự án F · SEO", open: 3, running: 0, waiting: 1 },
  { name: "Offpage", project: "DA-A · Dự án A · SEO", open: 1, running: 0, waiting: 1 },
  { name: "Báo cáo", project: "Dự án D · GEO", open: 1, running: 0, waiting: 1 },
  { name: "Content", project: "Dự án F · SEO", open: 1, running: 0, waiting: 0 },
  { name: "Technical", project: "Dự án F · SEO", open: 2, running: 0, waiting: 0 },
  { name: "Đo lường chuyển đổi", project: "Dự án F · SEO", open: 2, running: 0, waiting: 0 },
  { name: "Chiến lược SEO", project: "Dự án D · GEO", open: 0, running: 0, waiting: 0 },
  { name: "Offpage", project: "DA-B · Dự án B — SEO", open: 0, running: 0, waiting: 0 },
  { name: "Chiến lược SEO", project: "DA-B · Dự án B — SEO", open: 0, running: 0, waiting: 0 },
  { name: "Technical", project: "Dự án D · GEO", open: 0, running: 0, waiting: 0 },
];

/* ------------------------------------------------- dữ liệu màn chat agent */

export type ChatBlock =
  | { kind: "user"; who: string; text: string; time: string }
  | { kind: "agent"; model: string; time: string; label?: string; paras: string[]; table?: { head: string[]; rows: string[][] } }
  | { kind: "tools"; title: string; items: { name: string; detail?: string; error?: string }[] }
  | { kind: "event"; text: string; time: string; link: string }
  | { kind: "assign"; text: string; time: string };

export const CHAT_THREAD: ChatBlock[] = [
  {
    kind: "user",
    who: "Người phụ trách A",
    text: "# KẾ HOẠCH CÔNG VIỆC TUẦN — 4 DỰ ÁN SEO\n\n15 đầu việc, chia theo Audit / Content / Social-Entity / Kế hoạch, trải từ T2 đến T7.",
    time: "15/12 10:49",
  },
  {
    kind: "tools",
    title: "Dùng phần mềm 2 lần, 1 lỗi",
    items: [
      { name: "Xem các dự án" },
      {
        name: "Xem danh sách người",
        error: "Chưa rõ việc này thuộc dự án (khách hàng) nào. Hỏi người dùng, gọi ds_du_an để lấy mã rồi gọi lại kèm du_an_id.",
      },
    ],
  },
  {
    kind: "agent",
    model: "Sonnet 5.5",
    time: "15/12 10:49",
    label: "Hỏi bạn",
    paras: [
      "Em chưa thể tạo 15 việc của kế hoạch tuần này vì danh sách dự án em xem được đang trống, nên chưa gắn được vào Dự án A, Dự án B, Dự án C, Dự án D.",
      "Anh chọn giúp em: (1) tạo hết trên bảng Công việc chung của công ty, ghi rõ tên dự án trong tên việc, hay (2) anh thêm em vào 4 dự án trước rồi em tạo đúng từng dự án?",
    ],
  },
  { kind: "user", who: "Người phụ trách A", text: "tự tìm dự án rồi thêm vào cho tôi", time: "15/12 11:27" },
  { kind: "event", text: "Agent tạo việc «Check technical» · hạn 2026-12-21", time: "15/12 11:27", link: "/viec/1179" },
  { kind: "event", text: "Agent tạo việc «Audit technical» · hạn 2026-12-21", time: "15/12 11:27", link: "/viec/1180" },
  { kind: "event", text: "Agent tạo việc «Đăng ký bộ social entity 100 cho nhóm bài SEO» · hạn 2026-12-22", time: "15/12 11:27", link: "/viec/1184" },
  {
    kind: "tools",
    title: "Dùng phần mềm 3 lần",
    items: [
      { name: "Tạo việc", detail: "«Audit technical»" },
      { name: "Tạo việc", detail: "«Theo dõi tiến độ đổi giao diện website»" },
      { name: "Tạo việc", detail: "«Audit backlink»" },
    ],
  },
  {
    kind: "agent",
    model: "Sonnet 5.5",
    time: "15/12 11:29",
    paras: [
      "Em đã dời cả 15 việc về tuần này. Việc T2 và T3 của Dự án D, Dự án C, Dự án B dồn vào hôm nay, từ 15/12 đến 19/12.",
    ],
    table: {
      head: ["Dự án", "Việc", "Hạn mới"],
      rows: [
        ["DA-B", "Theo dõi tiến độ đổi giao diện web", "15–19/12"],
        ["DA-A", "Audit technical, Audit backlink", "15/12"],
        ["Dự án D · GEO", "Đăng 2 bài Facebook", "16/12"],
        ["Dự án D · GEO", "Đăng 4 bài social matrix", "17/12"],
        ["DA-C", "Check technical", "16/12"],
      ],
    },
  },
  {
    kind: "assign",
    text: "Người phụ trách E vừa giao cho bạn việc «II.1.1 Lên kế hoạch tối ưu onsite» · hạn 2026-12-21. Bấm vào việc để chat và bắt đầu làm.",
    time: "15/12 15:53",
  },
  {
    kind: "assign",
    text: "Người phụ trách E vừa giao cho bạn việc «II.2.1 Cài đặt Google Search Console» · hạn 2026-12-18. Bấm vào việc để chat và bắt đầu làm.",
    time: "15/12 15:53",
  },
];

/* --------------------------------------------------- dữ liệu dashboard */

export const DASH_STATS = [
  { label: "Mức đạt trung vị", value: "149", unit: "%", hint: "5/7 dự án có số tháng này", tone: "emerald" },
  { label: "Đạt hoặc vượt", value: "3", unit: "/5", hint: "số dự án đạt / số có số", tone: "emerald" },
  { label: "KPI cuối hợp đồng", value: "113", unit: "%", hint: "trung bình % đạt so với KPI cuối", tone: "emerald" },
  { label: "Chậm so với thời gian", value: "2", unit: "", hint: "% KPI cuối thấp hơn % thời gian HĐ đã qua hơn 10 điểm", tone: "red" },
];

export const DASH_BUCKETS = [
  { n: 3, label: "Vượt mục tiêu", hint: "≥ 110% · 43%", tone: "emerald" },
  { n: 0, label: "Đúng mục tiêu", hint: "100–109% · 0%", tone: "sky" },
  { n: 1, label: "Gần đạt", hint: "80–99% · 14%", tone: "amber" },
  { n: 1, label: "Chưa đạt", hint: "< 80% · 14%", tone: "red" },
  { n: 2, label: "Chưa có số", hint: "chưa nhập thực tế · 29%", tone: "zinc" },
];

export const DASH_PROJECTS = [
  { name: "Dự án D (GEO)", contract: "— chưa nhập số hợp đồng —", pic: "Người phụ trách G", kind: "Đẩy", month: 633, final: 321, elapsed: 83, elapsedLabel: "tháng 5/6", phase: "GĐ2", date: "28/11/2026", due: "quá 23 ngày", late: true },
  { name: "Dự án E", contract: "— chưa nhập số hợp đồng —", pic: "Người phụ trách A", kind: "Đẩy", month: 157, final: 95, elapsed: 45, elapsedLabel: "tháng 5/11", phase: "GĐ2", date: "01/10/2026", due: "quá 81 ngày", late: true },
  { name: "DA-D", contract: "— chưa nhập số hợp đồng —", pic: "Người phụ trách F", kind: "Đẩy", month: 149, final: 102, elapsed: 79, elapsedLabel: "tháng 11/14", phase: "GĐ4", date: "28/12/2026", due: "còn 7 ngày", late: false },
  { name: "DA-C 2026 duy trì", contract: "— chưa nhập số hợp đồng —", pic: "Người phụ trách A", kind: "Duy trì", month: 85, final: 85, elapsed: 100, elapsedLabel: "tháng 6/6", phase: "GĐ2", date: "24/11/2026", due: "quá 27 ngày", late: true },
  { name: "DA-A duy trì", contract: "— chưa nhập số hợp đồng —", pic: "Người phụ trách A", kind: "Duy trì", month: 48, final: 48, elapsed: 92, elapsedLabel: "tháng 11/12", phase: "GĐ2", date: "23/11/2026", due: "quá 28 ngày", late: true },
  { name: "DA-B 2026", contract: "— chưa nhập số hợp đồng —", pic: "Người phụ trách B", kind: "Đẩy", month: null, final: 28, elapsed: null, elapsedLabel: "", phase: "", date: "", due: "", late: false },
  { name: "Dự án F", contract: "— chưa nhập số hợp đồng —", pic: "Người phụ trách E", kind: "Đẩy", month: null, final: null, elapsed: null, elapsedLabel: "", phase: "", date: "", due: "", late: false },
];

export const DASH_TODO = [
  { name: "DA-A duy trì", why: "Chậm so với thời gian: KPI cuối 48% khi đã qua 92% hợp đồng", pic: "Người phụ trách A" },
  { name: "DA-C 2026 duy trì", why: "Chậm so với thời gian: KPI cuối 85% khi đã qua 100% hợp đồng", pic: "Người phụ trách A" },
];

export const DASH_MILESTONES = [
  { due: "quá 81 ngày", name: "Dự án E", phase: "GĐ2 · 01/10/2026", pct: 157, pic: "Người phụ trách A", late: true },
  { due: "quá 28 ngày", name: "DA-A duy trì", phase: "GĐ2 · 23/11/2026", pct: 48, pic: "Người phụ trách A", late: true },
  { due: "quá 27 ngày", name: "DA-C 2026 duy trì", phase: "GĐ2 · 24/11/2026", pct: 85, pic: "Người phụ trách A", late: true },
  { due: "quá 23 ngày", name: "Dự án D (GEO)", phase: "GĐ2 · 28/11/2026", pct: 633, pic: "Người phụ trách G", late: true },
  { due: "còn 7 ngày", name: "DA-D", phase: "GĐ4 · 28/12/2026", pct: 149, pic: "Người phụ trách F", late: false },
];
