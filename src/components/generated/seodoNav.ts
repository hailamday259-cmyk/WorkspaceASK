// Điều hướng và dữ liệu khung — khớp bản SEODO Workflow ngày 21/12/2026.

export type NavItem = { id: string; label: string; badge?: string };

export const NAV_MAIN: NavItem[] = [
  { id: "trang-chu", label: "Trang chủ" },
  { id: "chat", label: "Chat" },
  { id: "viec-cua-toi", label: "Việc của tôi", badge: "20" },
  { id: "du-an", label: "Danh sách dự án" },
  { id: "bang-viec", label: "Bảng việc" },
  { id: "ho-so-du-an", label: "Thông tin hồ sơ dự án" },
  { id: "xep-lich", label: "Xếp lịch" },
  { id: "gantt", label: "Gantt theo giờ" },
  { id: "kaizen-ai", label: "Kaizen AI" },
  { id: "quan-tri-muc-tieu", label: "Quản trị mục tiêu" },
  { id: "bao-cao", label: "Báo cáo toàn công ty" },
];

export const RECENT_CHATS = [
  { id: "chat-495", code: "#495", title: "# KẾ HOẠCH CÔNG VIỆC TUẦN — 4 DỰ ÁN SEO", waiting: true },
  { id: "chat-298", code: "#298", title: 't cần viết bài cho từ khóa chính "how hoodies are made" cho dự án Dugarco', waiting: true },
];

export const BREADCRUMB: Record<string, string[]> = {
  "trang-chu": ["Trang chủ"],
  chat: ["Chat"],
  "chat-495": ["Chat"],
  "viec-cua-toi": ["Việc của tôi"],
  "du-an": ["Phòng dự án", "Danh sách dự án"],
  "bang-viec": ["Phòng dự án", "Bảng việc"],
  "ke-hoach": ["Dự án", "Hobi", "Kế hoạch"],
  "phong-lam-viec": ["Dự án", "Hobi", "Phòng SEO"],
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
  { id: "may-agent", label: "Máy agent & tài khoản AI" },
  { id: "huong-dan", label: "Hướng dẫn" },
];

export const PROJECT_OPTIONS = [
  "Agent tự chọn theo nội dung",
  "DAKHIEN · DAKHIEN · SEO",
  "DUGARCO · DUGARCO — SEO",
  "Hobi",
  "KGIN · KGIN · SEO",
  "Pivina · Pivina · SEO",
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
  { name: "Offpage", project: "Hobi", open: 6, running: 0, waiting: 1 },
  { name: "Content", project: "Hobi", open: 1, running: 0, waiting: 1 },
  { name: "Chiến lược SEO", project: "Pivina · Pivina · SEO", open: 3, running: 0, waiting: 1 },
  { name: "Offpage", project: "DAKHIEN · DAKHIEN · SEO", open: 1, running: 0, waiting: 1 },
  { name: "Báo cáo", project: "Hobi", open: 1, running: 0, waiting: 1 },
  { name: "Content", project: "Pivina · Pivina · SEO", open: 1, running: 0, waiting: 0 },
  { name: "Technical", project: "Pivina · Pivina · SEO", open: 2, running: 0, waiting: 0 },
  { name: "Đo lường chuyển đổi", project: "Pivina · Pivina · SEO", open: 2, running: 0, waiting: 0 },
  { name: "Chiến lược SEO", project: "Hobi", open: 0, running: 0, waiting: 0 },
  { name: "Offpage", project: "DUGARCO · DUGARCO — SEO", open: 0, running: 0, waiting: 0 },
  { name: "Chiến lược SEO", project: "DUGARCO · DUGARCO — SEO", open: 0, running: 0, waiting: 0 },
  { name: "Technical", project: "Hobi", open: 0, running: 0, waiting: 0 },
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
    who: "Hoàng Hải",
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
      "Em chưa thể tạo 15 việc của kế hoạch tuần này vì danh sách dự án em xem được đang trống, nên chưa gắn được vào Kgin, Dakhien, Dugarco, Hobi.",
      "Anh chọn giúp em: (1) tạo hết trên bảng Công việc chung của công ty, ghi rõ tên dự án trong tên việc, hay (2) anh thêm em vào 4 dự án trước rồi em tạo đúng từng dự án?",
    ],
  },
  { kind: "user", who: "Hoàng Hải", text: "tự tìm dự án rồi thêm vào cho tôi", time: "15/12 11:27" },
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
      "Em đã dời cả 15 việc về tuần này. Việc T2 và T3 của Hobi, Dugarco, Dakhien dồn vào hôm nay, từ 15/12 đến 19/12.",
    ],
    table: {
      head: ["Dự án", "Việc", "Hạn mới"],
      rows: [
        ["DUGARCO", "Theo dõi tiến độ đổi giao diện web", "15–19/12"],
        ["DAKHIEN", "Audit technical, Audit backlink", "15/12"],
        ["Hobi", "Đăng 2 bài Facebook", "16/12"],
        ["Hobi", "Đăng 4 bài social matrix", "17/12"],
        ["KGIN", "Check technical", "16/12"],
      ],
    },
  },
  {
    kind: "assign",
    text: "Thu Nguyệt vừa giao cho bạn việc «II.1.1 Lên kế hoạch tối ưu onsite» · hạn 2026-12-21. Bấm vào việc để chat và bắt đầu làm.",
    time: "15/12 15:53",
  },
  {
    kind: "assign",
    text: "Thu Nguyệt vừa giao cho bạn việc «II.2.1 Cài đặt Google Search Console» · hạn 2026-12-18. Bấm vào việc để chat và bắt đầu làm.",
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
  { name: "HOBI (GEO)", contract: "2307/2026/SEODO/GEO-HOBIVIETNAM", pic: "Thanh Tâm Leader", kind: "Đẩy", month: 633, final: 321, elapsed: 83, elapsedLabel: "tháng 5/6", phase: "GĐ2", date: "28/11/2026", due: "quá 23 ngày", late: true },
  { name: "SUOFEIYA", contract: "0502/2026/SEODO/SUOFEIYA", pic: "Hoàng Hải", kind: "Đẩy", month: 157, final: 95, elapsed: 45, elapsedLabel: "tháng 5/11", phase: "GĐ2", date: "01/10/2026", due: "quá 81 ngày", late: true },
  { name: "HOBI", contract: "0812/2025/SEODO/HOBIVIETNAM", pic: "Viết Trường", kind: "Đẩy", month: 149, final: 102, elapsed: 79, elapsedLabel: "tháng 11/14", phase: "GĐ4", date: "28/12/2026", due: "còn 7 ngày", late: false },
  { name: "KGIN 2026 duy trì", contract: "2406/2026/SEODO/KGIN", pic: "Hoàng Hải", kind: "Duy trì", month: 85, final: 85, elapsed: 100, elapsedLabel: "tháng 6/6", phase: "GĐ2", date: "24/11/2026", due: "quá 27 ngày", late: true },
  { name: "DAKHIEN duy trì", contract: "2301/2026/SEODO/DAKHIEN", pic: "Hoàng Hải", kind: "Duy trì", month: 48, final: 48, elapsed: 92, elapsedLabel: "tháng 11/12", phase: "GĐ2", date: "23/11/2026", due: "quá 28 ngày", late: true },
  { name: "DUGARCO 2026", contract: "1010/2026/SEODO/MIXDIGITAL", pic: "Lê Hiền", kind: "Đẩy", month: null, final: 28, elapsed: null, elapsedLabel: "", phase: "", date: "", due: "", late: false },
  { name: "Pivina", contract: "HT-89", pic: "Ngô Thị Thu Nguyệt", kind: "Đẩy", month: null, final: null, elapsed: null, elapsedLabel: "", phase: "", date: "", due: "", late: false },
];

export const DASH_TODO = [
  { name: "DAKHIEN duy trì", why: "Chậm so với thời gian: KPI cuối 48% khi đã qua 92% hợp đồng", pic: "Hoàng Hải" },
  { name: "KGIN 2026 duy trì", why: "Chậm so với thời gian: KPI cuối 85% khi đã qua 100% hợp đồng", pic: "Hoàng Hải" },
];

export const DASH_MILESTONES = [
  { due: "quá 81 ngày", name: "SUOFEIYA", phase: "GĐ2 · 01/10/2026", pct: 157, pic: "Hoàng Hải", late: true },
  { due: "quá 28 ngày", name: "DAKHIEN duy trì", phase: "GĐ2 · 23/11/2026", pct: 48, pic: "Hoàng Hải", late: true },
  { due: "quá 27 ngày", name: "KGIN 2026 duy trì", phase: "GĐ2 · 24/11/2026", pct: 85, pic: "Hoàng Hải", late: true },
  { due: "quá 23 ngày", name: "HOBI (GEO)", phase: "GĐ2 · 28/11/2026", pct: 633, pic: "Thanh Tâm Leader", late: true },
  { due: "còn 7 ngày", name: "HOBI", phase: "GĐ4 · 28/12/2026", pct: 149, pic: "Viết Trường", late: false },
];
