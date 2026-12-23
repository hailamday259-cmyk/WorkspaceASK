import { useMemo, useState } from "react";
import { Badge, Card, Empty, Icon, PageHead, Progress, SectionTitle, Select, Stat, Tabs } from "./seodoUi";
import { MY_TASKS, SESSIONS } from "./seodoData";
import { useAuth } from "../../lib/auth";
import { useDinhMuc, useDuAn, useHoSoTatCa, useMucHoSo, usePhienChat, useViec, useViecCuaToi } from "../../hooks/useDuLieu";
import { demViec, phongTheoNhom } from "../../lib/ganDuLieu";
import { tienDoSetup } from "../../lib/khachHang";
import { HanMucAI } from "../HanMucAI";
import { duongDan } from "../../lib/diaChi";
import { DangTai, Loi } from "../TrangThai";
import { NopBai } from "../NopBai";
import * as Q from "../../lib/queries";
import type { TrangThaiViec, Viec } from "../../lib/database.types";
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
  const [hienHanMuc, setHienHanMuc] = useState(false);
  const [agent, setAgent] = useState("Agent tự chọn");
  const [sent, setSent] = useState<string[]>([]);

  // Bốn ô thống kê và danh sách phòng trước đây là hằng số chép tay (0, 2, 0,
  // 0) — nhìn như số thật. Giờ đếm từ bảng việc.
  const { demo, toi } = useAuth();
  const rViec = useViec();
  const rDuAn = useDuAn();
  const rDinhMuc = useDinhMuc();
  const rHoSo = useHoSoTatCa();
  const rMuc = useMucHoSo();
  // Thanh này trước đây ghi cứng "17% · còn 5 việc" — số bịa, không đổi dù có
  // bao nhiêu dự án hay đã duyệt bao nhiêu mục. Giờ đếm từ bảng hồ sơ.
  const tienDo = tienDoSetup(
    rDuAn.duLieu ?? [], rHoSo.duLieu ?? [], (rMuc.duLieu ?? []).length,
  );
  const homNay = new Date().toISOString().slice(0, 10);
  const viecThat = rViec.duLieu ?? [];
  const dem = demViec(viecThat, homNay);
  const phong = demo
    ? HOME_ROOMS
    : phongTheoNhom(viecThat, rDuAn.duLieu ?? [], rDinhMuc.duLieu ?? []);
  const xongHomNay = viecThat.filter(
    (v) => v.trang_thai === "xong" && (v.xong_luc ?? "").slice(0, 10) === homNay,
  ).length;
  const choToiDuyet = viecThat.filter(
    (v) => v.trang_thai === "cho_nguoi" && (!toi || v.nguoi_lam_id === toi.id),
  ).length;

  const samples = [
    "Lên kế hoạch 4 bài SEO tháng này cho dự án Dự án D, giao @content1 bài đầu tiên",
    "Tóm tắt tình hình dự án tuần này: xong gì, vướng gì, cần tôi quyết gì",
    "Lập báo cáo SEO tháng 12 gửi khách DA-B",
  ];

  /**
   * Chuyển câu sang màn Chat rồi gửi luôn ở đó.
   *
   * Bản cũ chỉ nhét câu vào một mảng trong bộ nhớ rồi xoá ô đi: không gọi AI,
   * không tạo việc, không có tiến trình nào. Gõ xong thấy ô trống nên tưởng
   * đã gửi, mà thật ra không có gì xảy ra cả.
   *
   * Không dựng lại bộ chat ở đây: màn Chat đã có đủ hiểu câu, xác nhận, chạy
   * việc và hiện tiến trình từng bước. Hai bộ chat song song là hai chỗ phải
   * sửa, rồi lệch nhau.
   */
  function send() {
    const cau = msg.trim();
    if (!cau) return;
    setSent((s) => [cau, ...s]);
    setMsg("");
    window.location.hash = duongDan("chat", { hoi: cau });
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
            {tienDo ? (
              <>
                Lộ trình setup: <span className="tabular-nums">{tienDo.phanTram}%</span>
                {" · còn "}{tienDo.conLai}/{tienDo.tong} mục hồ sơ chưa duyệt
              </>
            ) : (
              "Lộ trình setup: chưa có dự án nào để điền hồ sơ"
            )}
          </div>
          {tienDo && (
            <div className="mt-1.5 max-w-sm">
              <Progress value={tienDo.phanTram} tone="amber" />
            </div>
          )}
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
            Nhắn việc như nói với một đồng nghiệp. Ghi tên khách trong câu («Dự án D: kiểm lỗi 404 website») là việc vào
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
            placeholder="Ví dụ: Lên kế hoạch 4 bài SEO tháng này cho dự án Dự án D, giao cho @content1 bài đầu tiên."
            className="w-full resize-none bg-transparent px-5 pt-5 text-[15px] leading-relaxed text-zinc-800 outline-none placeholder:text-zinc-400 dark:text-zinc-100 dark:placeholder:text-zinc-600"
          />
          <div className="flex flex-wrap items-center gap-2 border-t border-zinc-100 px-3 py-2.5 dark:border-zinc-800">
            {/* Đính kèm tệp nằm ở màn Chat, nơi đọc được tệp và hiện tên ra.
                Bản mẫu để nút này không làm gì, bấm vào không có phản hồi. */}
            <button
              type="button"
              onClick={() => { window.location.hash = duongDan("chat", { hoi: msg.trim() || undefined }); }}
              title="Đính kèm tệp ở màn Chat"
              className="rounded-lg p-2 text-zinc-500 transition hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Thêm tệp">
              <Icon name="plus" />
            </button>
            <button className="rounded-lg p-2 text-zinc-500 transition hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Nói thay gõ">
              <Icon name="mic" />
            </button>
            <Select value={project} onChange={setProject} options={PROJECT_OPTIONS} />
            <Select value={model} onChange={setModel} options={["Model mặc định", "Opus 5.5", "Sonnet 5.5", "Haiku 5.5"]} />
            <Select value={agent} onChange={setAgent} options={AGENT_OPTIONS} className="hidden md:block" />
            {/* Bản mẫu có đồng hồ "5 giờ 41% · tuần 26%". Con số đó bịa:
                OpenAI không có khái niệm cửa sổ 5 giờ hay phần trăm tuần. Nay
                thay bằng số THẬT — hạn mức theo phút, đọc từ header của lần
                gọi model gần nhất — và nói rõ số đọc lúc nào. */}
            <button
              type="button"
              onClick={() => setHienHanMuc((v) => !v)}
              aria-expanded={hienHanMuc}
              className="rounded-lg px-2.5 py-1.5 text-[12.5px] text-zinc-500 transition hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              Hạn mức AI
            </button>
            <button
              onClick={send}
              disabled={!msg.trim()}
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-ask-600 px-3.5 py-2 text-[13px] font-medium text-white transition enabled:hover:bg-ask-700 disabled:cursor-not-allowed disabled:opacity-40 lg:ml-0"
            >
              <Icon name="send" className="h-3.5 w-3.5" /> Gửi
            </button>
          </div>
        </Card>

        {hienHanMuc && (
          <Card className="mt-2 p-3.5">
            <p className="text-[13px] font-medium text-zinc-800 dark:text-zinc-100">
              Hạn mức AI
            </p>
            <HanMucAI />
          </Card>
        )}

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
        <Stat label="AI đang chạy" value={demo ? 0 : dem.aiChay} onClick={() => go("chat")} />
        <Stat
          label="Việc trễ hạn"
          value={demo ? 0 : dem.tre}
          tone={!demo && dem.tre ? "red" : undefined}
          onClick={() => go("bang-viec")}
        />
        <Stat label="Chờ bạn xem" value={demo ? 0 : choToiDuyet} onClick={() => go("viec-cua-toi")} />
        <Stat label="Việc đã xong hôm nay" value={demo ? 0 : xongHomNay} onClick={() => go("viec-cua-toi")} />
      </div>

      <div>
        <SectionTitle title="Các phòng" sub="Phòng đang ngủ — nhắn vào là mở lại, vẫn nhớ chuyện cũ." />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {phong.map((r, i) => (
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

  // Bảng phien_chat không có cột trạng thái hay "máy agent" như bản mẫu bịa ra,
  // nên bộ lọc trạng thái bị bỏ và mỗi phiên hiện số tin nhắn có thật.
  const { demo } = useAuth();
  const rPhien = usePhienChat();
  const rDuAn = useDuAn();
  const tenDuAn = useMemo(
    () => new Map((rDuAn.duLieu ?? []).map((d) => [d.id, d.ma])),
    [rDuAn.duLieu],
  );

  const list = useMemo(() => {
    if (demo) {
      return SESSIONS.filter(
        (s) =>
          (filter === "Mọi trạng thái" || s.status === filter) &&
          (s.title + s.excerpt).toLowerCase().includes(q.toLowerCase()),
      );
    }
    return (rPhien.duLieu ?? [])
      .map((p) => ({
        id: p.id.slice(0, 8),
        title: p.tieu_de || "(chưa đặt tên)",
        status: `${p.tin_nhan?.[0]?.count ?? 0} tin nhắn`,
        project: (p.du_an_id && tenDuAn.get(p.du_an_id)) || "Không thuộc dự án",
        time: new Date(p.sua_luc).toLocaleString("vi-VN"),
        excerpt: "",
        machine: "",
      }))
      .filter((s) => s.title.toLowerCase().includes(q.toLowerCase()));
  }, [demo, rPhien.duLieu, tenDuAn, filter, q]);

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
        {demo && (
          <Select
            value={filter}
            onChange={setFilter}
            options={["Mọi trạng thái", "Agent đang làm", "Chờ bạn", "Chờ duyệt", "Chờ máy agent", "Xong", "Lỗi"]}
          />
        )}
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

      {!demo && rPhien.loi && <Loi loi={rPhien.loi} />}
      {!demo && rPhien.dangTai && <DangTai />}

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
            {s.excerpt && (
              <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-zinc-500 dark:text-zinc-400">{s.excerpt}</p>
            )}
            {s.machine && (
              <div className="mt-2 flex items-center gap-1.5 text-[12px] text-zinc-400">
                <Icon name="server" className="h-3.5 w-3.5" /> {s.machine}
              </div>
            )}
          </Card>
        ))}
        {list.length === 0 && <Empty text="Không có cuộc chat nào khớp bộ lọc." />}
      </div>

      <p className="mt-4 text-xs text-zinc-400 dark:text-zinc-500">
        Phiên được lưu toàn văn. Theo luật truy cập đang bật trong cơ sở dữ liệu, mỗi người chỉ
        đọc được phiên của chính mình; riêng Quản trị đọc được phiên của mọi người. Nếu công ty
        muốn Quản lý cũng xem được phiên của người trong đội thì phải sửa luật truy cập bảng
        phien_chat, không phải sửa màn này.
      </p>
    </div>
  );
}

/* --------------------------------------------------------- Việc của tôi */

type OViec = { khoa: string; ten: string; han: string; duAn: string; xong: boolean; id: string | null; chuanMa: string | null };

const NHAN_HAN = (d: string | null) => {
  if (!d) return "chưa đặt hạn";
  const [y, m, g] = d.split("-");
  return `${g}/${m}${y !== String(new Date().getFullYear()) ? "/" + y : ""}`;
};

export function MyTasksView() {
  const { demo, toi } = useAuth();
  const [tab, setTab] = useState("can_lam");
  const [doneDemo, setDoneDemo] = useState<string[]>([]);
  const [dangLuu, setDangLuu] = useState<string | null>(null);
  const [loiLuu, setLoiLuu] = useState<string | null>(null);
  // Việc nào đang mở bàn làm việc. Mở một việc một lúc: mở nhiều thì mỗi việc
  // kéo thêm ba truy vấn, và màn hình dài ra tới mức không ai đọc nổi.
  const [moViec, setMoViec] = useState<string | null>(null);

  const { duLieu: viec, dangTai, loi, taiLai } = useViecCuaToi();
  const { duLieu: duAn } = useDuAn();

  const tenDuAn = useMemo(() => {
    const m = new Map<string, string>();
    (duAn ?? []).forEach((d) => m.set(d.id, d.ten));
    return m;
  }, [duAn]);

  // Chia việc thật vào 4 nhóm theo trạng thái và ngày bắt đầu.
  const nhom = useMemo(() => {
    const hn = new Date().toISOString().slice(0, 10);
    const rong: Record<string, OViec[]> = { can_duyet: [], can_lam: [], sap_lam: [], cho_khac: [] };
    if (demo) {
      rong.can_lam = MY_TASKS.map((t) => ({
        khoa: t.name + t.due, ten: t.name, han: t.due, duAn: t.project,
        xong: doneDemo.includes(t.name + t.due), id: null, chuanMa: null,
      }));
      return rong;
    }
    for (const v of (viec ?? []) as Viec[]) {
      const o: OViec = {
        khoa: v.id, ten: v.ten, han: NHAN_HAN(v.han),
        duAn: v.du_an_id ? (tenDuAn.get(v.du_an_id) ?? "—") : "Việc chung",
        xong: v.trang_thai === "xong", id: v.id, chuanMa: v.chuan_ma,
      };
      if (v.trang_thai === "cho_nguoi") rong.can_duyet.push(o);
      else if (v.trang_thai === "dang_dung" || v.trang_thai === "ai_dang_chay") rong.cho_khac.push(o);
      else if (v.bat_dau && v.bat_dau > hn) rong.sap_lam.push(o);
      else if (v.trang_thai !== "huy") rong.can_lam.push(o);
    }
    return rong;
  }, [demo, viec, doneDemo, tenDuAn]);

  async function doiXong(o: OViec) {
    if (demo || !o.id) {
      setDoneDemo((d) => (d.includes(o.khoa) ? d.filter((x) => x !== o.khoa) : [...d, o.khoa]));
      return;
    }
    setDangLuu(o.id);
    setLoiLuu(null);
    const moi: TrangThaiViec = o.xong ? "chua_lam" : "xong";
    try {
      await Q.datTrangThai(o.id, moi);
      taiLai();
    } catch (e) {
      setLoiLuu(e instanceof Error ? e.message : String(e));
    } finally {
      setDangLuu(null);
    }
  }

  const MO_TA: Record<string, { title: string; sub: string }> = {
    can_duyet: { title: "Cần tôi duyệt", sub: "AI hoặc đồng nghiệp đã làm xong, đang chờ bạn xem và bấm Duyệt hoặc Trả về." },
    can_lam: { title: "Cần tôi làm", sub: "Việc phải làm ngay: bị trả lại, bị lỗi, agent đang hỏi lại, việc được giao đã tới ngày. Trễ hạn đứng đầu." },
    sap_lam: { title: "Tôi sắp làm", sub: "Việc đã giao cho bạn nhưng chưa tới ngày bắt đầu." },
    cho_khac: { title: "Đang chờ người khác", sub: "Bạn đã gửi, đang chờ người khác duyệt. Chỉ để theo dõi." },
  };
  const g = { ...MO_TA[tab], items: nhom[tab] };
  const tong = nhom.can_duyet.length + nhom.can_lam.length;

  return (
    <div>
      <PageHead
        title="Việc của tôi"
        sub={
          demo
            ? "Bạn có 16 việc cần duyệt hoặc cần làm ngay. Mọi việc liên quan tới bạn ở mọi dự án, chia theo nhóm."
            : `Bạn có ${tong} việc cần duyệt hoặc cần làm ngay${toi ? ", " + toi.ho_ten : ""}. Mọi việc liên quan tới bạn ở mọi dự án, chia theo nhóm.`
        }
      />
      <div className="mb-5">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { id: "can_duyet", label: "Cần tôi duyệt", count: nhom.can_duyet.length },
            { id: "can_lam", label: "Cần tôi làm", count: nhom.can_lam.length },
            { id: "sap_lam", label: "Tôi sắp làm", count: nhom.sap_lam.length },
            { id: "cho_khac", label: "Đang chờ người khác", count: nhom.cho_khac.length },
          ]}
        />
      </div>

      {loiLuu && (
        <div className="mb-3">
          <Loi loi={loiLuu} />
        </div>
      )}

      <Card pad={false}>
        <div className="border-b border-zinc-100 px-5 py-4 dark:border-zinc-800">
          <h2 className="font-semibold text-zinc-900 dark:text-zinc-50">{g.title}</h2>
          <p className="mt-0.5 text-[13px] text-zinc-500 dark:text-zinc-400">{g.sub}</p>
        </div>

        {dangTai ? (
          <div className="px-5">
            <DangTai />
          </div>
        ) : loi ? (
          <div className="p-5">
            <Loi loi={loi} taiLai={taiLai} />
          </div>
        ) : g.items.length === 0 ? (
          <div className="p-5">
            <Empty text="Không có việc nào." />
          </div>
        ) : (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {g.items.map((t) => (
              <li key={t.khoa} className="px-5 py-3">
                <div className="flex items-center gap-3">
                <button
                  onClick={() => doiXong(t)}
                  disabled={dangLuu === t.id}
                  aria-pressed={t.xong}
                  aria-label={t.xong ? "Bỏ đánh dấu xong" : "Đánh dấu xong"}
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition disabled:opacity-40 ${
                    t.xong
                      ? "border-emerald-500 bg-emerald-500 text-white"
                      : "border-zinc-300 hover:border-ask-400 dark:border-zinc-600"
                  }`}
                >
                  {t.xong && <Icon name="check" className="h-3 w-3" />}
                </button>
                <div className="min-w-0 flex-1">
                  <div className={`truncate text-[14px] ${t.xong ? "text-zinc-400 line-through" : "text-zinc-800 dark:text-zinc-100"}`}>
                    {t.ten}
                  </div>
                  <div className="mt-0.5 text-[12px] text-zinc-400">
                    Hạn {t.han} · {t.duAn}
                  </div>
                </div>
                <Badge tone={t.xong ? "emerald" : "amber"}>{t.xong ? "Xong" : "Chờ bạn"}</Badge>
                {t.id && !demo && (
                  <button
                    onClick={() => setMoViec(moViec === t.id ? null : t.id)}
                    aria-expanded={moViec === t.id}
                    className="shrink-0 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[12px] font-medium text-zinc-600 transition hover:border-ask-300 hover:text-ask-700 dark:border-zinc-700 dark:text-zinc-300"
                  >
                    {moViec === t.id ? "Đóng" : "Chuẩn & nộp bài"}
                  </button>
                )}
                </div>
                {t.id && moViec === t.id && (
                  <div className="mt-3">
                    <NopBai
                      viecId={t.id}
                      tenViec={t.ten}
                      chuanBanDau={t.chuanMa}
                      onDoiChuan={() => taiLai()}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
