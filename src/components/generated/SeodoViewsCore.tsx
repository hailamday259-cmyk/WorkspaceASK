import { useState } from "react";
import { Badge, Card, Empty, Icon, PageHead, Progress, SectionTitle, Select, Stat, Tabs } from "./seodoUi";
import { MY_TASKS, SESSIONS } from "./seodoData";
import { AGENT_OPTIONS, HOME_ROOMS, PROJECT_OPTIONS } from "./seodoNav";

type Go = (id: string) => void;

/* ------------------------------------------------------------ Trang chủ */

export function HomeView({
  go,
  explain,
  onToggleExplain,
}: {
  go: Go;
  explain?: boolean;
  onToggleExplain?: () => void;
}) {
  const [msg, setMsg] = useState("");
  const [project, setProject] = useState("Agent tự chọn theo nội dung");
  const [model, setModel] = useState("Model mặc định");
  const [agent, setAgent] = useState("Agent tự chọn");
  const [sent, setSent] = useState<string[]>([]);

  const samples = [
    "Lên kế hoạch 4 bài SEO tháng này cho dự án Hobi, giao @content1 bài đầu tiên",
    "Tóm tắt tình hình dự án tuần này: xong gì, vướng gì, cần tôi quyết gì",
    "Lập báo cáo SEO tháng 12 gửi khách DUGARCO",
  ];

  function send() {
    if (!msg.trim()) return;
    setSent((s) => [msg.trim(), ...s]);
    setMsg("");
  }

  return (
    <div className="space-y-6">
      <button
        onClick={() => go("lo-trinh-setup")}
        className="flex w-full items-center gap-3 rounded-2xl border border-gold-200 bg-gold-50/70 px-4 py-3 text-left transition hover:border-gold-300 dark:border-gold-500/30 dark:bg-gold-500/10"
      >
        <Icon name="route" className="h-5 w-5 shrink-0 text-gold-600 dark:text-gold-400" />
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-medium text-gold-900 dark:text-gold-200">
            Lộ trình setup: <span className="tabular-nums">17%</span> · còn 5 việc
          </div>
          <div className="mt-1.5 max-w-sm">
            <Progress value={17} tone="amber" />
          </div>
        </div>
        <span className="hidden shrink-0 text-[13px] font-medium text-gold-700 dark:text-gold-300 sm:inline">
          Xem việc còn thiếu →
        </span>
      </button>

      <div>
        <div className="mb-6">
          <h1 className="flex flex-wrap items-center gap-2 text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-2xl">
            Hôm nay cần làm việc gì?
            <button
              onClick={onToggleExplain}
              aria-expanded={!!explain}
              aria-label="Giải thích trang này"
              className={`flex h-5 w-5 items-center justify-center rounded-full border text-[11px] font-semibold transition ${
                explain
                  ? "border-ask-300 bg-ask-50 text-ask-600 dark:border-ask-500/40 dark:bg-ask-500/10 dark:text-ask-300"
                  : "border-zinc-300 text-zinc-400 hover:border-zinc-400 hover:text-zinc-600 dark:border-zinc-600"
              }`}
            >
              i
            </button>
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
            Nhắn việc như nói với một đồng nghiệp. Ghi tên khách trong câu («Hobi: kiểm lỗi 404 website») là việc vào
            đúng dự án, đúng phòng.
          </p>
          {explain && (
            <div className="mt-3 rounded-xl border border-zinc-200 bg-white p-4 text-[13px] leading-relaxed text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
              <b className="text-zinc-900 dark:text-zinc-50">Trang này làm gì.</b> Ô chat là nơi giao việc cho agent —
              chọn dự án, model và agent rồi gửi. Bốn thẻ số bên dưới là việc đang chờ bạn. Phần «Các phòng» gom việc
              mở theo từng phòng chuyên môn của từng dự án; nhắn vào phòng là phòng mở lại, vẫn nhớ chuyện cũ.
            </div>
          )}
        </div>

        <Card pad={false} className="overflow-hidden">
          <textarea
            value={msg}
            onChange={(e) => setMsg(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={3}
            placeholder="Ví dụ: Lên kế hoạch 4 bài SEO tháng này cho dự án Hobi, giao cho @content1 bài đầu tiên."
            className="w-full resize-none bg-transparent px-5 pt-5 text-[15px] leading-relaxed text-zinc-800 outline-none placeholder:text-zinc-400 dark:text-zinc-100 dark:placeholder:text-zinc-600"
          />
          <div className="flex flex-wrap items-center gap-2 border-t border-zinc-100 px-3 py-2.5 dark:border-zinc-800">
            <button className="rounded-lg p-2 text-zinc-500 transition hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Thêm tệp">
              <Icon name="plus" />
            </button>
            <button className="rounded-lg p-2 text-zinc-500 transition hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Nói thay gõ">
              <Icon name="mic" />
            </button>
            <Select value={project} onChange={setProject} options={PROJECT_OPTIONS} />
            <Select value={model} onChange={setModel} options={["Model mặc định", "Opus 5.5", "Sonnet 5.5", "Haiku 5.5"]} />
            <Select value={agent} onChange={setAgent} options={AGENT_OPTIONS} className="hidden md:block" />
            <span className="ml-auto hidden items-center gap-1.5 rounded-lg bg-zinc-100 px-2.5 py-1.5 text-[12px] font-medium tabular-nums text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400 lg:inline-flex">
              <Icon name="clock" className="h-3.5 w-3.5" /> 5 giờ 41% · tuần 26%
            </span>
            <button
              onClick={send}
              disabled={!msg.trim()}
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-ask-600 px-3.5 py-2 text-[13px] font-medium text-white transition enabled:hover:bg-ask-700 disabled:cursor-not-allowed disabled:opacity-40 lg:ml-0"
            >
              <Icon name="send" className="h-3.5 w-3.5" /> Gửi
            </button>
          </div>
        </Card>

        <p className="mt-2 text-xs text-zinc-400 dark:text-zinc-500">
          Enter để gửi · Shift + Enter xuống dòng · / để xem lệnh · @ để nhắc đồng nghiệp hoặc chọn agent
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          {samples.map((s) => (
            <button
              key={s}
              onClick={() => setMsg(s)}
              className="rounded-full border border-zinc-200 px-3 py-1.5 text-[12px] text-zinc-600 transition hover:border-ask-300 hover:text-ask-700 dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-ask-500/40 dark:hover:text-ask-300"
            >
              {s.length > 58 ? s.slice(0, 58) + "…" : s}
            </button>
          ))}
        </div>

        {sent.length > 0 && (
          <Card className="mt-4">
            <SectionTitle title="Vừa giao" sub="Trợ lý đọc lại cho bạn và chờ bạn đồng ý trước khi tạo." />
            <ul className="space-y-2">
              {sent.map((s, i) => (
                <li key={i} className="flex items-start gap-2.5 rounded-xl bg-zinc-50 px-3 py-2.5 text-[13px] dark:bg-zinc-800/60">
                  <Icon name="spark" className="mt-0.5 h-4 w-4 shrink-0 text-ask-500" />
                  <span className="text-zinc-700 dark:text-zinc-200">{s}</span>
                  <Badge tone="violet" className="ml-auto shrink-0">AI đang chạy</Badge>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Agent đang làm" value={0} onClick={() => go("chat")} />
        <Stat label="Chat của bạn chờ trả lời" value={2} tone="red" onClick={() => go("chat-495")} />
        <Stat label="Chờ bạn duyệt" value={0} onClick={() => go("viec-cua-toi")} />
        <Stat label="Việc đã xong hôm nay" value={0} onClick={() => go("chat")} />
      </div>

      <div>
        <SectionTitle title="Các phòng" sub="Phòng đang ngủ — nhắn vào là mở lại, vẫn nhớ chuyện cũ." />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {HOME_ROOMS.map((r, i) => (
            <button
              key={i}
              onClick={() => go("bang-viec")}
              className="rounded-2xl border border-zinc-200/80 bg-white p-4 text-left transition hover:border-ask-300 hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-ask-500/40"
            >
              <div className="flex items-center gap-2">
                <span className="font-medium text-zinc-900 dark:text-zinc-50">{r.name}</span>
                <span className="h-1.5 w-1.5 rounded-full bg-zinc-300 dark:bg-zinc-600" />
                <span className="text-[11px] text-zinc-400">đang ngủ</span>
              </div>
              <div className="mt-0.5 text-[13px] text-zinc-500 dark:text-zinc-400">{r.project}</div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Badge tone={r.open ? "sky" : "zinc"}>{r.open} việc mở</Badge>
                {r.waiting > 0 && <Badge tone="amber">{r.waiting} chờ người</Badge>}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- Chat */

export function ChatView() {
  const [filter, setFilter] = useState("Mọi trạng thái");
  const [q, setQ] = useState("");
  const list = SESSIONS.filter(
    (s) => (filter === "Mọi trạng thái" || s.status === filter) && (s.title + s.excerpt).toLowerCase().includes(q.toLowerCase())
  );

  return (
    <div>
      <PageHead
        title="Chat"
        sub="Mọi cuộc chat với agent đều được lưu lại cho công ty, tìm lại được."
        right={
          <button className="inline-flex items-center gap-1.5 rounded-lg bg-ask-600 px-3.5 py-2 text-[13px] font-medium text-white transition hover:bg-ask-700">
            <Icon name="plus" className="h-3.5 w-3.5" /> Chat mới
          </button>
        }
      />

      <Card pad={false} className="mb-4 flex flex-wrap items-center gap-2 p-3">
        <Select value="Mọi dự án" onChange={() => {}} options={["Mọi dự án", ...PROJECT_OPTIONS.slice(1)]} />
        <Select
          value={filter}
          onChange={setFilter}
          options={["Mọi trạng thái", "Agent đang làm", "Chờ bạn", "Chờ duyệt", "Chờ máy agent", "Xong", "Lỗi"]}
        />
        <div className="relative min-w-[200px] flex-1">
          <Icon name="search" className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm trong tên và nội dung chat"
            className="w-full rounded-lg border border-zinc-200 bg-white py-1.5 pl-8 pr-3 text-[13px] outline-none transition focus:border-ask-400 focus:ring-2 focus:ring-ask-100 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:ring-ask-500/20"
          />
        </div>
      </Card>

      <div className="space-y-2.5">
        {list.map((s) => (
          <Card key={s.id} className="transition hover:border-zinc-300 dark:hover:border-zinc-700">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[12px] text-zinc-400">{s.id}</span>
              <span className="font-medium text-zinc-900 dark:text-zinc-50">{s.title}</span>
              <Badge tone="amber">{s.status}</Badge>
              <Badge>{s.project}</Badge>
              <span className="ml-auto text-[12px] tabular-nums text-zinc-400">{s.time}</span>
            </div>
            <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-zinc-500 dark:text-zinc-400">{s.excerpt}</p>
            <div className="mt-2 flex items-center gap-1.5 text-[12px] text-zinc-400">
              <Icon name="server" className="h-3.5 w-3.5" /> {s.machine}
            </div>
          </Card>
        ))}
        {list.length === 0 && <Empty text="Không có cuộc chat nào khớp bộ lọc." />}
      </div>

      <p className="mt-4 text-xs text-zinc-400 dark:text-zinc-500">
        Phiên được lưu toàn văn. Quản trị, Trưởng phòng SEO và CEO xem được phiên của mọi người; Account vận hành chỉ xem,
        góp ý và duyệt phiên của người cùng đội.
      </p>
    </div>
  );
}

/* --------------------------------------------------------- Việc của tôi */

export function MyTasksView() {
  const [tab, setTab] = useState("can_lam");
  const [done, setDone] = useState<string[]>([]);

  const groups: Record<string, { title: string; sub: string; items: typeof MY_TASKS }> = {
    can_duyet: { title: "Cần tôi duyệt", sub: "AI hoặc đồng nghiệp đã làm xong, đang chờ bạn xem và bấm Duyệt hoặc Trả về.", items: [] },
    can_lam: {
      title: "Cần tôi làm",
      sub: "Việc phải làm ngay: bị trả lại, bị lỗi, agent đang hỏi lại, việc được giao đã tới ngày. Trễ hạn đứng đầu.",
      items: MY_TASKS,
    },
    sap_lam: { title: "Tôi sắp làm", sub: "Việc đã giao cho bạn nhưng chưa tới ngày bắt đầu.", items: [] },
    cho_khac: { title: "Đang chờ người khác", sub: "Bạn đã gửi, đang chờ người khác duyệt. Chỉ để theo dõi.", items: [] },
  };
  const g = groups[tab];

  return (
    <div>
      <PageHead
        title="Việc của tôi"
        sub="Bạn có 16 việc cần duyệt hoặc cần làm ngay. Mọi việc liên quan tới bạn ở mọi dự án, chia theo nhóm."
      />
      <div className="mb-5">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { id: "can_duyet", label: "Cần tôi duyệt", count: 0 },
            { id: "can_lam", label: "Cần tôi làm", count: MY_TASKS.length },
            { id: "sap_lam", label: "Tôi sắp làm", count: 0 },
            { id: "cho_khac", label: "Đang chờ người khác", count: 0 },
          ]}
        />
      </div>

      <Card pad={false}>
        <div className="border-b border-zinc-100 px-5 py-4 dark:border-zinc-800">
          <h2 className="font-semibold text-zinc-900 dark:text-zinc-50">{g.title}</h2>
          <p className="mt-0.5 text-[13px] text-zinc-500 dark:text-zinc-400">{g.sub}</p>
        </div>
        {g.items.length === 0 ? (
          <div className="p-5">
            <Empty text="Không có việc nào." />
          </div>
        ) : (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {g.items.map((t) => {
              const isDone = done.includes(t.name + t.due);
              return (
                <li key={t.name + t.due} className="flex items-center gap-3 px-5 py-3">
                  <button
                    onClick={() =>
                      setDone((d) => (isDone ? d.filter((x) => x !== t.name + t.due) : [...d, t.name + t.due]))
                    }
                    aria-pressed={isDone}
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                      isDone
                        ? "border-emerald-500 bg-emerald-500 text-white"
                        : "border-zinc-300 hover:border-ask-400 dark:border-zinc-600"
                    }`}
                  >
                    {isDone && <Icon name="check" className="h-3 w-3" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className={`truncate text-[14px] ${isDone ? "text-zinc-400 line-through" : "text-zinc-800 dark:text-zinc-100"}`}>
                      {t.name}
                    </div>
                    <div className="mt-0.5 text-[12px] text-zinc-400">
                      Hạn {t.due} · {t.project}
                    </div>
                  </div>
                  <Badge tone={isDone ? "emerald" : "amber"}>{isDone ? "Xong" : "Chờ bạn"}</Badge>
                  <button className="hidden shrink-0 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[12px] font-medium text-zinc-600 transition hover:border-ask-300 hover:text-ask-700 dark:border-zinc-700 dark:text-zinc-300 sm:block">
                    Mở chat
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
