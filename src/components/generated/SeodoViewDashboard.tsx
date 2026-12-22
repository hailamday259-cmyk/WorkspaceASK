import { useMemo, useState } from "react";
import { Badge, Card, Icon, PageHead, Progress, Tabs, Td, Th } from "./seodoUi";
import { DASH_BUCKETS, DASH_MILESTONES, DASH_PROJECTS, DASH_STATS, DASH_TODO } from "./seodoNav";
import { useAuth } from "../../lib/auth";
import { useDuAn, useKpiKemSo, useNguoi } from "../../hooks/useDuLieu";
import { DangTai, Loi } from "../TrangThai";
import {
  duAnChamTienDo, duAnThanhBangKpi, nhomTheoMucDat, trungViMucDat,
} from "../../lib/ganDuLieu";

const BUCKET_BG: Record<string, string> = {
  emerald: "bg-emerald-500",
  sky: "bg-ask-500",
  amber: "bg-gold-400",
  red: "bg-ember-500",
  zinc: "bg-zinc-200 dark:bg-zinc-700",
};
const DOT: Record<string, string> = {
  emerald: "bg-emerald-500",
  sky: "bg-ask-500",
  amber: "bg-gold-400",
  red: "bg-ember-500",
  zinc: "bg-zinc-300 dark:bg-zinc-600",
};

function pctTone(v: number | null) {
  if (v === null) return "zinc";
  if (v >= 110) return "emerald";
  if (v >= 100) return "sky";
  if (v >= 80) return "amber";
  return "red";
}

/** Dashboard — khớp Quản trị mục tiêu › Tổng quan & đánh giá. */
export function DashboardView() {
  const [tab, setTab] = useState("tong-quan");
  const [bucket, setBucket] = useState<string | null>(null);

  const { demo } = useAuth();
  const rDuAn = useDuAn();
  const rNguoi = useNguoi();
  const rKpi = useKpiKemSo();

  const now = new Date();
  const homNay = now.toISOString().slice(0, 10);
  const nhanThang = `Tháng ${now.getMonth() + 1}/${now.getFullYear()}`;

  const duAnKpi = useMemo(
    () =>
      demo
        ? DASH_PROJECTS
        : duAnThanhBangKpi(rDuAn.duLieu ?? [], rKpi.duLieu?.kpi ?? [], rKpi.duLieu?.thucTe ?? [],
            rNguoi.duLieu ?? [], homNay),
    [demo, rDuAn.duLieu, rKpi.duLieu, rNguoi.duLieu, homNay],
  );

  // Mọi con số dưới đây TÍNH RA từ bảng trên, không còn là hằng số chép tay.
  const buckets = useMemo(() => {
    if (demo) return DASH_BUCKETS;
    const n = nhomTheoMucDat(duAnKpi);
    const t = duAnKpi.length || 1;
    const pc = (x: number) => `${Math.round((x / t) * 100)}%`;
    return [
      { n: n.vuot, label: "Vượt mục tiêu", hint: `≥ 110% · ${pc(n.vuot)}`, tone: "emerald" },
      { n: n.dung, label: "Đúng mục tiêu", hint: `100–109% · ${pc(n.dung)}`, tone: "sky" },
      { n: n.gan, label: "Gần đạt", hint: `80–99% · ${pc(n.gan)}`, tone: "amber" },
      { n: n.chua, label: "Chưa đạt", hint: `< 80% · ${pc(n.chua)}`, tone: "red" },
      { n: n.chuaCoSo, label: "Chưa có số", hint: `chưa nhập thực tế · ${pc(n.chuaCoSo)}`, tone: "zinc" },
    ];
  }, [demo, duAnKpi]);

  const stats = useMemo(() => {
    if (demo) return DASH_STATS;
    const coSo = duAnKpi.filter((p) => p.month !== null);
    const datHoacVuot = coSo.filter((p) => (p.month ?? 0) >= 100).length;
    const cuoi = duAnKpi.map((p) => p.final).filter((x): x is number => x !== null);
    const tv = trungViMucDat(duAnKpi);
    const cham = duAnChamTienDo(duAnKpi).length;
    return [
      { label: "Mức đạt trung vị", value: tv === null ? "—" : String(tv), unit: tv === null ? "" : "%",
        hint: `${coSo.length}/${duAnKpi.length} dự án có số`, tone: "emerald" },
      { label: "Đạt hoặc vượt", value: String(datHoacVuot), unit: `/${coSo.length}`,
        hint: "số dự án đạt / số có số", tone: "emerald" },
      { label: "KPI cuối hợp đồng", value: cuoi.length ? String(Math.round(cuoi.reduce((a, b) => a + b, 0) / cuoi.length)) : "—",
        unit: cuoi.length ? "%" : "", hint: "trung bình % đạt so với KPI cuối", tone: "emerald" },
      { label: "Chậm so với thời gian", value: String(cham), unit: "",
        hint: "% KPI cuối thấp hơn % thời gian hợp đồng đã qua hơn 10 điểm", tone: "red" },
    ];
  }, [demo, duAnKpi]);

  const todo = useMemo(
    () =>
      demo
        ? DASH_TODO
        : duAnChamTienDo(duAnKpi).map((p) => ({
            name: p.name, pic: p.pic,
            why: `Chậm so với thời gian: KPI cuối ${p.final}% khi đã qua ${p.elapsed}% hợp đồng`,
          })),
    [demo, duAnKpi],
  );

  const milestones = useMemo(
    () =>
      demo
        ? DASH_MILESTONES
        : duAnKpi
            .filter((p) => p.due)
            .map((p) => ({ due: p.due, name: p.name, phase: `${p.phase} · ${p.date}`.trim(),
              pct: p.month ?? 0, pic: p.pic, late: p.late })),
    [demo, duAnKpi],
  );

  const total = buckets.reduce((s, b) => s + b.n, 0);

  const rows = useMemo(() => {
    if (!bucket) return duAnKpi;
    return duAnKpi.filter((p) => {
      const t = pctTone(p.month);
      if (bucket === "Chưa có số") return p.month === null;
      if (bucket === "Vượt mục tiêu") return t === "emerald";
      if (bucket === "Đúng mục tiêu") return t === "sky";
      if (bucket === "Gần đạt") return t === "amber";
      if (bucket === "Chưa đạt") return t === "red" && p.month !== null;
      return true;
    });
  }, [bucket, duAnKpi]);

  return (
    <div>
      <div className="mb-4 flex gap-1 overflow-x-auto border-b border-zinc-200 dark:border-zinc-800">
        {["Quản trị mục tiêu", "Bảng cập nhật", "Tổng quan & đánh giá"].map((t, i) => (
          <span
            key={t}
            className={`shrink-0 border-b-2 px-3 py-2 text-[13px] font-medium ${
              i === 2 ? "border-ask-600 text-ask-700 dark:text-ask-400" : "border-transparent text-zinc-500"
            }`}
          >
            {t}
          </span>
        ))}
      </div>

      <p className="mb-1 text-[12.5px] font-medium text-ask-600 dark:text-ask-400">{nhanThang} · hôm nay {now.toLocaleDateString("vi-VN")}</p>
      <PageHead
        title="Dự án của tôi"
        sub="Tình trạng dự án, nhân sự, việc cần xử lý và các mốc nghiệm thu sắp tới."
        right={
          <button className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-2 text-[13px] font-medium text-zinc-600 transition hover:border-zinc-300 dark:border-zinc-700 dark:text-zinc-300">
            <Icon name="doc" className="h-3.5 w-3.5" /> Xuất CSV
          </button>
        }
      />

      {(rDuAn.loi ?? rKpi.loi ?? rNguoi.loi) && <Loi loi={(rDuAn.loi ?? rKpi.loi ?? rNguoi.loi)!} />}
      {!demo && (rDuAn.dangTai || rKpi.dangTai) && <DangTai />}

      <div className="mb-5">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { id: "tong-quan", label: "Tổng quan dự án" },
            { id: "danh-gia", label: "Đánh giá dự án" },
          ]}
        />
      </div>

      {tab === "danh-gia" ? (
        <Card>
          <h2 className="font-semibold text-zinc-900 dark:text-zinc-50">Đánh giá dự án</h2>
          <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
            Dự báo đạt KPI cuối theo đà tăng các tháng đã có số. Chọn một dự án ở bảng Tổng quan để xem đường dự báo.
          </p>
        </Card>
      ) : (
        <div className="space-y-5">
          {/* tình trạng */}
          <Card>
            <h2 className="font-semibold text-zinc-900 dark:text-zinc-50">Tình trạng dự án · {nhanThang}</h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
              Mức đạt = trung bình (thực tế ÷ mục tiêu tháng) các KPI trong kỳ; dự án chưa có số kỳ này lấy số thực tế
              mới nhất so với mục tiêu tháng hiện tại.
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {stats.map((s) => (
                <div key={s.label}>
                  <div className="text-[12.5px] font-medium text-zinc-500 dark:text-zinc-400">{s.label}</div>
                  <div className="mt-0.5 flex items-baseline gap-0.5">
                    <span
                      className={`text-[28px] font-semibold tabular-nums leading-none tracking-tight ${
                        s.tone === "red" ? "text-ember-600 dark:text-ember-400" : "text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      {s.value}
                    </span>
                    <span className="text-[13px] text-zinc-400">{s.unit}</span>
                  </div>
                  <div className="mt-1 text-[11.5px] leading-snug text-zinc-400">{s.hint}</div>
                </div>
              ))}
            </div>

            {/* thanh phân bố */}
            <div className="mt-5 flex h-6 w-full overflow-hidden rounded-lg">
              {buckets.filter((b) => b.n > 0).map((b) => (
                <button
                  key={b.label}
                  onClick={() => setBucket(bucket === b.label ? null : b.label)}
                  style={{ width: `${(b.n / total) * 100}%` }}
                  title={`${b.label}: ${b.n}`}
                  className={`flex items-center justify-center text-[11px] font-semibold text-white transition hover:opacity-90 ${BUCKET_BG[b.tone]} ${
                    b.tone === "zinc" ? "!text-zinc-600 dark:!text-zinc-300" : ""
                  }`}
                >
                  {b.n}
                </button>
              ))}
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {buckets.map((b) => {
                const on = bucket === b.label;
                return (
                  <button
                    key={b.label}
                    onClick={() => setBucket(on ? null : b.label)}
                    className={`rounded-xl border px-3 py-2.5 text-left transition ${
                      on
                        ? "border-ask-300 bg-ask-50/60 dark:border-ask-500/40 dark:bg-ask-500/10"
                        : "border-zinc-200 hover:border-zinc-300 dark:border-zinc-800"
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className={`h-2 w-2 rounded-full ${DOT[b.tone]}`} />
                      <span className="text-[17px] font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">{b.n}</span>
                    </div>
                    <div className="mt-0.5 text-[12.5px] font-medium text-zinc-700 dark:text-zinc-200">{b.label}</div>
                    <div className="text-[11px] text-zinc-400">{b.hint}</div>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* bảng dự án */}
          <Card pad={false}>
            <div className="flex flex-wrap items-center gap-2 px-5 py-4">
              <h2 className="font-semibold text-zinc-900 dark:text-zinc-50">Tất cả dự án</h2>
              <span className="text-[12.5px] text-zinc-400">
                {rows.length} dự án · sắp theo mức đạt giảm dần
              </span>
              {bucket && (
                <button
                  onClick={() => setBucket(null)}
                  className="ml-auto rounded-lg border border-zinc-200 px-2.5 py-1 text-[12px] text-zinc-500 transition hover:border-ask-300 hover:text-ask-600 dark:border-zinc-700"
                >
                  Bỏ lọc «{bucket}»
                </button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px]">
                <thead>
                  <tr>
                    <Th>Dự án</Th>
                    <Th>Nhân sự</Th>
                    <Th>Loại</Th>
                    <Th>Mức đạt tháng</Th>
                    <Th>% KPI cuối</Th>
                    <Th>Thời gian đã qua</Th>
                    <Th>Mốc gần nhất</Th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((p, iR) => (
                    <tr key={`${iR}-${p.name}`} className="transition hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                      <Td>
                        <div className="font-medium text-zinc-900 dark:text-zinc-50">{p.name}</div>
                        <div className="font-mono text-[11px] text-zinc-400">{p.contract}</div>
                      </Td>
                      <Td className="whitespace-nowrap text-zinc-600 dark:text-zinc-300">{p.pic}</Td>
                      <Td>
                        <Badge tone={p.kind === "Đẩy" ? "sky" : "zinc"}>{p.kind}</Badge>
                      </Td>
                      <Td>
                        {p.month === null ? (
                          <Badge>chưa có</Badge>
                        ) : (
                          <Badge tone={pctTone(p.month)}>{p.month}%</Badge>
                        )}
                      </Td>
                      <Td>
                        {p.final === null ? (
                          <span className="text-zinc-300">—</span>
                        ) : (
                          <div className="flex items-center gap-2">
                            <div className="w-20">
                              <Progress value={Math.min(100, p.final)} tone={pctTone(p.final)} />
                            </div>
                            <span className="tabular-nums text-zinc-600 dark:text-zinc-300">{p.final}%</span>
                          </div>
                        )}
                      </Td>
                      <Td>
                        {p.elapsed === null ? (
                          <span className="text-zinc-300">—</span>
                        ) : (
                          <div>
                            <div className="flex items-center gap-2">
                              <div className="w-20">
                                <Progress value={p.elapsed} tone="amber" />
                              </div>
                              <span className="tabular-nums text-zinc-600 dark:text-zinc-300">{p.elapsed}%</span>
                            </div>
                            <div className="mt-0.5 text-[11px] text-zinc-400">{p.elapsedLabel}</div>
                          </div>
                        )}
                      </Td>
                      <Td>
                        {p.phase ? (
                          <div>
                            <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                              {p.phase}
                            </span>{" "}
                            <span className="tabular-nums text-zinc-600 dark:text-zinc-300">{p.date}</span>
                            <div className={`text-[11px] ${p.late ? "text-ember-600 dark:text-ember-400" : "text-zinc-400"}`}>
                              {p.due}
                            </div>
                          </div>
                        ) : (
                          <span className="text-zinc-300">—</span>
                        )}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <h2 className="flex items-center gap-2 font-semibold text-zinc-900 dark:text-zinc-50">
                <Icon name="spark" className="h-4 w-4 text-emerald-500" />
                Có thể đẩy sớm
                <Badge tone="emerald">1 dự án</Badge>
              </h2>
              <p className="mt-1 text-[12.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                Dự báo đạt KPI cuối trước hạn (ngoại suy theo đà tăng các tháng đã có số, cần ít nhất 2 điểm) hoặc đã
                đạt mốc giai đoạn trước hạn.
              </p>
              <button className="mt-3 inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[13px] font-medium text-emerald-800 transition hover:border-emerald-300 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300">
                Dự án E <span className="font-normal opacity-70">dự báo 12/2026</span>
              </button>
            </Card>

            <Card>
              <h2 className="flex items-center gap-2 font-semibold text-zinc-900 dark:text-zinc-50">
                <Icon name="alert" className="h-4 w-4 text-gold-500" />
                Cần xử lý
                <Badge tone="amber">2 việc</Badge>
              </h2>
              <ul className="mt-3 space-y-2">
                {todo.map((t, iT) => (
                  <li key={`${iT}-${t.name}`} className="rounded-xl border border-zinc-200 px-3.5 py-2.5 dark:border-zinc-800">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-zinc-900 dark:text-zinc-50">{t.name}</span>
                      <span className="ml-auto text-[11.5px] text-zinc-400">{t.pic}</span>
                    </div>
                    <p className="mt-0.5 text-[12.5px] text-zinc-500 dark:text-zinc-400">{t.why}</p>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          <Card>
            <h2 className="flex flex-wrap items-center gap-2 font-semibold text-zinc-900 dark:text-zinc-50">
              <Icon name="calendar" className="h-4 w-4 text-zinc-400" />
              Mốc nghiệm thu sắp tới / quá hạn
              <span className="text-[12px] font-normal text-zinc-400">30 ngày tới hoặc đã trễ · 5</span>
            </h2>
            <ul className="mt-3 divide-y divide-zinc-100 dark:divide-zinc-800">
              {milestones.map((m, iM) => (
                <li key={`${iM}-${m.name}`} className="flex flex-wrap items-center gap-2.5 py-2.5">
                  <span
                    className={`w-24 shrink-0 text-[12px] font-medium ${
                      m.late ? "text-ember-600 dark:text-ember-400" : "text-emerald-600 dark:text-emerald-400"
                    }`}
                  >
                    {m.due}
                  </span>
                  <span className="font-medium text-zinc-900 dark:text-zinc-50">{m.name}</span>
                  <span className="text-[12px] text-zinc-400">{m.phase}</span>
                  <Badge tone={pctTone(m.pct)}>{m.pct}%</Badge>
                  <span className="ml-auto text-[11.5px] text-zinc-400">{m.pic}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </div>
  );
}
