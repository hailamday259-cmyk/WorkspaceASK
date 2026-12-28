import { useEffect, useMemo, useState } from "react";
import { Badge, Card, Empty, Icon, PageHead, Progress, SectionTitle, Select, Stat, Tabs, Td, Th, type TenIcon } from "./seodoUi";
import { KPIS, KPI_ROWS, TASKS, TASK_STATUSES } from "./seodoData";
import { quyen, useAuth } from "../../lib/auth";
import {
  useAgent, useAgentDuAn, useChuan, useDinhMuc, useDuAn, useKhachHang,
  useKpiKemSo, useNguoi, useViec,
} from "../../hooks/useDuLieu";
import { useThamSoHash } from "../../hooks/useHash";
import { duongDan } from "../../lib/diaChi";
import { daNoiKhach, duAnChuaCoKhach, tenKhachCuaDuAn } from "../../lib/duAnMoi";
import { HopThemDuAn } from "../ThemDuAn";
import * as Q from "../../lib/queries";
import { HopXoa, type DongHauQua } from "../HopXoa";
import { loiDocDuoc } from "../../lib/loiHam";
import { demViec, khoangViec, kpiThanhDong, kpiThanhThe, nguoiTrongViec, ngayCuaCot, soNgayTrongThang, thangTrongKhoang, TOI_DA_NGAY, viecThanhTask } from "../../lib/ganDuLieu";
import type { TaskHinh } from "../../lib/ganDuLieu";
import type { Agent } from "../../lib/database.types";
import { ChuaNoi, DangTai, Loi } from "../TrangThai";
import { NutChayAI, ONhoChon } from "../NutChayAI";
import { ChayNhieuViec } from "../ChayNhieuViec";
import { chayDuoc } from "../../lib/chayDuoc";
import { tomTatViec } from "../../lib/tomTatViec";
import { gopAgent } from "../../lib/agentDuAn";
import {
  locPhong, phongCuaDuAn, theLoc, theViec, viecCuaPhong, viecKhongPhong,
  type BoLoc,
} from "../../lib/phongSeo";

/** Hôm nay, dạng YYYY-MM-DD — cùng dạng với cột han trong CSDL. */
const HOM_NAY = new Date().toISOString().slice(0, 10);

type Go = (id: string) => void;

function ngayVN(d: string) {
  const [y, m, g] = d.split("-");
  return `${g}/${m}/${y}`;
}

/** "tháng 5/12" — đã qua mấy tháng trên tổng số tháng hợp đồng. */
function thangHopDong(batDau: string | null, ketThuc: string | null): string {
  if (!batDau || !ketThuc) return "—";
  const bd = new Date(batDau), kt = new Date(ketThuc), hn = new Date();
  const thang = (a: Date, b: Date) =>
    (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  const tong = Math.max(1, thang(bd, kt));
  const qua = Math.min(tong, Math.max(0, thang(bd, hn)) + 1);
  return `${qua}/${tong}`;
}

const STATUS_TONE: Record<string, string> = Object.fromEntries(TASK_STATUSES.map((s) => [s.id, s.tone]));
const STATUS_LABEL: Record<string, string> = Object.fromEntries(TASK_STATUSES.map((s) => [s.id, s.label]));

/* ------------------------------------------------------ Danh sách dự án */

const ROWS = [
  { health: "Ổn · 120", name: "Dự án D · GEO", code: "kh0007", kind: "Đẩy", pic: "Người phụ trách C", month: "11/15", kpi: "KPI 4.1 · TOP 1-2 bộ từ khoá thương hiệu", kpiPct: 100, done: 3, total: 25, late: 9, approve: 2, report: "28/12/2026" },
  { health: "Ổn · 104", name: "DA-B", code: "kh0085", kind: "Đẩy", pic: "Người phụ trách B", month: "6/12", kpi: "GĐ2 · Organic traffic", kpiPct: 48, done: 7, total: 31, late: 2, approve: 1, report: "30/12/2026" },
  { health: "Rủi ro · 88", name: "DA-A", code: "kh0055", kind: "Duy trì", pic: "Người phụ trách A", month: "11/12", kpi: "TOP 1-5 bộ từ khoá cam kết", kpiPct: 87, done: 4, total: 12, late: 3, approve: 0, report: "23/12/2026" },
  { health: "Ổn · 96", name: "DA-C", code: "kh0075", kind: "Duy trì", pic: "Người phụ trách A", month: "9/12", kpi: "TOP 1-7 bộ từ khoá cam kết", kpiPct: 85, done: 5, total: 14, late: 1, approve: 1, report: "24/12/2026" },
];

type DongDuAn = typeof ROWS[number];

export function ProjectListView({ go }: { go: Go }) {
  const { demo } = useAuth();
  const [tab, setTab] = useState("tat_ca");
  const [q, setQ] = useState("");

  const { duLieu: dsDuAn, dangTai: taiDuAn, loi: loiDuAn, taiLai } = useDuAn();
  const { duLieu: dsViec, dangTai: taiViec } = useViec();
  const { duLieu: dsNguoi } = useNguoi();
  const rKhach = useKhachHang();
  const { toi } = useAuth();
  const { laQuanTri } = quyen(toi?.vai_tro);
  const [moThem, setMoThem] = useState(false);
  const [loiGan, setLoiGan] = useState<string | null>(null);
  // Dự án đang hỏi xoá, kèm số liệu đã đếm. Chỉ mở hộp khi ĐÃ đếm xong:
  // không bao giờ hỏi "xoá nhé?" trước khi biết mình xoá mất những gì.
  const [hoiXoa, setHoiXoa] = useState<
    { id: string; ten: string; hauQua: DongHauQua[] } | null>(null);
  const [dangXoaDA, setDangXoaDA] = useState(false);
  const [loiXoa, setLoiXoa] = useState("");

  const moHoiXoa = async (id: string, ten: string) => {
    setLoiXoa("");
    try {
      const t = await Q.xemTruocXoaDuAn(id);
      setHoiXoa({ id, ten, hauQua: [
        { nhan: "việc bị xoá theo", so: t.viec, mat: true },
        { nhan: "chỉ tiêu KPI bị xoá theo", so: t.kpi, mat: true },
        { nhan: "đoạn chat bị xoá theo", so: t.phienChat, mat: true },
        { nhan: "câu hồ sơ dự án bị xoá theo", so: t.hoSo, mat: true },
        { nhan: "agent gắn dự án bị gỡ", so: t.agent, mat: true },
        { nhan: "người trong dự án bị gỡ khỏi dự án", so: t.thanhVien, mat: false },
      ] });
    } catch (e) { setLoiGan(loiDocDuoc(e, "đếm dữ liệu của dự án")); }
  };

  const xacNhanXoa = async () => {
    if (!hoiXoa) return;
    setDangXoaDA(true); setLoiXoa("");
    try { await Q.xoaDuAn(hoiXoa.id); setHoiXoa(null); taiLai(); }
    catch (e) { setLoiXoa(loiDocDuoc(e, "xoá dự án")); }
    finally { setDangXoaDA(false); }
  };
  // Màn Khách hàng bấm "Mở" thì sang đây kèm ?khach=<id>.
  const locKhachId = useThamSoHash("khach");
  const dsKhach = rKhach.duLieu ?? [];
  const khachDangLoc = dsKhach.find((k) => k.id === locKhachId) ?? null;

  const ganKhach = async (duAnId: string, khachId: string) => {
    setLoiGan(null);
    try { await Q.ganKhachChoDuAn(duAnId, khachId || null); taiLai(); }
    catch (e) { setLoiGan(loiDocDuoc(e, "nối dự án với khách")); }
  };

  // Dựng từng dòng từ dự án thật, đếm việc thật.
  const nguon: (DongDuAn & { id: string; khach: string | null; daNoi: boolean })[]
    = useMemo(() => {
    if (demo) return ROWS.map((r) => ({ ...r, id: r.code, khach: null, daNoi: false }));
    const hn = new Date().toISOString().slice(0, 10);
    const tenNguoi = new Map((dsNguoi ?? []).map((n) => [n.id, n.ho_ten]));
    const loc = locKhachId
      ? (dsDuAn ?? []).filter((d) => d.khach_hang_id === locKhachId)
      : (dsDuAn ?? []);
    return loc.map((d) => {
      const cua = (dsViec ?? []).filter((v) => v.du_an_id === d.id);
      const xong = cua.filter((v) => v.trang_thai === "xong").length;
      const tre = cua.filter((v) => v.trang_thai !== "xong" && v.trang_thai !== "huy" && v.han && v.han < hn).length;
      const duyet = cua.filter((v) => v.trang_thai === "cho_nguoi").length;
      return {
        id: d.id,
        khach: tenKhachCuaDuAn(d, dsKhach),
        daNoi: daNoiKhach(d),
        health: tre > 0 ? `Rủi ro · ${Math.max(0, 100 - tre * 4)}` : "Ổn · —",
        name: d.ten,
        code: d.ma,
        kind: d.loai === "day" ? "Đẩy" : "Duy trì",
        pic: d.phu_trach_id ? (tenNguoi.get(d.phu_trach_id) ?? "—") : "chưa gán",
        month: thangHopDong(d.ngay_bat_dau, d.ngay_ket_thuc),
        kpi: "—",
        kpiPct: 0,
        done: xong,
        total: cua.length,
        late: tre,
        approve: duyet,
        report: d.ngay_ket_thuc ? ngayVN(d.ngay_ket_thuc) : "—",
      };
    });
  }, [demo, dsDuAn, dsViec, dsNguoi, dsKhach, locKhachId]);

  const rows = useMemo(() => {
    let r = nguon;
    if (tab === "tre") r = r.filter((x) => x.late > 0);
    if (tab === "duyet") r = r.filter((x) => x.approve > 0);
    if (tab === "rui_ro") r = r.filter((x) => x.health.startsWith("Rủi ro"));
    return r.filter((x) =>
      (x.name + x.pic + x.kind + (x.khach ?? "")).toLowerCase().includes(q.toLowerCase()));
  }, [tab, q, nguon]);

  const dangTai = taiDuAn || taiViec;
  const soTre = nguon.filter((x) => x.late > 0).length;
  const soDuyet = nguon.filter((x) => x.approve > 0).length;
  const soRuiRo = nguon.filter((x) => x.health.startsWith("Rủi ro")).length;

  return (
    <div>
      <PageHead
        title="Danh sách dự án"
        sub="Mỗi dòng là một dự án. Khách có nhiều hợp đồng (Đẩy, Duy trì) thì có nhiều dòng."
        right={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              /* Bản mẫu để nút này không có onClick: nhìn bấm được mà không dẫn
                 đi đâu. Nay dẫn sang màn Khách hàng, đúng trang anh gửi ảnh. */
              onClick={() => { window.location.hash = "#/khach-hang"; }}
              className="rounded-lg border border-zinc-200 px-3 py-2 text-[13px] font-medium text-zinc-600 transition hover:border-zinc-300 dark:border-zinc-700 dark:text-zinc-300">
              Hợp đồng &amp; dịch vụ
            </button>
            {!demo && laQuanTri && (
              <button type="button" onClick={() => setMoThem(true)}
                className="rounded-lg bg-ask-600 px-3.5 py-2 text-[13px] font-medium text-white transition hover:bg-ask-700">
                Thêm dự án
              </button>
            )}
          </div>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Dự án đang chạy" value={demo ? 4 : nguon.length} hint={demo ? "4 dịch vụ" : `${nguon.length} dịch vụ`} />
        <Stat label="Trễ việc" value={demo ? 0 : soTre} hint="có ít nhất 1 việc quá hạn" tone={soTre ? "red" : undefined} />
        <Stat label="Rủi ro" value={demo ? 1 : soRuiRo} hint="có việc quá hạn" tone="red" />
        <Stat label="Chờ duyệt" value={demo ? 1 : soDuyet} hint="có việc đang chờ người duyệt" />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { id: "tat_ca", label: "Tất cả", count: nguon.length },
            { id: "rui_ro", label: "Rủi ro KPI", count: soRuiRo },
            { id: "tre", label: "Trễ việc", count: soTre },
            { id: "duyet", label: "Cần duyệt", count: soDuyet },
          ]}
        />
        <div className="relative ml-auto min-w-[180px]">
          <Icon name="search" className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm dự án"
            className="w-full rounded-lg border border-zinc-200 bg-white py-1.5 pl-8 pr-3 text-[13px] outline-none focus:border-ask-400 focus:ring-2 focus:ring-ask-100 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:ring-ask-500/20"
          />
        </div>
      </div>

      {!demo && khachDangLoc && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-ask-200 bg-ask-50 px-4 py-2.5 text-[13px] text-ask-800 dark:border-ask-700 dark:bg-ask-500/10 dark:text-ask-200">
          <Icon name="help" className="h-4 w-4" />
          Đang chỉ xem dự án của khách <b>{khachDangLoc.ten}</b>.
          <button type="button"
            onClick={() => { window.location.hash = duongDan("du-an"); }}
            className="ml-auto rounded-lg border border-ask-300 px-2.5 py-1 text-[12px] font-medium hover:bg-ask-100 dark:border-ask-600 dark:hover:bg-ask-500/20">
            Xem mọi dự án
          </button>
        </div>
      )}

      {/* Dự án tạo trước khi có bảng khách chỉ có ô chữ tự do, không nối được
          với gì — màn Khách hàng vì thế đếm thiếu. Mời nối lại thay vì lặng lẽ
          bỏ qua, vì nhìn vào không ai biết là đang thiếu. */}
      {!demo && !locKhachId && laQuanTri && duAnChuaCoKhach(dsDuAn ?? []).length > 0 && (
        <Card className="mb-4">
          <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-50">
            {duAnChuaCoKhach(dsDuAn ?? []).length} dự án chưa nối với khách nào
          </div>
          <p className="mt-0.5 text-[12px] text-zinc-500 dark:text-zinc-400">
            Chưa nối thì màn Khách hàng đếm thiếu và cột La bàn vẫn ghi “chưa có dự án”.
          </p>
          <ul className="mt-2.5 space-y-2">
            {duAnChuaCoKhach(dsDuAn ?? []).map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-2 text-[13px]">
                <span className="font-mono text-[11px] text-zinc-400">{d.ma}</span>
                <span className="text-zinc-800 dark:text-zinc-100">{d.ten}</span>
                {d.khach_hang && (
                  <span className="text-[12px] text-zinc-400">ghi tay: {d.khach_hang}</span>
                )}
                <select defaultValue="" aria-label={`Nối ${d.ma} với khách`}
                  onChange={(e) => { if (e.target.value) void ganKhach(d.id, e.target.value); }}
                  className="ml-auto rounded-lg border border-zinc-300 bg-white px-2 py-1 text-[12px] dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100">
                  <option value="">— chọn khách —</option>
                  {dsKhach.map((k) => (
                    <option key={k.id} value={k.id}>{k.ma} · {k.ten}</option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
          {loiGan && (
            <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-[12px] text-red-700 dark:bg-red-500/10 dark:text-red-300">
              {loiGan}
            </p>
          )}
        </Card>
      )}

      {(loiDuAn || rKhach.loi) && (
        <div className="mb-4">
          <Loi loi={loiDuAn ?? rKhach.loi!} taiLai={taiLai} />
        </div>
      )}

      {hoiXoa && (
        <HopXoa
          ten={hoiXoa.ten} loai="dự án" hauQua={hoiXoa.hauQua} goTen
          dangXoa={dangXoaDA} loi={loiXoa}
          onXoa={() => void xacNhanXoa()} onDong={() => setHoiXoa(null)}
        />
      )}

      <Card pad={false} className="overflow-x-auto">
        {dangTai && (
          <div className="px-5">
            <DangTai />
          </div>
        )}
        <table className="w-full min-w-[920px]">
          <thead>
            <tr>
              <Th>Dự án · Account</Th>
              <Th>Khách hàng</Th>
              <Th>Tháng HĐ</Th>
              <Th>KPI gần mốc</Th>
              <Th>Tiến độ việc</Th>
              <Th>Trễ · chờ duyệt</Th>
              <Th>Báo cáo kế tiếp</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="transition hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                <Td>
                  <Badge tone={r.health.startsWith("Rủi ro") ? "amber" : "emerald"}>{r.health}</Badge>
                  <div className="mt-1.5 font-medium text-zinc-900 dark:text-zinc-50">
                    {r.name} <span className="font-mono text-[11px] text-zinc-400">{r.code}</span>{" "}
                    <span className="text-[11px] text-zinc-400">{r.kind}</span>
                  </div>
                  <div className="text-[12px] text-zinc-500 dark:text-zinc-400">{r.pic}</div>
                </Td>
                <Td>
                  {r.khach ? (
                    <>
                      <span className="text-zinc-800 dark:text-zinc-100">{r.khach}</span>
                      {!r.daNoi && (
                        <div className="text-[11px] text-amber-600 dark:text-amber-400">ghi tay, chưa nối</div>
                      )}
                    </>
                  ) : (
                    <span className="text-[12px] text-zinc-400">chưa gắn khách</span>
                  )}
                </Td>
                <Td className="tabular-nums text-zinc-600 dark:text-zinc-300">Tháng {r.month}</Td>
                <Td className="max-w-[260px]">
                  <div className="truncate text-zinc-700 dark:text-zinc-200">{r.kpi}</div>
                  <div className="mt-1.5 w-32">
                    <Progress value={r.kpiPct} tone={r.kpiPct >= 90 ? "emerald" : "amber"} />
                  </div>
                  <div className="mt-1 text-[11px] tabular-nums text-zinc-400">{r.kpiPct}%</div>
                </Td>
                <Td>
                  <div className="tabular-nums text-zinc-700 dark:text-zinc-200">
                    {r.done}/{r.total} việc
                  </div>
                  <div className="mt-1.5 w-24">
                    <Progress value={(r.done / r.total) * 100} tone="sky" />
                  </div>
                </Td>
                <Td>
                  <div className="flex flex-col gap-1">
                    {r.late > 0 && <Badge tone="red">{r.late} quá hạn</Badge>}
                    {r.approve > 0 && <Badge tone="amber">{r.approve} chờ duyệt</Badge>}
                    {r.late === 0 && r.approve === 0 && <span className="text-zinc-400">—</span>}
                  </div>
                </Td>
                <Td className="tabular-nums text-zinc-600 dark:text-zinc-300">{r.report}</Td>
                <Td>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => go("ke-hoach")}
                      className="rounded-lg border border-zinc-200 px-2.5 py-1 text-[12px] font-medium text-zinc-600 transition hover:border-ask-300 hover:text-ask-700 dark:border-zinc-700 dark:text-zinc-300"
                    >
                      Mở
                    </button>
                    {/* Chỉ quản trị thấy nút này. RLS cũng chặn sẵn, nhưng để
                        nút hiện rồi báo lỗi thì người ta tưởng app hỏng. */}
                    {!demo && laQuanTri && (
                      <button
                        onClick={() => void moHoiXoa(r.id, r.name)}
                        aria-label={`Xoá dự án ${r.name}`}
                        className="rounded-lg border border-zinc-200 px-2.5 py-1 text-[12px] font-medium text-zinc-500 transition hover:border-rose-300 hover:text-rose-700 dark:border-zinc-700 dark:text-zinc-400 dark:hover:border-rose-500/50 dark:hover:text-rose-300"
                      >
                        Xoá
                      </button>
                    )}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
        {!dangTai && rows.length === 0 && (
          <div className="p-5">
            <Empty text={
              demo ? "Không có dự án nào khớp bộ lọc."
              : khachDangLoc ? `Khách ${khachDangLoc.ten} chưa có dự án nào.`
              : "Chưa có dự án nào bạn xem được."
            } />
          </div>
        )}
      </Card>

      {moThem && (
        <HopThemDuAn
          dsKhach={dsKhach} dsNguoi={dsNguoi ?? []} dsDuAn={dsDuAn ?? []}
          toiId={toi?.id ?? null} khachSan={locKhachId}
          dong={() => setMoThem(false)}
          xong={() => taiLai()} />
      )}
    </div>
  );
}

/* ------------------------------------------------- Kế hoạch (Gantt view) */

export function PlanView() {
  const [view, setView] = useState("timeline");
  const [owner, setOwner] = useState("Mọi người");
  const [status, setStatus] = useState("Mọi trạng thái");
  const [open, setOpen] = useState<string[] | null>(null);
  // id các việc đã tích để chạy một lượt.
  const [chon, setChon] = useState<string[]>([]);

  // Tháng đang xem lấy từ hôm nay, không còn đóng cứng tháng 12 với "hôm nay là
  // ngày 15" như bản mẫu.
  const now = new Date();
  const NAM = now.getFullYear();
  const THANG = now.getMonth() + 1;

  const { demo, toi } = useAuth();
  const rViec = useViec();
  const rNguoi = useNguoi();
  const rDinhMuc = useDinhMuc();
  const rKpi = useKpiKemSo();
  // Chuẩn nghề: cần để biết bước nào AI làm được. Thiếu thì nút không hiện,
  // chứ không hiện nút rồi mới báo lỗi.
  const rChuan = useChuan();
  const rDuAn = useDuAn();

  // Khoảng vẽ CHẠY THEO CÔNG VIỆC. Đóng cứng tháng hiện tại thì lịch AI
  // soạn cho tháng sau bị kẹp hết vào ngày cuối tháng này, nhìn như cả lô
  // cùng hạn một ngày.
  const khoang = useMemo(
    () => (demo
      ? { tu: `${NAM}-${String(THANG).padStart(2, "0")}-01`, soNgay: soNgayTrongThang(NAM, THANG) }
      : khoangViec(rViec.duLieu ?? [], now)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [demo, rViec.duLieu, NAM, THANG],
  );
  const DAYS = khoang.soNgay;
  // Bề rộng CỐ ĐỊNH cho mỗi ngày, thay vì chia đều theo phần trăm. Chia đều
  // thì khoảng hai tháng ép 62 cột vào cùng một bề ngang, số ngày dính liền
  // nhau thành "10111213" không đọc nổi. Cố định thì bảng dài ra và cuộn
  // ngang — cột tên việc đóng băng nên vẫn biết đang xem việc nào.
  const W_NGAY = 30;
  const W_LICH = DAYS * W_NGAY;
  const cacThang = useMemo(() => thangTrongKhoang(khoang), [khoang]);
  // Cột của hôm nay trong khoảng; ngoài khoảng thì không vẽ vạch.
  const TODAY_COT = useMemo(() => {
    const m = new Date(khoang.tu + "T00:00:00");
    const c = Math.round((new Date(NAM, THANG - 1, now.getDate()).getTime() - m.getTime()) / 86400000) + 1;
    return c >= 1 && c <= DAYS ? c : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [khoang, DAYS, NAM, THANG]);

  const nhanKhoang = cacThang.length === 1
    ? cacThang[0].nhan.toLowerCase()
    : `${cacThang[0].nhan.toLowerCase()} → ${cacThang[cacThang.length - 1].nhan.toLowerCase()}`;

  const tasks = useMemo(
    () =>
      demo
        ? (TASKS as TaskHinh[])
        : viecThanhTask(rViec.duLieu ?? [], rNguoi.duLieu ?? [], rDinhMuc.duLieu ?? [], khoang),
    [demo, rViec.duLieu, rNguoi.duLieu, rDinhMuc.duLieu, khoang],
  );
  const theKpi = useMemo(
    () => (demo ? KPIS.map((k) => ({ ...k, chuaCoSo: false })) : kpiThanhThe(rKpi.duLieu?.kpi ?? [], rKpi.duLieu?.thucTe ?? [])),
    [demo, rKpi.duLieu],
  );

  const soNgoai = tasks.filter((t) => t.ngoaiKhoang).length;

  const filtered = tasks.filter(
    (t) =>
      (owner === "Mọi người" || t.owner === owner) &&
      (status === "Mọi trạng thái" || STATUS_LABEL[t.status] === status)
  );
  const groups = Array.from(new Set(filtered.map((t) => t.group)));
  // Mở sẵn mọi nhóm cho tới khi người dùng tự đóng, thay vì đóng cứng 4 tên
  // nhóm của bản mẫu — tên nhóm thật lấy từ định mức, không trùng danh sách ấy.
  const dangMo = open ?? groups;

  // Việc nào AI chạy được — dùng chung điều kiện với nút trên từng dòng.
  const bcChay = { demo, toi, chuan: rChuan.duLieu ?? [] };
  const chayDuocDs = filtered.filter((t) => chayDuoc(t, bcChay).chay);
  const dsChon = chayDuocDs.filter((t) => chon.includes(t.id!));
  // Tích rồi đổi bộ lọc làm việc biến mất thì bỏ luôn khỏi danh sách đã chọn,
  // chứ không chạy ngầm một việc người dùng không còn nhìn thấy.
  const batChon = (id: string) =>
    setChon((cu) => (cu.includes(id) ? cu.filter((x) => x !== id) : [...cu, id]));

  // Số trên đầu màn tính từ chính danh sách đang hiện, không đóng cứng.
  const tt = tomTatViec(tasks, now.getDate());
  const soDuAn = demo ? ROWS.length : (rDuAn.duLieu ?? []).length;

  const loi = rViec.loi ?? rNguoi.loi ?? rDinhMuc.loi ?? rKpi.loi;
  const dangTai = !demo && (rViec.dangTai || rNguoi.dangTai || rDinhMuc.dangTai);

  return (
    <div>
      <ProjectHeader
        active="ke-hoach"
        tieuDe="Mục tiêu & KPI"
        moTa={
          soDuAn === 0
            ? "Chưa có dự án nào. Thêm dự án ở màn Dự án rồi việc mới hiện ở đây."
            // Nói đúng khoảng ĐANG VẼ, vì nó không còn luôn là tháng này.
            : `Việc của ${soDuAn} dự án · ${nhanKhoang}`
        }
        the={tt.tong === 0 ? [] : [
          { nhan: `${tt.tre} việc trễ`, tone: tt.tre > 0 ? "red" : undefined },
          { nhan: `${tt.dangChay} AI đang chạy`, tone: tt.dangChay > 0 ? "sky" : undefined },
          { nhan: `${tt.xong}/${tt.tong} xong` },
        ]}
      />

      {loi && <Loi loi={loi} />}
      {dangTai && <DangTai />}

      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {theKpi.map((k) => {
          const pct = Math.min(100, Math.round((k.actual / k.target) * 100));
          return (
            <Card key={k.code} className="!p-4">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-zinc-900 px-1.5 py-0.5 font-mono text-[11px] font-medium text-white dark:bg-zinc-100 dark:text-zinc-900">
                  {k.code}
                </span>
                <span className="text-[11px] text-zinc-400">mốc {k.milestone}</span>
              </div>
              <p className="mt-2 line-clamp-2 text-[12px] leading-snug text-zinc-500 dark:text-zinc-400">{k.name}</p>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">{k.actual}</span>
                <span className="text-[12px] text-zinc-400">
                  / {k.target} {k.unit}
                </span>
                {k.chuaCoSo && <span className="text-[11px] text-zinc-400">· chưa nhập số</span>}
              </div>
              <div className="mt-2">
                <Progress value={pct} tone={pct >= 100 ? "emerald" : "amber"} />
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="mb-5 border-ask-100 bg-ask-50/40 dark:border-ask-500/20 dark:bg-ask-500/5">
        <div className="mb-2 flex items-center gap-2">
          <Icon name="spark" className="h-4 w-4 text-ask-600 dark:text-ask-400" />
          <span className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-50">Điều phối</span>
          <span className="text-[12px] text-zinc-500 dark:text-zinc-400">
            nhắn để lên việc — tự thêm vào đúng nhóm, không phải nhập từng dòng
          </span>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            placeholder="Ví dụ: Lên 10 việc viết bài cho các từ khoá: a, b, c… — giao agent Content, hạn 20/12"
            className="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-[13px] outline-none focus:border-ask-400 focus:ring-2 focus:ring-ask-100 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:ring-ask-500/20"
          />
          <button className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-ask-600 px-3.5 py-2 text-[13px] font-medium text-white transition hover:bg-ask-700">
            <Icon name="send" className="h-3.5 w-3.5" /> Lên việc
          </button>
        </div>
      </Card>

      {dsChon.length > 0 && (
        <ChayNhieuViec dsChon={dsChon} boChon={() => setChon([])} />
      )}

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Select value={owner} onChange={setOwner} options={nguoiTrongViec(tasks)} />
        <Select
          value={status}
          onChange={setStatus}
          options={["Mọi trạng thái", ...TASK_STATUSES.map((s) => s.label)]}
        />
        {chayDuocDs.length > 0 && (
          <button
            onClick={() =>
              setChon(
                dsChon.length === chayDuocDs.length ? [] : chayDuocDs.map((t) => t.id!),
              )
            }
            className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[12.5px] text-zinc-600 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {dsChon.length === chayDuocDs.length
              ? "Bỏ chọn tất cả"
              : `Chọn tất cả ${chayDuocDs.length} việc AI làm được`}
          </button>
        )}
        <div className="ml-auto">
          <Tabs
            value={view}
            onChange={setView}
            items={[
              { id: "timeline", label: "Dòng thời gian" },
              { id: "bang", label: "Bảng" },
              { id: "kanban", label: "Kanban" },
            ]}
          />
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-3 text-[12px] text-zinc-500 dark:text-zinc-400">
        {TASK_STATUSES.map((s) => (
          <Badge key={s.id} tone={s.tone}>
            {s.label}
          </Badge>
        ))}
      </div>

      {view === "timeline" && soNgoai > 0 && (
        <p className="rounded-lg border border-gold-200 bg-gold-50 px-3 py-2 text-[12.5px]
          text-gold-900 dark:border-gold-900 dark:bg-gold-950/40 dark:text-gold-200">
          {soNgoai} việc có ngày nằm ngoài khoảng đang vẽ (khoảng tối đa{" "}
          {TOI_DA_NGAY} ngày) nên thanh của chúng vẽ ở mép. Lọc bớt theo người
          hoặc trạng thái để xem đúng.
        </p>
      )}
      {view === "timeline" && (
        <Card pad={false} className="overflow-x-auto">
          <div style={{ minWidth: 340 + W_LICH }}>
            <div className="flex border-b border-zinc-200 dark:border-zinc-800">
              <div className="sticky left-0 z-20 w-[340px] shrink-0 border-r border-zinc-200 bg-white
                px-4 py-2.5 text-[12px] font-semibold uppercase tracking-wide text-zinc-500
                dark:border-zinc-800 dark:bg-zinc-900">
                Việc · trạng thái
              </div>
              <div className="relative shrink-0" style={{ width: W_LICH }}>
                {/* Hàng THÁNG ở trên: khoảng vẽ có thể trải qua nhiều tháng,
                    không có hàng này thì cột "15" của tháng nào cũng như nhau. */}
                {cacThang.length > 1 && (
                  <div className="flex border-b border-zinc-100 dark:border-zinc-800">
                    {cacThang.map((m) => (
                      <div
                        key={m.nhan}
                        style={{ width: m.soNgay * W_NGAY }}
                        className="border-l border-zinc-100 py-1 text-center text-[10.5px] font-medium
                          text-zinc-500 dark:border-zinc-800"
                      >
                        {m.nhan}
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex h-full">
                  {Array.from({ length: DAYS }, (_, i) => i + 1).map((i) => (
                    <div
                      key={i}
                      style={{ width: W_NGAY }}
                      className={`shrink-0 border-l border-zinc-100 py-2.5 text-center text-[10px] tabular-nums dark:border-zinc-800 ${
                        i === TODAY_COT ? "font-semibold text-ask-600 dark:text-ask-400" : "text-zinc-400"
                      }`}
                    >
                      {ngayCuaCot(khoang, i)}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {groups.map((gname) => {
              const isOpen = dangMo.includes(gname);
              const items = filtered.filter((t) => t.group === gname);
              return (
                <div key={gname}>
                  <button
                    onClick={() => setOpen(isOpen ? dangMo.filter((x) => x !== gname) : [...dangMo, gname])}
                    className="sticky left-0 flex w-[340px] items-center gap-2 border-b border-zinc-100 bg-zinc-50/70 px-4 py-2 text-left text-[13px] font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-800/40 dark:text-zinc-200"
                  >
                    <Icon name="down" className={`h-3.5 w-3.5 transition ${isOpen ? "" : "-rotate-90"}`} />
                    {gname}
                    <span className="rounded-full bg-zinc-200 px-1.5 text-[11px] tabular-nums text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300">
                      {items.length}
                    </span>
                  </button>
                  {isOpen &&
                    items.map((t) => (
                      <div key={t.code} className="group/dong flex border-b border-zinc-100 transition hover:bg-zinc-50/60 dark:border-zinc-800 dark:hover:bg-zinc-800/30">
                        {/* Đóng băng: cuộn ngang sang tháng sau vẫn thấy tên việc. */}
                        <div className="sticky left-0 z-10 w-[340px] shrink-0 border-r border-zinc-200
                          bg-white px-4 py-2.5 group-hover/dong:bg-zinc-50/60
                          dark:border-zinc-800 dark:bg-zinc-900 dark:group-hover/dong:bg-zinc-800/30">
                          <div className="flex items-center gap-2">
                            <ONhoChon t={t} chuan={rChuan.duLieu ?? []} dangChon={chon.includes(t.id ?? "")} bat={batChon} />
                            {t.sub && <span className="text-zinc-300">└</span>}
                            <span className="font-mono text-[11px] text-zinc-400">{t.code}</span>
                            <Badge tone={STATUS_TONE[t.status]}>{STATUS_LABEL[t.status]}</Badge>
                          </div>
                          <div className="mt-0.5 truncate text-[13px] text-zinc-800 dark:text-zinc-100">{t.name}</div>
                          <div className="text-[11px] text-zinc-400">
                            {t.owner} {t.flow && <span className="font-mono">· {t.flow}</span>}
                          </div>
                          <NutChayAI t={t} chuan={rChuan.duLieu ?? []} />
                        </div>
                        <div className="relative shrink-0 py-3" style={{ width: W_LICH }}>
                          <div className="absolute inset-0 flex">
                            {Array.from({ length: DAYS }, (_, i) => (
                              <div key={i} style={{ width: W_NGAY }}
                                className="shrink-0 border-l border-zinc-50 dark:border-zinc-800/60" />
                            ))}
                          </div>
                          {TODAY_COT !== null && (
                            <div
                              className="absolute top-0 bottom-0 w-px bg-ask-400/70"
                              style={{ left: (TODAY_COT - 0.5) * W_NGAY }}
                            />
                          )}
                          <div
                            className={`relative mx-0 h-5 rounded-md ${
                              STATUS_TONE[t.status] === "red"
                                ? "bg-ember-500"
                                : STATUS_TONE[t.status] === "emerald"
                                ? "bg-emerald-500"
                                : STATUS_TONE[t.status] === "amber"
                                ? "bg-gold-400"
                                : STATUS_TONE[t.status] === "sky"
                                ? "bg-ask-500"
                                : "bg-zinc-300 dark:bg-zinc-600"
                            }`}
                            style={{
                              marginLeft: (t.start - 1) * W_NGAY,
                              width: (t.end - t.start + 1) * W_NGAY,
                            }}
                            title={`${t.name} · ${t.start}/12–${t.end}/12`}
                          />
                        </div>
                      </div>
                    ))}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {view === "bang" && (
        <Card pad={false} className="overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead>
              <tr>
                <Th>Mã</Th>
                <Th>Việc</Th>
                <Th>Nhóm</Th>
                <Th>Người</Th>
                <Th>Thời gian</Th>
                <Th>Trạng thái</Th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => (
                <tr key={t.code} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                  <Td className="font-mono text-[11px] text-zinc-400">
                    <span className="inline-flex items-center gap-1.5">
                      <ONhoChon t={t} chuan={rChuan.duLieu ?? []} dangChon={chon.includes(t.id ?? "")} bat={batChon} />
                      {t.code}
                    </span>
                  </Td>
                  <Td className="text-zinc-800 dark:text-zinc-100">
                    {t.name}
                    <NutChayAI t={t} chuan={rChuan.duLieu ?? []} />
                  </Td>
                  <Td className="text-zinc-500">{t.group}</Td>
                  <Td className="text-zinc-500">{t.owner}</Td>
                  <Td className="tabular-nums text-zinc-500">
                    {t.start}/12–{t.end}/12
                  </Td>
                  <Td>
                    <Badge tone={STATUS_TONE[t.status]}>{STATUS_LABEL[t.status]}</Badge>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {view === "kanban" && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
          {/* Lấy cột từ chính TASK_STATUSES. Bản mẫu đóng cứng
              ["chua-lam", "dang-lam", "cho", "xong"] — gạch NGANG, và "cho" là
              trạng thái không có thật; trạng thái thật dùng gạch DƯỚI
              (chua_lam, dang_lam, cho_nguoi…). Nên mọi cột đều lọc ra 0 việc và
              Kanban luôn trống, dù Bảng và Dòng thời gian đầy việc. */}
          {TASK_STATUSES.filter((s) => s.id !== "huy").map(({ id: st }) => (
            <Card key={st} pad={false} className="!bg-zinc-50/70 dark:!bg-zinc-800/40">
              <div className="flex items-center gap-2 px-4 py-3">
                <Badge tone={STATUS_TONE[st]}>{STATUS_LABEL[st]}</Badge>
                <span className="text-[12px] tabular-nums text-zinc-400">
                  {filtered.filter((t) => t.status === st).length}
                </span>
              </div>
              <div className="space-y-2 px-3 pb-3">
                {filtered
                  .filter((t) => t.status === st)
                  .map((t) => (
                    <div key={t.code} className="rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-700 dark:bg-zinc-900">
                      <div className="flex items-center gap-1.5 font-mono text-[11px] text-zinc-400">
                        <ONhoChon t={t} chuan={rChuan.duLieu ?? []} dangChon={chon.includes(t.id ?? "")} bat={batChon} />
                        {t.code}
                      </div>
                      <div className="mt-0.5 text-[13px] text-zinc-800 dark:text-zinc-100">{t.name}</div>
                      <div className="mt-1.5 text-[11px] text-zinc-400">
                        {t.owner} · hạn {t.end}/12
                      </div>
                      <NutChayAI t={t} chuan={rChuan.duLieu ?? []} />
                    </div>
                  ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------ Phòng làm việc */

export function RoomView() {
  const { demo } = useAuth();
  const rDuAn = useDuAn();
  const rAgent = useAgent();
  const rChuan = useChuan();
  const rNguoi = useNguoi();
  const [duAnId, setDuAnId] = useState<string | null>(null);
  const [phong, setPhong] = useState<string | null>(null);
  const [bo, setBo] = useState<BoLoc>("mo");

  const dsDuAn = rDuAn.duLieu ?? [];
  useEffect(() => {
    if (!duAnId && dsDuAn.length > 0) setDuAnId(dsDuAn[0].id);
  }, [dsDuAn, duAnId]);

  const rChon = useAgentDuAn(duAnId);
  const rViec = useViec(duAnId ? { duAnId } : {});

  const dsPhong = useMemo(
    () => phongCuaDuAn(gopAgent(rAgent.duLieu ?? [], rChon.duLieu ?? [])),
    [rAgent.duLieu, rChon.duLieu],
  );
  // Chọn sẵn phòng đầu tiên, và bỏ chọn nếu phòng ấy bị gỡ khỏi dự án.
  useEffect(() => {
    if (dsPhong.length === 0) { if (phong) setPhong(null); return; }
    if (!phong || !dsPhong.some((p) => p.ma === phong)) setPhong(dsPhong[0].ma);
  }, [dsPhong, phong]);

  const viec = rViec.duLieu ?? [];
  const chuan = rChuan.duLieu ?? [];
  const cuaPhong = useMemo(
    () => (phong ? viecCuaPhong(viec, chuan, phong) : []),
    [viec, chuan, phong],
  );
  const hien = useMemo(() => locPhong(cuaPhong, bo, HOM_NAY), [cuaPhong, bo]);
  const ngoaiPhong = useMemo(() => viecKhongPhong(viec, chuan), [viec, chuan]);
  const tenNguoi = useMemo(
    () => new Map((rNguoi.duLieu ?? []).map((n) => [n.id, n.ho_ten])),
    [rNguoi.duLieu],
  );

  if (demo) {
    return (
      <div>
        <ProjectHeader active="phong-lam-viec" tieuDe="Phòng SEO" />
        <ChuaNoi canGi="cơ sở dữ liệu thật — chế độ demo không có phòng nào" />
      </div>
    );
  }

  const loi = rDuAn.loi ?? rAgent.loi ?? rChon.loi ?? rViec.loi;
  const dangTai = rDuAn.dangTai || rAgent.dangTai || rChon.dangTai || rViec.dangTai;

  return (
    <div>
      <ProjectHeader
        active="phong-lam-viec"
        tieuDe="Phòng SEO"
        moTa={
          dsDuAn.length === 0
            ? "Chưa có dự án nào."
            : `${dsPhong.length} phòng · ${locPhong(viec, "mo", HOM_NAY).length} việc mở ở dự án này`
        }
      />

      {dsDuAn.length > 1 && (
        <div className="mb-4">
          <select
            value={duAnId ?? ""}
            onChange={(e) => { setDuAnId(e.target.value); setPhong(null); }}
            aria-label="Chọn dự án"
            className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[13px] text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
          >
            {dsDuAn.map((d) => (
              <option key={d.id} value={d.id}>{d.ma} · {d.ten}</option>
            ))}
          </select>
        </div>
      )}

      {loi && <Loi loi={loi} />}
      {dangTai && <DangTai />}

      {!dangTai && dsDuAn.length === 0 && (
        <Card>
          <p className="text-[13px] text-zinc-600 dark:text-zinc-300">
            Chưa có dự án nào. Thêm dự án trước.
          </p>
        </Card>
      )}

      {!dangTai && dsDuAn.length > 0 && dsPhong.length === 0 && (
        <Card>
          <p className="text-[13px] text-zinc-600 dark:text-zinc-300">
            Dự án này chưa chọn agent nào, nên chưa có phòng nào.{" "}
            <button
              type="button"
              onClick={() => { window.location.hash = "#/agent"; }}
              className="font-medium text-ask-600 underline-offset-2 hover:underline dark:text-ask-400"
            >
              Chọn agent ở màn Agent
            </button>
            .
          </p>
        </Card>
      )}

      {dsPhong.length > 0 && (
        <>
          {/* Phòng chính là agent đã tham gia dự án — xem phongCuaDuAn. */}
          <div className="mb-4 flex flex-wrap gap-1.5">
            {dsPhong.map((p: Agent) => {
              const so = locPhong(viecCuaPhong(viec, chuan, p.ma), "mo", HOM_NAY).length;
              return (
                <button
                  key={p.ma}
                  type="button"
                  onClick={() => setPhong(p.ma)}
                  aria-pressed={p.ma === phong}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium transition ${
                    p.ma === phong
                      ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                      : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300"
                  }`}
                >
                  {p.ten}
                  {so > 0 && (
                    <span className={p.ma === phong ? "opacity-70" : "text-zinc-400"}>{so}</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Bản mẫu có ô chat phòng kèm dòng "vẫn nhớ chuyện cũ". Chỗ chat thật
              (màn Chat) giữ hội thoại trong bộ nhớ trình duyệt, tải lại là mất,
              và CSDL chưa có chỗ gắn hội thoại vào từng phòng. Dựng ô chat ở
              đây là hứa nhớ mà thực ra quên, nên thay bằng lối sang màn Chat. */}
          <Card className="mb-4 !py-3">
            <div className="flex flex-wrap items-center gap-2 text-[12px] text-zinc-500 dark:text-zinc-400">
              <Icon name="help" className="h-3.5 w-3.5" />
              <span>
                Hội thoại riêng từng phòng chưa lưu được: CSDL chưa có chỗ gắn hội
                thoại vào phòng, nên chưa làm ô chat ở đây.
              </span>
              <button
                type="button"
                onClick={() => { window.location.hash = "#/chat"; }}
                className="ml-auto rounded-lg border border-zinc-200 px-2.5 py-1 text-[12px] font-medium text-zinc-600 hover:border-zinc-300 dark:border-zinc-700 dark:text-zinc-300"
              >
                Mở màn Chat
              </button>
            </div>
          </Card>

          <div className="mb-3 flex flex-wrap gap-1.5">
            {theLoc(cuaPhong, HOM_NAY).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setBo(t.id)}
                aria-pressed={t.id === bo}
                className={`rounded-lg border px-2.5 py-1 text-[12px] font-medium transition ${
                  t.id === bo
                    ? "border-ask-500 bg-ask-50 text-ask-700 dark:bg-ask-500/15 dark:text-ask-300"
                    : "border-zinc-300 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-600 dark:text-zinc-300"
                }`}
              >
                {t.nhan} <span className="opacity-60">{t.so}</span>
              </button>
            ))}
          </div>

          <Card pad={false}>
            {hien.length === 0 ? (
              <p className="px-5 py-6 text-center text-[13px] text-zinc-500 dark:text-zinc-400">
                {cuaPhong.length === 0
                  ? "Phòng này chưa có việc nào gắn chuẩn nghề của nó."
                  : "Không có việc nào khớp bộ lọc đang chọn."}
              </p>
            ) : (
              <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {hien.map((v) => {
                  const the = theViec(v, HOM_NAY);
                  return (
                    <li
                      key={v.id}
                      className="flex items-center gap-3 px-5 py-3 transition hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40"
                    >
                      <span className="w-24 shrink-0 font-mono text-[11px] text-zinc-400">
                        {v.ma ?? v.chuan_ma ?? "—"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[14px] text-zinc-800 dark:text-zinc-100">{v.ten}</div>
                        <div className="truncate text-[12px] text-zinc-400">
                          {v.nguoi_lam_id
                            ? (tenNguoi.get(v.nguoi_lam_id) ?? "người đã rời công ty")
                            : "chưa giao người"}
                          {v.han && ` · hạn ${v.han}`}
                          {v.chuan_ma && ` · chuẩn ${v.chuan_ma}`}
                        </div>
                      </div>
                      <Badge tone={the.tone}>{the.nhan}</Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {ngoaiPhong.length > 0 && (
            <p className="mt-3 text-[12px] text-zinc-500 dark:text-zinc-400">
              <Icon name="help" className="mr-1 inline h-3.5 w-3.5" />
              Còn {ngoaiPhong.length} việc của dự án không thuộc phòng nào, vì chưa
              gắn chuẩn nghề hoặc chuẩn ấy không khai agent. Xem ở Bảng việc.
            </p>
          )}
        </>
      )}
    </div>
  );
}

/* -------------------------------------------------- Quản lý dự án / KPI */

export function KpiView() {
  const [tab, setTab] = useState("kpi");

  const { demo } = useAuth();
  const rKpi = useKpiKemSo();
  const rDuAn = useDuAn();
  const rNguoi = useNguoi();

  const rows = demo
    ? KPI_ROWS.map((r) => ({ ...r, chuaCoSo: false }))
    : kpiThanhDong(rKpi.duLieu?.kpi ?? [], rKpi.duLieu?.thucTe ?? [], rDuAn.duLieu ?? [], rNguoi.duLieu ?? []);
  const soDuAn = new Set((rKpi.duLieu?.kpi ?? []).map((k) => k.du_an_id)).size;
  const demDat = rows.filter((r) => r.warn === "Đạt").length;
  const demTheoDoi = rows.filter((r) => r.warn === "Cần theo dõi").length;

  return (
    <div>
      <PageHead
        title="Mục tiêu dự án"
        sub="KPI từng giai đoạn, mục tiêu từng tháng và kết quả của dự án SEO Đẩy và Duy trì."
        right={
          <button className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-2 text-[13px] font-medium text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">
            <Icon name="doc" className="h-3.5 w-3.5" /> Xuất CSV
          </button>
        }
      />
      <div className="mb-4">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { id: "kpi", label: "KPI giai đoạn" },
            { id: "phan-bo", label: "Phân bổ theo tháng" },
            { id: "chi-tiet", label: "Chi tiết theo tháng" },
          ]}
        />
      </div>

      {(rKpi.loi ?? rDuAn.loi ?? rNguoi.loi) && <Loi loi={(rKpi.loi ?? rDuAn.loi ?? rNguoi.loi)!} />}
      {!demo && rKpi.dangTai && <DangTai />}

      <div className="mb-4 flex flex-wrap gap-2 text-[13px]">
        <Badge>
          {demo ? "63 bản ghi · 6 dự án" : `${rows.length} KPI · ${soDuAn} dự án`}
        </Badge>
        {demTheoDoi > 0 && <Badge tone="amber">Cần theo dõi {demTheoDoi}</Badge>}
        {demDat > 0 && <Badge tone="emerald">Đạt {demDat}</Badge>}
      </div>

      <Card pad={false} className="overflow-x-auto">
        <table className="w-full min-w-[1040px]">
          <thead>
            <tr>
              <Th>STT</Th>
              <Th>Số hợp đồng</Th>
              <Th>Người phụ trách</Th>
              <Th>Loại</Th>
              <Th>Giai đoạn</Th>
              <Th>Cảnh báo</Th>
              <Th>KPI</Th>
              <Th>Đơn vị</Th>
              <Th className="text-right">Mục tiêu</Th>
              <Th className="text-right">Thực tế</Th>
              <Th>Tiến độ</Th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <Td className="text-zinc-400">Chưa có KPI nào được nhập.</Td>
              </tr>
            )}
            {rows.map((r, i) => (
              <tr key={i} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                <Td className="tabular-nums text-zinc-400">{i + 1}</Td>
                <Td>
                  <div className="font-mono text-[11px] text-zinc-500">{r.contract}</div>
                  <div className="text-zinc-800 dark:text-zinc-100">{r.project}</div>
                </Td>
                <Td className="text-zinc-600 dark:text-zinc-300">{r.pic}</Td>
                <Td>
                  <Badge tone={r.type === "Đẩy" ? "sky" : "zinc"}>{r.type}</Badge>
                </Td>
                <Td className="text-zinc-500">{r.phase}</Td>
                <Td>
                  <Badge tone={r.warn === "Đạt" ? "emerald" : r.warn === "Cần theo dõi" ? "amber" : "zinc"}>{r.warn}</Badge>
                </Td>
                <Td className="max-w-[240px] text-zinc-700 dark:text-zinc-200">{r.kpi}</Td>
                <Td className="text-zinc-500">{r.unit}</Td>
                <Td className="text-right tabular-nums text-zinc-600 dark:text-zinc-300">{r.target.toLocaleString("vi-VN")}</Td>
                <Td className="text-right tabular-nums font-medium text-zinc-900 dark:text-zinc-50">
                  {r.chuaCoSo ? <span className="text-[12px] font-normal text-zinc-400">chưa nhập</span> : r.actual.toLocaleString("vi-VN")}
                </Td>
                <Td>
                  <div className="w-24">
                    <Progress value={r.progress} tone={r.progress >= 90 ? "emerald" : r.progress >= 50 ? "amber" : "red"} />
                  </div>
                  <div className="mt-1 text-[11px] tabular-nums text-zinc-400">{r.chuaCoSo ? "—" : `${r.progress}%`}</div>
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

/* -------------------------------------------------------------- Báo cáo */

export function ReportView() {
  // Bản mẫu đóng cứng lịch báo cáo tháng 12/2026 của 5 khách thật, kèm bốn ô
  // thống kê bịa ("Báo cáo tháng 12: 7", "Quá hạn: 1"). Không có bảng báo cáo
  // trong CSDL, nên màn này giờ hiện thứ CÓ thật và đúng nghĩa lịch: hạn của
  // các việc trong tháng đang xem.
  const { demo } = useAuth();
  const rViec = useViec();
  const rDuAn = useDuAn();

  const now = new Date();
  const NAM = now.getFullYear();
  const THANG = now.getMonth() + 1;
  const DAYS = soNgayTrongThang(NAM, THANG);
  const TODAY = now.getDate();
  // Thứ 2 là cột đầu: getDay() trả CN = 0 nên đổi sang 0 = thứ 2.
  const offset = (new Date(NAM, THANG - 1, 1).getDay() + 6) % 7;

  const tenDuAn = useMemo(
    () => new Map((rDuAn.duLieu ?? []).map((d) => [d.id, d.ma])),
    [rDuAn.duLieu],
  );
  const homNay = `${NAM}-${String(THANG).padStart(2, "0")}-${String(TODAY).padStart(2, "0")}`;

  const marks = useMemo(() => {
    const m: Record<number, { name: string; tone: string }[]> = {};
    if (demo) return m;
    for (const v of rViec.duLieu ?? []) {
      if (!v.han) continue;
      const d = new Date(v.han + "T00:00:00");
      if (d.getFullYear() !== NAM || d.getMonth() + 1 !== THANG) continue;
      const treHan = v.han < homNay && v.trang_thai !== "xong" && v.trang_thai !== "huy";
      (m[d.getDate()] ??= []).push({
        name: `${(v.du_an_id && tenDuAn.get(v.du_an_id)) || "—"} · ${v.ten}`,
        tone: v.trang_thai === "xong" ? "emerald" : treHan ? "red" : "zinc",
      });
    }
    return m;
  }, [demo, rViec.duLieu, tenDuAn, NAM, THANG, homNay]);

  const trongThang = (rViec.duLieu ?? []).filter(
    (v) => v.han && v.han.startsWith(`${NAM}-${String(THANG).padStart(2, "0")}`),
  );
  const dem = demViec(trongThang, homNay);
  const quaHan = trongThang.filter(
    (v) => v.han && v.han < homNay && v.trang_thai !== "xong" && v.trang_thai !== "huy",
  );

  return (
    <div>
      <PageHead
        title="Báo cáo"
        sub={`Hạn việc của mọi dự án · Tháng ${THANG}/${NAM}`}
      />

      {(rViec.loi ?? rDuAn.loi) && <Loi loi={(rViec.loi ?? rDuAn.loi)!} />}
      {!demo && rViec.dangTai && <DangTai />}

      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Việc đến hạn trong tháng" value={dem.tong} />
        <Stat label="Đã xong" value={`${dem.xong} / ${dem.tong}`} />
        <Stat label="Quá hạn chưa xong" value={dem.tre} tone={dem.tre ? "red" : undefined} />
        <Stat label="Chờ người xem" value={dem.choNguoi} />
      </div>

      <Card pad={false} className="overflow-hidden">
        <div className="grid grid-cols-7 border-b border-zinc-200 text-[12px] font-semibold text-zinc-500 dark:border-zinc-800">
          {["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "CN"].map((d) => (
            <div key={d} className="px-3 py-2.5">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {Array.from({ length: offset }, (_, i) => (
            <div key={`e${i}`} className="min-h-[86px] border-b border-r border-zinc-100 bg-zinc-50/50 dark:border-zinc-800 dark:bg-zinc-800/20" />
          ))}
          {Array.from({ length: DAYS }, (_, i) => i + 1).map((d) => (
            <div
              key={d}
              className={`min-h-[86px] border-b border-r border-zinc-100 p-2 dark:border-zinc-800 ${
                d === TODAY ? "ring-2 ring-inset ring-ask-400" : ""
              }`}
            >
              <div className={`text-[11px] tabular-nums ${d === TODAY ? "font-semibold text-ask-600" : "text-zinc-400"}`}>
                {String(d).padStart(2, "0")}
                {d === TODAY && " · hôm nay"}
              </div>
              <div className="mt-1 space-y-1">
                {(marks[d] ?? []).map((m) => (
                  <div
                    key={m.name}
                    className={`truncate rounded-md px-1.5 py-0.5 text-[10px] font-medium ring-1 ring-inset ${
                      m.tone === "red"
                        ? "bg-ember-50 text-ember-700 ring-ember-200 dark:bg-ember-500/10 dark:text-ember-300 dark:ring-ember-500/25"
                        : m.tone === "violet"
                        ? "bg-aqua-50 text-aqua-700 ring-aqua-200 dark:bg-aqua-500/10 dark:text-aqua-300 dark:ring-aqua-500/25"
                        : "bg-zinc-100 text-zinc-600 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700"
                    }`}
                  >
                    {m.name}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card className="mt-4">
        {/* Khối này từng đóng cứng đúng một việc quá hạn của một khách thật.
            Giờ liệt kê mọi việc quá hạn chưa xong trong tháng đang xem. */}
        <SectionTitle
          title="Quá hạn chưa xong"
          right={<Badge tone={quaHan.length ? "red" : "zinc"}>{quaHan.length}</Badge>}
        />
        {quaHan.length === 0 ? (
          <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
            Không có việc nào quá hạn trong tháng này.
          </p>
        ) : (
          <div className="space-y-2">
            {quaHan.map((v) => (
              <div
                key={v.id}
                className="flex items-center gap-3 rounded-xl bg-ask-50/60 px-3.5 py-3 dark:bg-ask-500/10"
              >
                <Icon name="alert" className="h-4 w-4 shrink-0 text-ember-600 dark:text-ember-400" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-medium text-zinc-900 dark:text-zinc-50">{v.ten}</div>
                  <div className="text-[12px] text-zinc-500 dark:text-zinc-400">
                    {(v.du_an_id && tenDuAn.get(v.du_an_id)) || "—"} · hạn {v.han}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

/* ---------------------------------------------------------- shared head */

export function ProjectHeader({
  active,
  tieuDe,
  moTa,
  the = [],
}: {
  active: string;
  tieuDe: string;
  moTa?: React.ReactNode;
  the?: { nhan: string; tone?: string }[];
}) {
  // Chỉ liệt kê tab CÓ màn thật. Bản mẫu có thêm "Điều phối" và "Lịch sử",
  // nhưng không màn nào trong app ứng với hai id ấy, nên bấm vào là lạc sang
  // trang trắng. Thà thiếu tab còn hơn có tab dẫn đi đâu không biết.
  const tabs: { id: string; label: string; icon: TenIcon }[] = [
    { id: "phong-lam-viec", label: "Phòng SEO", icon: "flow" },
    { id: "ke-hoach", label: "Mục tiêu & KPI", icon: "chart" },
    { id: "ho-so-du-an", label: "Hồ sơ", icon: "doc" },
    { id: "agent", label: "Agent", icon: "bot" },
  ];
  return (
    <div className="mb-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-2xl">
            {tieuDe}
          </h1>
          {moTa && <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">{moTa}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {the.map((t) => (
            <Badge key={t.nhan} tone={t.tone}>
              {t.nhan}
            </Badge>
          ))}
        </div>
      </div>
      <div className="mt-4 flex gap-1 overflow-x-auto border-b border-zinc-200 dark:border-zinc-800">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            /* Bản mẫu để các tab này là <span>: nhìn như bấm được mà bấm không
               đi đâu. Đổi sang <button> đổi hash, đúng cách app chuyển màn. */
            onClick={() => {
              window.location.hash = `#/${t.id}`;
            }}
            aria-current={t.id === active ? "page" : undefined}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-3 py-2 text-[13px] font-medium transition ${
              t.id === active
                ? "border-ask-600 text-ask-700 dark:text-ask-400"
                : "border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
            }`}
          >
            <Icon name={t.icon} className="h-3.5 w-3.5" />
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}
