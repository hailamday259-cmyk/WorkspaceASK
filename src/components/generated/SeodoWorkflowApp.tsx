import React, { useEffect, useState } from "react";
import { cauTrangThai, docTrangThai, nghoTrangThai, type TrangThaiAgent } from "../../lib/trangThaiAgent";
import { BREADCRUMB, NAV_MAIN, RECENT_CHATS, SETTINGS_NAV } from "./seodoNav";
import { usePhienChat } from "../../hooks/useDuLieu";
import { Icon, NAV_ICON, type TenIcon } from "./seodoUi";
import { ChatView, HomeView, MyTasksView } from "./SeodoViewsCore";
import { KpiView, PlanView, ProjectListView, ReportView, RoomView } from "./SeodoViewsProject";
import {
  AutomationView,
  CompassView,
  GuideView,
  KaizenView,
  MachineView,
  ProfileView,
  SetupView,
  SkillView,
  TeachView,
} from "./SeodoViewsKnowledge";
import { AgentChatView } from "./SeodoViewAgentChat";
import { DashboardView } from "./SeodoViewDashboard";
import { BangDemo } from "../TrangThai";
import { AgentDuAnView } from "../AgentDuAnView";
import { KhachHangView } from "../KhachHangView";
import { LaBanView } from "../LaBanDuAn";
import { useAuth } from "../../lib/auth";
import { tachHash } from "../../lib/diaChi";
import { useViecCuaToi } from "../../hooks/useDuLieu";
import { XepLichView } from "../XepLich";
import { ChatAgentView } from "../ChatAgent";
import { NoiAIView } from "../NoiAIView";
import { NhatKyView } from "../NhatKyView";
import { DonViecView } from "../DonViec";
import { PhongBanView } from "../PhongBanView";
import { ChonPhongView, PhongDashboard } from "../PhongDashboard";
import { HangDoiView } from "../HangDoiView";
import { KhoTepView } from "../KhoTepView";
import { NguoiDungView } from "../NguoiDungView";
import { HoSoToiView } from '../HoSoToiView';
import { GanttView } from "../Gantt";
import { KaizenAIView } from "../KaizenAI";

const ICON: Record<string, TenIcon> = {
  ...NAV_ICON,
  "bang-viec": "grid",
  "don-viec": "alert",
  "phong-ban": "grid",
  phong: "chart",
  "hang-doi": "bot",
  "kho-tep": "folder",
  "nguoi-dung": "bot",
  "ho-so-toi": "users",
  "quan-tri-muc-tieu": "chart",
  "chat-495": "chat",
  "chat-298": "chat",
};

export interface SeodoWorkflowAppProps {
  initialView?: string;
}

const readHash = (fallback: string) => {
  if (typeof window === "undefined") return fallback;
  // Chỉ lấy phần TRƯỚC dấu ?. Phần sau là tham số của riêng từng màn, ví dụ
  // #/du-an?khach=abc — màn Khách hàng dùng nó để mở đúng dự án của một khách.
  return tachHash(window.location.hash).duong || fallback;
};

const NHAN_VAI_TRO: Record<string, string> = {
  quan_tri: "Quản trị",
  quan_ly: "Quản lý",
  nhan_vien: "Nhân viên",
  chi_xem: "Chỉ xem",
};

export function SeodoWorkflowApp({ initialView = "trang-chu" }: SeodoWorkflowAppProps) {
  const { toi, demo, dangXuat } = useAuth();
  const { duLieu: viecCuaToi } = useViecCuaToi();

  // Badge trên sidebar đếm việc thật đang chờ, không phải số cứng.
  const soViecCho = demo
    ? null
    : (viecCuaToi ?? []).filter(
        (v) => v.trang_thai !== "xong" && v.trang_thai !== "huy",
      ).length;
  const [view, setView] = useState(() => readHash(initialView));

  // Chat gần đây ở thanh bên: phiên thật của chính người đang đăng nhập (RLS chỉ
  // cho chủ phiên và Quản trị đọc phien_chat).
  const rPhien = usePhienChat();
  const phienGanDay = demo
    ? RECENT_CHATS
    : (rPhien.duLieu ?? []).slice(0, 6).map((p) => ({
        id: "chat",
        title: p.tieu_de || "(chưa đặt tên)",
      }));
  const [dark, setDark] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  // Trạng thái máy agent, lấy từ lần gọi thật gần nhất (nút Thử kết nối hoặc
  // một lượt chat). Không tự gọi model để dò: mỗi lần dò là một lần tốn tiền.
  const [tinAgent, setTinAgent] = useState<TrangThaiAgent>(() => docTrangThai());
  useEffect(() => nghoTrangThai(setTinAgent), []);
  const nhanAgent = cauTrangThai(tinAgent);
  const [mobileNav, setMobileNav] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [explain, setExplain] = useState(false);
  const [groups, setGroups] = useState<string[]>([]);

  useEffect(() => {
    setMobileNav(false);
    setNotifOpen(false);
    setSettingsOpen(false);
  }, [view]);

  // Đồng bộ trang hiện tại với địa chỉ (#/ten-trang): chia sẻ link được,
  // F5 không mất trang, nút Back/Forward của trình duyệt chạy đúng.
  useEffect(() => {
    // So theo ĐƯỜNG thôi, đừng so cả tham số: so cả thì mỗi lần một màn đặt
    // tham số là bộ định tuyến lại xoá đi ngay.
    if (tachHash(window.location.hash).duong !== view) {
      window.history.pushState(null, "", `#/${view}`);
    }
  }, [view]);

  useEffect(() => {
    const onPop = () => setView(readHash("trang-chu"));
    window.addEventListener("popstate", onPop);
    window.addEventListener("hashchange", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("hashchange", onPop);
    };
  }, []);

  const go = (id: string) => setView(id);

  const VIEWS: Record<string, React.ReactNode> = {
    "trang-chu": <HomeView go={go} explain={explain} onToggleExplain={() => setExplain((e) => !e)} />,
    // Nút "Chat" ở thanh bên TRƯỚC ĐÂY mở ChatView — màn danh sách phiên của
    // bản mẫu, có dòng "Máy agent: chưa nối" và không có ô nhập nào. Chat thật
    // chỉ nằm ở "chat-495"/"chat-298", hai id phiên bịa sẵn, phải bấm trúng mới
    // tới. Nên ai bấm Chat rồi gõ cũng không thấy AI làm gì — vì chưa từng
    // chạm được vào chat thật.
    // Chat THẬT đã chuyển lên Trang chủ — gõ câu, đính kèm tệp và xem trả
    // lời cùng một chỗ, theo đúng yêu cầu. Tab này nay là nhật ký hoạt động
    // của tài khoản đang đăng nhập.
    chat: demo ? <ChatView /> : <NhatKyView />,
    "chat-ds": <ChatView />,
    "chat-495": demo ? <AgentChatView /> : <ChatAgentView />,
    "chat-298": demo ? <AgentChatView /> : <ChatAgentView />,
    "viec-cua-toi": <MyTasksView />,
    "du-an": <ProjectListView go={go} />,
    "bang-viec": <PlanView />,
    "don-viec": <DonViecView />,
    "phong-ban": <PhongBanView />,
    phong: <ChonPhongView />,
    "hang-doi": <HangDoiView />,
    "kho-tep": <KhoTepView />,
    "nguoi-dung": <NguoiDungView />,
    "ho-so-toi": <HoSoToiView />,
    "ke-hoach": <PlanView />,
    "xep-lich": <XepLichView />,
    "gantt": <GanttView />,
    "kaizen-ai": <KaizenAIView />,
    "phong-lam-viec": <RoomView />,
    "khach-hang": <KhachHangView />,
    "ho-so-du-an": <LaBanView />,
    "ho-so-cu": <ProfileView />,
    "quan-tri-muc-tieu": <DashboardView />,
    "bao-cao": <ReportView />,
    "la-ban": <CompassView />,
    "lo-trinh-setup": <SetupView />,
    agent: <AgentDuAnView />,
    "kho-skill": <SkillView />,
    "tu-dong": <AutomationView />,
    "day-skill": <TeachView />,
    // MachineView là bản mẫu: sáu dòng "chưa đăng nhập" không bấm được, và
    // một ô máy VPS không có chỗ nhập gì. Chỗ này cần ô để KHAI nơi nối AI.
    "may-agent": demo ? <MachineView /> : <NoiAIView />,
    "huong-dan": <GuideView />,
    kaizen: <KaizenView />,
    "quan-ly-du-an": <KpiView />,
  };

  // #/phong/<ma> không có trong BREADCRUMB vì mã phòng do người dùng đặt.
  const crumbs = view.startsWith("phong/")
    ? ["Dashboard phòng", view.slice("phong/".length)]
    : BREADCRUMB[view] ?? ["Trang chủ"];
  const isChatRoute = view.startsWith("chat-");

  return (
    <div className={dark ? "dark" : ""}>
      <div className="flex h-screen w-full overflow-hidden bg-zinc-50 font-sans text-zinc-900 antialiased dark:bg-zinc-950 dark:text-zinc-50">
        {/* ------------------------------------------------------- sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-40 flex shrink-0 flex-col border-r border-zinc-200 bg-white transition-all duration-300 dark:border-zinc-800 dark:bg-zinc-900 lg:static ${
            collapsed ? "lg:w-[68px]" : "lg:w-[232px]"
          } ${mobileNav ? "w-[232px] translate-x-0" : "w-[232px] -translate-x-full lg:translate-x-0"}`}
        >
          <div className="flex h-14 items-center gap-2 px-4">
            <button onClick={() => go("trang-chu")} className="flex min-w-0 items-center gap-2" aria-label="ASK Group Workspace">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-aqua-400 via-ask-500 to-ask-700 shadow-sm">
                <span className="flex gap-[2px]">
                  <span className="h-1.5 w-1.5 rounded-full bg-ember-500" />
                  <span className="h-1.5 w-1.5 rounded-full bg-gold-400" />
                  <span className="h-1.5 w-1.5 rounded-full bg-white" />
                </span>
              </span>
              {!collapsed && (
                <span className="truncate text-[15px] font-bold tracking-tight text-ask-700 dark:text-ask-200">
                  ASK<span className="text-gold-600"> Group</span>
                </span>
              )}
            </button>
            <button
              onClick={() => setCollapsed((c) => !c)}
              className="ml-auto hidden rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 lg:block"
              aria-label={collapsed ? "Mở rộng menu" : "Thu gọn menu"}
            >
              <Icon name="menu" className="h-4 w-4" />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-2.5 pb-3">
            <ul className="space-y-0.5">
              {NAV_MAIN.map((item) => {
                const active = view === item.id || (item.id === "chat" && isChatRoute);
                return (
                  <li key={item.id}>
                    <button
                      onClick={() => go(item.id)}
                      title={collapsed ? item.label : undefined}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition ${
                        active
                          ? "bg-ask-600 text-white shadow-sm"
                          : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                      }`}
                    >
                      <Icon name={ICON[item.id] ?? "doc"} className="h-[18px] w-[18px] shrink-0" />
                      {!collapsed && <span className="min-w-0 flex-1 truncate text-left">{item.label}</span>}
                      {!collapsed && (() => {
                        const badge =
                          item.id === "viec-cua-toi" && soViecCho !== null
                            ? soViecCho || null
                            : item.badge;
                        if (!badge) return null;
                        return (
                          <span
                            className={`rounded-full px-1.5 text-[10px] font-semibold tabular-nums ${
                              active ? "bg-white/25 text-white" : "bg-ask-600 text-white"
                            }`}
                          >
                            {badge}
                          </span>
                        );
                      })()}
                    </button>
                  </li>
                );
              })}
            </ul>

            {!collapsed && (
              <>
                {/* Nhóm của tôi */}
                <div className="mt-5">
                  <div className="flex items-center gap-2 px-2.5">
                    <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">Nhóm của tôi</span>
                    <button
                      onClick={() => setGroups((g) => [...g, `Nhóm ${g.length + 1}`])}
                      className="ml-auto rounded-md p-0.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
                      aria-label="Tạo nhóm chat"
                    >
                      <Icon name="plus" className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {groups.length === 0 ? (
                    <p className="mt-1 px-2.5 text-[11.5px] leading-snug text-zinc-400">
                      Gom chat theo việc của bạn: bấm + để tạo nhóm.
                    </p>
                  ) : (
                    <ul className="mt-1 space-y-0.5">
                      {groups.map((g) => (
                        <li key={g}>
                          <span className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] text-zinc-600 dark:text-zinc-300">
                            <Icon name="folder" className="h-3.5 w-3.5 text-zinc-400" />
                            {g}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Gần đây */}
                <div className="mt-4">
                  <div className="flex items-center gap-2 px-2.5">
                    <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">Gần đây</span>
                  </div>
                  <ul className="mt-1 space-y-0.5">
                    {/* Danh sách chat gần đây lấy từ bảng phien_chat. Trước đây
                        là 5 tiêu đề mẫu kèm nhãn "2 chờ" bịa, hiện trên MỌI
                        màn vì nó nằm ở thanh bên. */}
                    {phienGanDay.map((c) => (
                      <li key={c.id}>
                        <button
                          onClick={() => go(c.id)}
                          className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] transition ${
                            view === c.id
                              ? "bg-zinc-100 font-medium text-zinc-900 dark:bg-zinc-800 dark:text-zinc-50"
                              : "text-zinc-500 hover:bg-zinc-50 dark:text-zinc-400 dark:hover:bg-zinc-800/60"
                          }`}
                        >
                          <span className="min-w-0 flex-1 truncate">{c.title}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            )}
          </nav>

          {/* chân sidebar */}
          <div className="relative border-t border-zinc-100 px-3 py-2.5 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <button
                onClick={() => go("may-agent")}
                title={nhanAgent.nhac}
                aria-label={nhanAgent.nhac}
                className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1.5 py-1 text-left text-[11.5px] text-zinc-500 transition hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                <span className="relative flex h-2 w-2 shrink-0">
                  {tinAgent.trang === 'noi' && (
                    <span className="absolute inline-flex h-2 w-2 animate-ping rounded-full bg-emerald-400 opacity-60" />
                  )}
                  <span className={`relative inline-flex h-2 w-2 rounded-full ${nhanAgent.mau}`} />
                </span>
                {!collapsed && <span className="truncate">{nhanAgent.chu}</span>}
              </button>
              <button
                onClick={() => setSettingsOpen((o) => !o)}
                className="relative shrink-0 rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
                aria-label="Cài đặt · 5 việc"
                aria-expanded={settingsOpen}
              >
                <Icon name="help" className="h-4 w-4" />
                <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-ask-600" />
              </button>
            </div>

            {settingsOpen && (
              <div className="absolute bottom-12 left-2 z-10 w-56 rounded-2xl border border-zinc-200 bg-white p-1.5 shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
                <div className="px-2 py-1.5 text-[11px] font-semibold text-zinc-400">Cài đặt</div>
                {SETTINGS_NAV.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => go(s.id)}
                    className={`flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-[12.5px] transition ${
                      view === s.id
                        ? "bg-zinc-100 font-medium dark:bg-zinc-800"
                        : "text-zinc-600 hover:bg-zinc-50 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    }`}
                  >
                    <Icon name={ICON[s.id] ?? "doc"} className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                    <span className="min-w-0 flex-1 truncate">{s.label}</span>
                    {s.badge && (
                      <span className="rounded-full bg-ask-600 px-1.5 text-[10px] font-semibold text-white">{s.badge}</span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>

        {mobileNav && <div className="fixed inset-0 z-30 bg-zinc-900/40 lg:hidden" onClick={() => setMobileNav(false)} />}

        {/* --------------------------------------------------------- main */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-14 shrink-0 items-center gap-2 border-b border-zinc-200 bg-white px-4 dark:border-zinc-800 dark:bg-zinc-900">
            <button
              onClick={() => setMobileNav(true)}
              className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-100 dark:hover:bg-zinc-800 lg:hidden"
              aria-label="Mở menu"
            >
              <Icon name="menu" />
            </button>

            <nav aria-label="Đang ở" className="flex min-w-0 items-center gap-1.5 text-[13px]">
              {crumbs.map((c, i) => (
                <span key={c + i} className="flex min-w-0 items-center gap-1.5">
                  {i > 0 && <Icon name="chevron" className="h-3 w-3 shrink-0 text-zinc-300" />}
                  <span className={i === crumbs.length - 1 ? "truncate font-medium" : "truncate text-zinc-500"}>{c}</span>
                </span>
              ))}
            </nav>

            <div className="ml-auto flex items-center gap-1">
              <button
                className="rounded-lg p-2 text-zinc-500 transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
                aria-label="Chữ này nghĩa là gì?"
                title="Chữ này nghĩa là gì?"
              >
                <Icon name="help" />
              </button>
              <button
                onClick={() => go("kaizen")}
                className={`rounded-lg p-2 transition hover:bg-zinc-100 dark:hover:bg-zinc-800 ${
                  view === "kaizen" ? "text-ask-600" : "text-zinc-500"
                }`}
                aria-label="Kaizen"
              >
                <Icon name="bulb" />
              </button>

              <div className="relative">
                <button
                  onClick={() => setNotifOpen((o) => !o)}
                  className="relative rounded-lg p-2 text-zinc-500 transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  aria-label="Thông báo chưa đọc"
                  aria-expanded={notifOpen}
                >
                  <Icon name="bell" />
                  <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-ask-600" />
                </button>
                {notifOpen && (
                  <div className="absolute right-0 top-11 z-20 w-80 rounded-2xl border border-zinc-200 bg-white p-2 shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
                    <div className="px-2 py-1.5 text-[12px] font-semibold text-zinc-500">Thông báo</div>
                    {[
                      ["Người phụ trách E giao bạn «II.1.1 Lên kế hoạch tối ưu onsite»", "hạn 21/12"],
                      ["Dự án E · mốc GĐ2 quá 81 ngày", "cần xử lý"],
                      ["2 chat đang chờ bạn trả lời", "hôm nay"],
                    ].map(([t, d]) => (
                      <button
                        key={t}
                        onClick={() => go("chat-495")}
                        className="flex w-full items-start gap-2 rounded-xl px-2 py-2 text-left transition hover:bg-zinc-50 dark:hover:bg-zinc-800"
                      >
                        <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0 text-gold-500" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] text-zinc-800 dark:text-zinc-100">{t}</span>
                          <span className="text-[11px] text-zinc-400">{d}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                onClick={() => setDark((d) => !d)}
                className="rounded-lg p-2 text-zinc-500 transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
                aria-label={dark ? "Giao diện sáng" : "Giao diện tối"}
              >
                <Icon name={dark ? "sun" : "moon"} />
              </button>

              <div className="ml-1 flex items-center gap-2 rounded-xl border border-zinc-200 py-1 pl-1 pr-2.5 dark:border-zinc-800">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-ask-600 text-[12px] font-semibold text-white">
                  {(toi?.ho_ten ?? "?").trim().slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden leading-tight sm:block">
                  <span className="block text-[12.5px] font-medium">{toi?.ho_ten ?? "—"}</span>
                  <span className="block text-[11px] text-zinc-400">{NHAN_VAI_TRO[toi?.vai_tro ?? "nhan_vien"]}</span>
                </span>
                {!demo && (
                  <button
                    onClick={() => void dangXuat()}
                    className="ml-1 rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                    aria-label="Đăng xuất"
                    title="Đăng xuất"
                  >
                    <Icon name="logout" className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </header>

          <main className={`min-h-0 flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 ${isChatRoute ? "py-4" : "py-6"}`}>
            <div className={`mx-auto flex w-full max-w-[1400px] flex-col ${isChatRoute ? "h-full" : ""}`}>
              {/* Báo một lần ở đây cho MỌI màn. Trước đây chỉ Gantt và Kaizen AI
                  có băng này, nên 14 màn còn lại hiện số liệu mẫu mà không nói
                  gì — nhìn y như số thật. */}
              {demo && <BangDemo />}
              {/* #/phong/<ma> mang mã phòng trong đường dẫn, nên không tra
                  thẳng trong VIEWS được như các màn khác. */}
              {view.startsWith("phong/")
                ? <PhongDashboard phongMa={view.slice("phong/".length)} />
                : VIEWS[view] ?? VIEWS["trang-chu"]}
            </div>
          </main>
        </div>

        {!isChatRoute && (
          <button
            onClick={() => go("chat-495")}
            className="fixed bottom-5 right-5 z-20 inline-flex items-center gap-2 rounded-full bg-ask-600 px-4 py-2.5 text-[13px] font-medium text-white shadow-lg transition hover:bg-ask-700"
          >
            <Icon name="spark" className="h-4 w-4" /> Trợ lý
          </button>
        )}
      </div>
    </div>
  );
}

export default SeodoWorkflowApp;
