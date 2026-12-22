import React from "react";

/* ---------------------------------------------------------------- icons */

const PATHS = {
  home: <path d="M3 10.5 12 3l9 7.5M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5" />,
  chat: <path d="M21 12a8 8 0 0 1-8 8H7l-4 3 1.2-4.4A8 8 0 1 1 21 12Z" />,
  inbox: <path d="M3 13h5l1.5 3h5L16 13h5M3 13l2.6-7.3A2 2 0 0 1 7.5 4.4h9a2 2 0 0 1 1.9 1.3L21 13v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Z" />,
  folder: <path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h4.3l2 2.4h8.7A1.5 1.5 0 0 1 21 9.9v8.6a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5v-11Z" />,
  compass: <><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2.2 5.3-5.3 2.2 2.2-5.3 5.3-2.2Z" /></>,
  route: <path d="M6 20V9a3 3 0 0 1 3-3h6a3 3 0 0 0 3-3M6 20h12M6 20H4m14 0h2" />,
  bot: <><rect x="4" y="8" width="16" height="12" rx="3" /><path d="M12 8V4M9 14h.01M15 14h.01" /></>,
  spark: <path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z" />,
  server: <><rect x="3" y="4" width="18" height="7" rx="2" /><rect x="3" y="13" width="18" height="7" rx="2" /><path d="M7 7.5h.01M7 16.5h.01" /></>,
  book: <path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5v-15ZM5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3" />,
  logout: <path d="M14 20H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h8M17 15l4-3-4-3M21 12H10" />,
  bell: <path d="M18 9a6 6 0 1 0-12 0c0 5-2 6-2 6h16s-2-1-2-6M10.5 20a1.8 1.8 0 0 0 3 0" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" /></>,
  moon: <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z" />,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.6 9.3a2.5 2.5 0 1 1 3.3 2.4c-.6.2-.9.8-.9 1.4v.4M12 17h.01" /></>,
  bulb: <path d="M9 18h6M10 21h4M8.5 14a5.5 5.5 0 1 1 7 0c-.7.6-1 1.3-1 2H9.5c0-.7-.3-1.4-1-2Z" />,
  send: <path d="m4 12 16-8-6 16-2.5-6.2L4 12Z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>,
  chevron: <path d="m9 6 6 6-6 6" />,
  down: <path d="m6 9 6 6 6-6" />,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5V12l3 2" /></>,
  alert: <><path d="M12 8v5M12 16.5h.01" /><circle cx="12" cy="12" r="9" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></>,
  grid: <><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="16" rx="2" /><path d="M8 3v4m8-4v4M3.5 10h17" /></>,
  chart: <path d="M4 20V10m5 10V4m5 16v-7m5 7V8" />,
  doc: <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Zm0 0v5h5" />,
  users: <><circle cx="9" cy="8" r="3.2" /><path d="M3.5 20a5.5 5.5 0 0 1 11 0M17 20a5 5 0 0 0-3-4.6M16 5.2a3.2 3.2 0 0 1 0 5.6" /></>,
  flow: <><rect x="3" y="3.5" width="7" height="5" rx="1.5" /><rect x="14" y="15.5" width="7" height="5" rx="1.5" /><path d="M6.5 8.5V14a4 4 0 0 0 4 4H14" /></>,
  logo: <path d="M3 7h14M3 12h18M3 17h10" />,
};

/**
 * Tên icon phải là một khoá có thật trong PATHS.
 *
 * Trước đây `name` là `string`, nên gõ sai tên thì tsc im và màn hình vẽ icon
 * tài liệu — lỗi loại nhìn mãi không ra. Giờ gõ sai là tsc báo ngay.
 */
export type TenIcon = keyof typeof PATHS;

type IconProps = { name: TenIcon; className?: string };

export function Icon({ name, className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}

export const NAV_ICON: Record<string, string> = {
  "trang-chu": "home",
  chat: "chat",
  "viec-cua-toi": "inbox",
  "du-an": "folder",
  "ke-hoach": "calendar",
  "phong-lam-viec": "flow",
  "ho-so-du-an": "doc",
  "quan-ly-du-an": "chart",
  "bao-cao": "chart",
  "la-ban": "compass",
  "lo-trinh-setup": "route",
  agent: "bot",
  "kho-skill": "grid",
  "tu-dong": "clock",
  "day-skill": "spark",
  "may-agent": "server",
  "huong-dan": "book",
  kaizen: "bulb",
};

/* ------------------------------------------------------------- building */

export const TONE: Record<string, string> = {
  red: "bg-ember-50 text-ember-700 ring-ember-200 dark:bg-ember-500/10 dark:text-ember-300 dark:ring-ember-500/25",
  amber: "bg-gold-50 text-gold-800 ring-gold-200 dark:bg-gold-500/10 dark:text-gold-300 dark:ring-gold-500/25",
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/25",
  sky: "bg-ask-50 text-ask-700 ring-ask-200 dark:bg-ask-500/10 dark:text-ask-300 dark:ring-ask-500/25",
  violet: "bg-aqua-50 text-aqua-700 ring-aqua-200 dark:bg-aqua-500/10 dark:text-aqua-300 dark:ring-aqua-500/25",
  zinc: "bg-zinc-100 text-zinc-600 ring-zinc-200 dark:bg-zinc-500/10 dark:text-zinc-300 dark:ring-zinc-500/25",
};

export const BAR: Record<string, string> = {
  red: "bg-ember-500",
  amber: "bg-gold-400",
  emerald: "bg-emerald-500",
  sky: "bg-ask-500",
  violet: "bg-aqua-500",
  zinc: "bg-zinc-300 dark:bg-zinc-600",
};

export function Badge({
  children,
  tone = "zinc",
  className = "",
}: {
  children: React.ReactNode;
  tone?: string;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${TONE[tone] ?? TONE.zinc} ${className}`}
    >
      {children}
    </span>
  );
}

export function Card({
  children,
  className = "",
  pad = true,
}: {
  children: React.ReactNode;
  className?: string;
  pad?: boolean;
}) {
  return (
    <section
      className={`rounded-2xl border border-zinc-200/80 bg-white shadow-[0_1px_2px_rgba(16,24,40,.04)] dark:border-zinc-800 dark:bg-zinc-900 ${pad ? "p-5" : ""} ${className}`}
    >
      {children}
    </section>
  );
}

export function SectionTitle({
  title,
  sub,
  right,
}: {
  title: string;
  sub?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">{title}</h2>
        {sub && <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function PageHead({
  title,
  sub,
  right,
}: {
  title: string;
  sub?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-2xl">{title}</h1>
        {sub && <p className="mt-1 max-w-2xl text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function Stat({
  label,
  value,
  hint,
  tone,
  active,
  onClick,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: string;
  active?: boolean;
  onClick?: () => void;
}) {
  const Comp: any = onClick ? "button" : "div";
  return (
    <Comp
      onClick={onClick}
      className={`rounded-2xl border p-4 text-left transition ${
        active
          ? "border-ask-300 bg-ask-50/60 dark:border-ask-500/40 dark:bg-ask-500/10"
          : "border-zinc-200/80 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
      } ${onClick ? "cursor-pointer" : ""}`}
    >
      <div className="text-[13px] font-medium text-zinc-500 dark:text-zinc-400">{label}</div>
      <div
        className={`mt-1 text-2xl font-semibold tabular-nums tracking-tight ${
          tone === "red" ? "text-ember-600 dark:text-ember-400" : "text-zinc-900 dark:text-zinc-50"
        }`}
      >
        {value}
      </div>
      {hint && <div className="mt-1 text-xs text-zinc-400 dark:text-zinc-500">{hint}</div>}
    </Comp>
  );
}

export function Progress({ value, tone = "red" }: { value: number; tone?: string }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
      <div
        className={`h-full rounded-full transition-all duration-500 ${BAR[tone] ?? BAR.red}`}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

export function Tabs({
  items,
  value,
  onChange,
}: {
  items: { id: string; label: string; count?: number | string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="tablist">
      {items.map((t) => {
        const on = t.id === value;
        return (
          <button
            key={t.id}
            role="tab"
            aria-selected={on}
            onClick={() => onChange(t.id)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium transition ${
              on
                ? "bg-ask-600 text-white"
                : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
            }`}
          >
            {t.label}
            {t.count !== undefined && (
              <span className={`tabular-nums ${on ? "opacity-70" : "text-zinc-400 dark:text-zinc-500"}`}>{t.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex items-center gap-2 text-[13px] text-zinc-500 dark:text-zinc-400">
      <span className="hidden sm:inline">{label}</span>
      {children}
    </label>
  );
}

export function Select({
  value,
  onChange,
  options,
  className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
  className?: string;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[13px] text-zinc-700 outline-none transition focus:border-ask-400 focus:ring-2 focus:ring-ask-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:focus:ring-ask-500/20 ${className}`}
    >
      {options.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );
}

export function Empty({ text }: { text: string }) {
  return (
    <div className="rounded-xl border border-dashed border-zinc-200 px-4 py-8 text-center text-sm text-zinc-400 dark:border-zinc-800 dark:text-zinc-500">
      {text}
    </div>
  );
}

export function Th({ children, className = "" }: { children?: React.ReactNode; className?: string }) {
  return (
    <th
      className={`whitespace-nowrap border-b border-zinc-200 px-3 py-2.5 text-left text-[12px] font-semibold uppercase tracking-wide text-zinc-500 dark:border-zinc-800 dark:text-zinc-400 ${className}`}
    >
      {children}
    </th>
  );
}

export function Td({ children, className = "" }: { children?: React.ReactNode; className?: string }) {
  return (
    <td className={`border-b border-zinc-100 px-3 py-2.5 align-top text-[13px] dark:border-zinc-800/70 ${className}`}>
      {children}
    </td>
  );
}
