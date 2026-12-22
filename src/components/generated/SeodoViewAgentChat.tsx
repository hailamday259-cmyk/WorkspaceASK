import { useState } from "react";
import { Badge, Card, Icon } from "./seodoUi";
import { CHAT_THREAD, type ChatBlock } from "./seodoNav";

/** Màn chat với Agent — khớp /phien/{id} của SEODO Workflow. */
export function AgentChatView() {
  const [thread, setThread] = useState<ChatBlock[]>(CHAT_THREAD);
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState<number[]>([]);
  const [taught, setTaught] = useState<number[]>([]);

  function send() {
    const t = draft.trim();
    if (!t) return;
    setThread((x) => [
      ...x,
      { kind: "user", who: "Người dùng thử", text: t, time: "hôm nay" },
      {
        kind: "agent",
        model: "Sonnet 5.5",
        time: "hôm nay",
        paras: ["Em đã nhận yêu cầu và đang đọc hồ sơ dự án. Em sẽ đọc lại cho anh trước khi tạo hay sửa bất kỳ việc nào."],
      },
    ]);
    setDraft("");
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* đường dẫn + máy chạy */}
      <nav className="mb-2 flex flex-wrap items-center gap-1.5 text-[12.5px] text-zinc-500 dark:text-zinc-400">
        <span>ASK Group Workspace</span>
        <Icon name="chevron" className="h-3 w-3 text-zinc-300" />
        <span className="text-zinc-700 dark:text-zinc-200">Dự án A · SEO</span>
        <Icon name="chevron" className="h-3 w-3 text-zinc-300" />
        <span className="text-zinc-700 dark:text-zinc-200">Offpage</span>
        <Badge tone="red">Giao việc</Badge>
        <Icon name="chevron" className="h-3 w-3 text-zinc-300" />
        <span className="font-mono">#495</span>
      </nav>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-[12px] text-zinc-500 dark:text-zinc-400">
        <Icon name="server" className="h-3.5 w-3.5" />
        <span>Máy chạy:</span>
        <span className="font-medium text-zinc-800 dark:text-zinc-100">Máy agent VPS</span>
        <span className="text-zinc-300">·</span>
        <span className="underline decoration-dotted underline-offset-2">Máy agent</span>
      </div>

      <Card pad={false} className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {/* tiêu đề phiên */}
        <header className="flex flex-wrap items-center gap-2 border-b border-zinc-100 px-4 py-3 dark:border-zinc-800">
          <h1 className="min-w-0 flex-1 truncate text-[15px] font-semibold text-zinc-900 dark:text-zinc-50">
            # KẾ HOẠCH CÔNG VIỆC TUẦN — 4 DỰ ÁN SEO
          </h1>
          <Badge tone="amber">Chờ bạn</Badge>
          <button className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[12px] font-medium text-zinc-600 transition hover:border-zinc-300 dark:border-zinc-700 dark:text-zinc-300">
            <Icon name="doc" className="h-3.5 w-3.5" /> Tệp
          </button>
          <button className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[12px] font-medium text-zinc-600 transition hover:border-zinc-300 dark:border-zinc-700 dark:text-zinc-300">
            <Icon name="search" className="h-3.5 w-3.5" /> Tin của tôi · Tìm
          </button>
          <button
            className="rounded-lg border border-zinc-200 p-1.5 text-zinc-500 transition hover:border-zinc-300 dark:border-zinc-700"
            aria-label="Môi trường, kết nối, kết quả của chat"
          >
            <Icon name="menu" className="h-3.5 w-3.5" />
          </button>
        </header>

        {/* dòng tin */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {thread.map((b, i) => {
            if (b.kind === "user")
              return (
                <div key={i} className="ml-auto max-w-[78%] rounded-2xl rounded-br-md bg-zinc-900 px-4 py-2.5 text-white dark:bg-zinc-100 dark:text-zinc-900">
                  <div className="text-[11px] opacity-60">{b.who}</div>
                  <p className="mt-0.5 whitespace-pre-wrap text-[13.5px] leading-relaxed">{b.text}</p>
                  <div className="mt-1 text-[10.5px] opacity-50">{b.time}</div>
                </div>
              );

            if (b.kind === "tools") {
              const isOpen = open.includes(i);
              const hasErr = b.items.some((x) => x.error);
              return (
                <div key={i} className="max-w-[86%] overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-800/40">
                  <button
                    onClick={() => setOpen((o) => (isOpen ? o.filter((x) => x !== i) : [...o, i]))}
                    aria-expanded={isOpen}
                    className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-[12.5px] font-medium text-zinc-600 transition hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    <Icon name="flow" className="h-3.5 w-3.5 text-zinc-400" />
                    {b.title}
                    {hasErr && <span className="h-1.5 w-1.5 rounded-full bg-ember-500" />}
                    <Icon name="down" className={`ml-auto h-3.5 w-3.5 transition ${isOpen ? "" : "-rotate-90"}`} />
                  </button>
                  {isOpen && (
                    <ul className="space-y-1 border-t border-zinc-200 px-3.5 py-2 dark:border-zinc-800">
                      {b.items.map((it, k) => (
                        <li key={k} className="flex items-start gap-2 text-[12px]">
                          <Icon
                            name={it.error ? "alert" : "check"}
                            className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${it.error ? "text-ember-500" : "text-emerald-500"}`}
                          />
                          <span className="min-w-0">
                            <span className="text-zinc-700 dark:text-zinc-200">{it.name}</span>
                            {it.detail && <span className="text-zinc-400"> · {it.detail}</span>}
                            {it.error && <span className="block text-zinc-400">· không được: {it.error}</span>}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            }

            if (b.kind === "event")
              return (
                <div key={i} className="flex max-w-[86%] items-center gap-2.5 rounded-xl border border-dashed border-zinc-200 px-3.5 py-2 text-[12.5px] dark:border-zinc-800">
                  <Icon name="check" className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  <span className="min-w-0 flex-1 text-zinc-600 dark:text-zinc-300">{b.text}</span>
                  <span className="shrink-0 text-[11px] text-zinc-400">{b.time}</span>
                  <button className="shrink-0 text-[11.5px] font-medium text-ask-600 underline-offset-2 hover:underline dark:text-ask-400">
                    Xem trên bảng công việc
                  </button>
                </div>
              );

            if (b.kind === "assign")
              return (
                <div key={i} className="flex max-w-[86%] items-start gap-2.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-3 dark:border-zinc-800 dark:bg-zinc-900">
                  <Icon name="inbox" className="mt-0.5 h-4 w-4 shrink-0 text-ember-500" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[12.5px] leading-relaxed text-zinc-700 dark:text-zinc-200">{b.text}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button className="rounded-lg border border-zinc-200 px-2.5 py-1 text-[11.5px] font-medium text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">
                        Xem trên bảng công việc
                      </button>
                      <button className="rounded-lg border border-zinc-200 px-2.5 py-1 text-[11.5px] font-medium text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">
                        Chat của việc
                      </button>
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] text-zinc-400">{b.time}</span>
                </div>
              );

            // agent
            const isTaught = taught.includes(i);
            return (
              <div key={i} className="max-w-[86%] rounded-2xl rounded-bl-md border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                  <Icon name="bot" className="h-3.5 w-3.5" />
                  <span className="font-medium text-zinc-500 dark:text-zinc-400">{b.model}</span>
                  <span>· {b.time}</span>
                </div>
                {b.label && (
                  <div className="mt-1.5">
                    <Badge tone="amber">{b.label}</Badge>
                  </div>
                )}
                <div className="mt-1.5 space-y-2">
                  {b.paras.map((p, k) => (
                    <p key={k} className="text-[13.5px] leading-relaxed text-zinc-700 dark:text-zinc-200">
                      {p}
                    </p>
                  ))}
                </div>
                {b.table && (
                  <div className="mt-2.5 overflow-x-auto">
                    <table className="w-full min-w-[380px] text-[12px]">
                      <thead>
                        <tr>
                          {b.table.head.map((h) => (
                            <th key={h} className="border-b border-zinc-200 px-2 py-1.5 text-left font-semibold text-zinc-500 dark:border-zinc-700">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {b.table.rows.map((r, k) => (
                          <tr key={k}>
                            {r.map((c, j) => (
                              <td key={j} className="border-b border-zinc-100 px-2 py-1.5 text-zinc-600 dark:border-zinc-800 dark:text-zinc-300">
                                {c}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <div className="mt-2.5 flex items-center gap-2 border-t border-zinc-100 pt-2 dark:border-zinc-800">
                  <span className="text-[11px] text-zinc-400">{b.time}</span>
                  <button
                    onClick={() => setTaught((t) => (isTaught ? t.filter((x) => x !== i) : [...t, i]))}
                    className={`ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11.5px] font-medium transition ${
                      isTaught
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                        : "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    }`}
                  >
                    <Icon name="spark" className="h-3.5 w-3.5" />
                    {isTaught ? "Đã gửi vào hàng chờ" : "Dạy agent"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* ô nhập */}
        <footer className="border-t border-zinc-100 p-3 dark:border-zinc-800">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={2}
            placeholder="Nhắn cho Sonnet 5.5 · / xem lệnh · @ nhắc đồng nghiệp"
            className="w-full resize-none rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-[13.5px] outline-none transition focus:border-ask-400 focus:ring-2 focus:ring-ask-100 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:ring-ask-500/20"
          />
          <div className="mt-2 flex items-center gap-1.5">
            <button className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Thêm tệp">
              <Icon name="plus" />
            </button>
            <button className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Nói thay gõ">
              <Icon name="mic" />
            </button>
            <button className="rounded-lg px-2 py-1.5 text-[13px] text-zinc-400 transition hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Thêm tuỳ chọn">
              •••
            </button>
            <button
              onClick={send}
              disabled={!draft.trim()}
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-ask-600 px-3.5 py-2 text-[13px] font-medium text-white transition enabled:hover:bg-ask-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Icon name="send" className="h-3.5 w-3.5" /> Gửi
            </button>
          </div>
        </footer>
      </Card>
    </div>
  );
}
