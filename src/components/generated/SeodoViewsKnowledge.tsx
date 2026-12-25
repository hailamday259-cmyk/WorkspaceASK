import React, { useMemo, useState } from "react";
import { Badge, Card, Empty, Icon, PageHead, Progress, SectionTitle, Select, Stat, Tabs, Td, Th } from "./seodoUi";
import { COMPASS, GUIDES, SETUP_PROJECTS, SKILL_SAMPLES, TEACH_QUEUE } from "./seodoData";
import { quyen, useAuth } from "../../lib/auth";
import { useBaiHoc, useChuan, useDinhMuc } from "../../hooks/useDuLieu";
import * as Q from "../../lib/queries";
import { ChuaNoi, DangTai, Loi } from "../TrangThai";
import { chuanThanhThe } from "../../lib/ganDuLieu";
import { NhapSkill } from "../NhapSkill";
import { NapSkillCoSan } from "../NapSkillCoSan";
import { SKILL_CO_SAN } from "../../lib/skillCoSan";
import { NapDinhMuc } from "../NapDinhMuc";
import { SoanLichTuDong } from "../SoanLichTuDong";

/* --------------------------------------------------------------- Agent */

export function SkillView() {
  const [agent, setAgent] = useState("Mọi skill");
  const [q, setQ] = useState("");

  // Bản mẫu khoe "121 skill trên GitHub". Thật ra kho skill của app nằm ở bảng
  // chuan_skill, nạp bằng `npm run nap-chuan`, và mỗi bước có bao nhiêu luật là
  // đếm được từ bảng bai_hoc.
  const { demo, toi } = useAuth();
  const rChuan = useChuan();
  const rBaiHoc = useBaiHoc();

  const the = useMemo(
    () => chuanThanhThe(rChuan.duLieu ?? [], rBaiHoc.duLieu ?? []),
    [rChuan.duLieu, rBaiHoc.duLieu],
  );
  const rows = useMemo(() => {
    if (demo) {
      return SKILL_SAMPLES.filter(
        (s) => (agent === "Mọi skill" || s.agent === agent) && (s.name + s.when).toLowerCase().includes(q.toLowerCase())
      );
    }
    const daCo = new Set(the.map((c) => c.ma));
    // Hiện CẢ skill chưa nạp, đánh dấu rõ. Bảng trống làm người dùng tưởng
    // skill bị xoá, mà thật ra chỉ là chưa chạy tệp seed.
    const chuaNap = SKILL_CO_SAN.filter((s) => !daCo.has(s.ma)).map((s) => ({
      name: s.ma, when: s.ten, agent: "có trong mã nguồn", state: "chưa nạp",
    }));
    return [
      ...the.map((c) => ({
        name: c.ma,
        when: c.ten,
        agent: `${c.soLuat} luật đang dùng`,
        state: c.dangDung ? `phiên bản ${c.phienBan}` : "đã tắt",
      })),
      ...chuaNap,
    ].filter((r) => (r.when + r.name).toLowerCase().includes(q.toLowerCase()));
  }, [demo, the, agent, q]);
  const agents = ["Mọi skill", ...Array.from(new Set(SKILL_SAMPLES.map((s) => s.agent)))];

  const dangDung = the.filter((c) => c.dangDung).length;
  const tongLuat = the.reduce((n, c) => n + c.soLuat, 0);

  return (
    <div>
      <PageHead
        title="Kho skill"
        sub="Chuẩn nghề trong bảng chuan_skill. Mỗi bước kèm các luật Kaizen đang áp dụng cho nó. Nhập thêm bằng nút dưới đây, hoặc bằng lệnh npm run nap-chuan."
      />

      {!demo && <NhapSkill daCo={the.map((c) => c.ma)} />}

      {/* Kho thiếu skill KHÔNG có nghĩa là skill bị xoá: danh sách nằm sẵn
          trong mã nguồn, hiện ra đây và nạp được bằng một nút. */}
      {!demo && !rChuan.dangTai && (
        <NapSkillCoSan daCo={the.map((c) => c.ma)} duocNap={quyen(toi?.vai_tro).duyetDuoc} />
      )}

      {(rChuan.loi ?? rBaiHoc.loi) && <Loi loi={(rChuan.loi ?? rBaiHoc.loi)!} />}
      {!demo && rChuan.dangTai && <DangTai />}

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Stat label="Tổng bước chuẩn" value={demo ? 121 : rows.length} hint={demo ? "trong chuan_skill" : `${the.length} đã nạp vào chuan_skill`} />
        <Stat label="Đang dùng" value={demo ? 118 : dangDung} />
        <Stat label="Luật Kaizen đang áp dụng" value={demo ? 3 : tongLuat} />
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Select value={agent} onChange={setAgent} options={agents} />
        <div className="relative ml-auto min-w-[200px]">
          <Icon name="search" className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm skill"
            className="w-full rounded-lg border border-zinc-200 bg-white py-1.5 pl-8 pr-3 text-[13px] outline-none focus:border-ask-400 focus:ring-2 focus:ring-ask-100 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:ring-ask-500/20"
          />
        </div>
      </div>

      <Card pad={false} className="overflow-x-auto">
        <table className="w-full min-w-[760px]">
          <thead>
            <tr>
              <Th>{demo ? "Skill" : "Mã bước"}</Th>
              <Th>{demo ? "Dùng khi" : "Tên bước"}</Th>
              <Th>{demo ? "Agent dùng" : "Luật Kaizen"}</Th>
              <Th>Trạng thái</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.name} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                <Td className="font-mono text-[12px] text-zinc-800 dark:text-zinc-100">{s.name}</Td>
                <Td className="max-w-[460px] text-zinc-600 dark:text-zinc-300">{s.when}</Td>
                <Td className="whitespace-nowrap text-zinc-600 dark:text-zinc-300">{s.agent}</Td>
                <Td>
                  <Badge tone={s.state === "đã tắt" ? "zinc" : s.state === "chưa nạp" ? "amber" : "emerald"}>{s.state}</Badge>
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <div className="p-5">
            <Empty text={demo ? "Không có skill nào khớp." : "Chưa nạp chuẩn nghề nào. Chạy npm run nap-chuan rồi nạp tệp seed vào Supabase."} />
          </div>
        )}
      </Card>
      {demo && <p className="mt-3 text-xs text-zinc-400">Bảng hiển thị 12 skill tiêu biểu trong tổng số 121.</p>}
    </div>
  );
}

/* --------------------------------------------------------------- Tự động */

export function AutomationView() {
  const { toi } = useAuth();
  const [tab, setTab] = useState("lap");
  const [text, setText] = useState("");
  const [jobs, setJobs] = useState<string[]>([]);
  const samples = [
    "Báo cáo hằng ngày cho từng khách lúc 17 giờ",
    "Khách E thứ Hai 8 giờ gửi báo cáo tuần",
    "Ngày 1 hằng tháng 9 giờ tổng hợp KPI tháng trước",
  ];

  return (
    <div>
      <PageHead
        title="Tự động"
        sub="Mọi việc hệ thống tự chạy theo lịch, ở một chỗ: xem lần tới, lần gần nhất, lịch sử từng lần chạy; bật, tạm dừng, chạy ngay."
      />

      <div className="mb-4">
        <SoanLichTuDong duocChay={quyen(toi?.vai_tro).laQuanTri} />
      </div>

      <ChuaNoi canGi="bảng lịch tự động đầy đủ và bộ hẹn giờ trong app — hiện lượt soạn lịch và lượt quét Kaizen chạy bằng webhook bên ngoài" />
      <div className="mb-4">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { id: "lap", label: "Việc lặp của agent", count: jobs.length },
            { id: "luong", label: "Luồng dự án", count: 0 },
            { id: "quy-tac", label: "Quy tắc khi… thì…", count: 0 },
          ]}
        />
      </div>

      <Card className="mb-4">
        <div className="mb-1 flex items-center gap-2">
          <Icon name="clock" className="h-4 w-4 text-ask-600" />
          <h2 className="font-semibold text-zinc-900 dark:text-zinc-50">Nói việc cần tự động</h2>
        </div>
        <p className="mb-3 text-[13px] text-zinc-500 dark:text-zinc-400">
          Gõ một câu: việc gì, bao lâu một lần, mấy giờ, cho khách nào (hoặc «từng khách»). Gửi là đặt lịch luôn.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && text.trim()) {
                setJobs((j) => [text.trim(), ...j]);
                setText("");
              }
            }}
            placeholder="Ví dụ: Báo cáo hằng ngày cho từng khách lúc 17 giờ"
            className="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-[13px] outline-none focus:border-ask-400 focus:ring-2 focus:ring-ask-100 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:ring-ask-500/20"
          />
          <button
            onClick={() => {
              if (!text.trim()) return;
              setJobs((j) => [text.trim(), ...j]);
              setText("");
            }}
            disabled={!text.trim()}
            className="rounded-lg bg-ask-600 px-3.5 py-2 text-[13px] font-medium text-white transition enabled:hover:bg-ask-700 disabled:opacity-40"
          >
            Gửi
          </button>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {samples.map((s) => (
            <button
              key={s}
              onClick={() => setText(s)}
              className="rounded-full border border-zinc-200 px-2.5 py-1 text-[12px] text-zinc-600 transition hover:border-ask-300 hover:text-ask-700 dark:border-zinc-700 dark:text-zinc-300"
            >
              {s}
            </button>
          ))}
        </div>
      </Card>

      {jobs.length === 0 ? (
        <Empty text="Chưa có việc lặp nào." />
      ) : (
        <Card pad={false}>
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {jobs.map((j, i) => (
              <li key={i} className="flex items-center gap-3 px-5 py-3">
                <Icon name="clock" className="h-4 w-4 shrink-0 text-zinc-400" />
                <span className="min-w-0 flex-1 truncate text-[13px] text-zinc-800 dark:text-zinc-100">{j}</span>
                <Badge tone="emerald">Đang bật</Badge>
                <button
                  onClick={() => setJobs((x) => x.filter((_, k) => k !== i))}
                  className="rounded-lg border border-zinc-200 px-2.5 py-1 text-[12px] text-zinc-500 transition hover:border-ask-300 hover:text-ask-600 dark:border-zinc-700"
                >
                  Tạm dừng
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

/* ------------------------------------------------------------ Dạy skill */

export function TeachView() {
  const [kind, setKind] = useState("Mọi loại");

  // Hàng chờ duyệt thật là các bài học Kaizen ở trạng thái cho_duyet, do lần quét
  // đêm rút ra. Bản mẫu đếm cứng "61 chờ duyệt" với ba loại không có trong CSDL.
  const { demo, toi } = useAuth();
  const rBaiHoc = useBaiHoc();
  const [dangDoi, setDangDoi] = useState<string | null>(null);
  const [loiDoi, setLoiDoi] = useState<string | null>(null);
  const duocDuyet = quyen(toi?.vai_tro).duyetDuoc;

  const choDuyet = useMemo(
    () => (rBaiHoc.duLieu ?? []).filter((b) => b.trang_thai === "cho_duyet"),
    [rBaiHoc.duLieu],
  );

  async function doiTrangThai(id: string, tt: "dang_dung" | "bo") {
    setDangDoi(id);
    setLoiDoi(null);
    try {
      if (!toi) throw new Error("Chưa đăng nhập.");
      await Q.datTrangThaiBaiHoc(id, tt, toi.id);
      await rBaiHoc.taiLai();
    } catch (e) {
      setLoiDoi(e instanceof Error ? e.message : String(e));
    } finally {
      setDangDoi(null);
    }
  }

  const rows = demo
    ? TEACH_QUEUE.filter((t) => kind === "Mọi loại" || t.kind === kind)
    : choDuyet.map((b) => ({
        kind: "Bài học ★",
        from: b.chuan_ma ? `Bước ${b.chuan_ma}` : "Chưa gắn bước",
        review: `đã gặp ${b.so_lan_gap} lần`,
        tone: b.so_lan_gap > 2 ? "red" : "amber",
        content: b.noi_dung,
        target: b.chuan_ma ?? "—",
        id: b.id,
      }));

  return (
    <div>
      <PageHead title="Dạy skill" sub="Mọi lời dạy cho agent đi qua đây trước khi vào kho chung." />

      <Card className="mb-5">
        <SectionTitle title="Từ đâu tới, ai duyệt, ghi vào đâu" />
        <ol className="space-y-2 text-[13px] text-zinc-600 dark:text-zinc-300">
          <li className="flex gap-2">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-[11px] font-semibold text-zinc-500 dark:bg-zinc-800">1</span>
            <span><b className="text-zinc-900 dark:text-zinc-50">Bình luận trong việc</b> — nút «Dạy skill» dưới mỗi tin của agent, gõ «+ …», hoặc lý do khi gõ «sửa: …» để trả về.</span>
          </li>
          <li className="flex gap-2">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-[11px] font-semibold text-zinc-500 dark:bg-zinc-800">2</span>
            <span><b className="text-zinc-900 dark:text-zinc-50">Đề xuất của nhân sự</b> — trang Dạy agent, mọi vai gửi được.</span>
          </li>
          <li className="flex gap-2">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-[11px] font-semibold text-zinc-500 dark:bg-zinc-800">3</span>
            <span><b className="text-zinc-900 dark:text-zinc-50">Bài học ★</b> — bài học đánh dấu sao trong nhật ký, và bài học AI tự rút ra khi bị trả về.</span>
          </li>
        </ol>
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-zinc-50 px-3.5 py-3 text-[12px] text-zinc-600 dark:bg-zinc-800/60 dark:text-zinc-300">
          <Badge>Nguồn</Badge>
          <Icon name="chevron" className="h-3.5 w-3.5 text-zinc-400" />
          <Badge tone="violet">Agent Phản biện soát</Badge>
          <Icon name="chevron" className="h-3.5 w-3.5 text-zinc-400" />
          <Badge tone="amber">Quản lý hoặc Quản trị duyệt</Badge>
          <Icon name="chevron" className="h-3.5 w-3.5 text-zinc-400" />
          <Badge tone="emerald">Skill công ty · Gói ngành · Lời dặn của khách</Badge>
        </div>
      </Card>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-[13px] text-zinc-500 dark:text-zinc-400">
          Chờ duyệt {demo ? 61 : choDuyet.length}
          {demo && " · lọc:"}
        </span>
        {demo && (
          <Tabs
            value={kind}
            onChange={setKind}
            items={[
              { id: "Mọi loại", label: "Mọi loại", count: 61 },
              { id: "Bài học ★", label: "Bài học ★", count: 37 },
              { id: "Lời dạy trong chat", label: "Lời dạy trong chat", count: 4 },
              { id: "Skill mới", label: "Skill mới", count: 20 },
            ]}
          />
        )}
      </div>

      {rBaiHoc.loi && <Loi loi={rBaiHoc.loi} />}
      {loiDoi && <Loi loi={loiDoi} />}
      {!demo && rBaiHoc.dangTai && <DangTai />}
      {!demo && rows.length === 0 && !rBaiHoc.dangTai && (
        <Empty text="Không có bài học nào chờ duyệt. Lần quét Kaizen đêm sẽ thêm vào đây khi tìm thấy lỗi lặp." />
      )}

      <div className="space-y-3">
        {rows.map((t, i) => (
          <Card key={i}>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={t.kind === "Skill mới" ? "sky" : t.kind === "Lời dạy trong chat" ? "violet" : "amber"}>{t.kind}</Badge>
              <span className="text-[12px] text-zinc-400">{t.from}</span>
              <Badge tone={t.tone} className="ml-auto">{t.review}</Badge>
            </div>
            <p className="mt-2.5 text-[13px] leading-relaxed text-zinc-700 dark:text-zinc-200">{t.content}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
              <span className="text-[12px] text-zinc-400">Ghi vào</span>
              <span className="rounded-lg bg-zinc-100 px-2 py-1 font-mono text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                {t.target}
              </span>
              {demo || !("id" in t) ? (
                <span className="ml-auto text-[12px] text-zinc-400">Quản lý hoặc Quản trị duyệt</span>
              ) : duocDuyet ? (
                <span className="ml-auto flex gap-2">
                  <button
                    disabled={dangDoi === t.id}
                    onClick={() => doiTrangThai(String(t.id), "dang_dung")}
                    className="rounded-lg bg-ask-600 px-3 py-1.5 text-[12px] font-medium text-white transition hover:bg-ask-700 disabled:opacity-50"
                  >
                    {dangDoi === t.id ? "Đang lưu…" : "Duyệt, cho dùng"}
                  </button>
                  <button
                    disabled={dangDoi === t.id}
                    onClick={() => doiTrangThai(String(t.id), "bo")}
                    className="rounded-lg border border-zinc-200 px-3 py-1.5 text-[12px] font-medium text-zinc-600 transition hover:border-zinc-300 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300"
                  >
                    Bỏ
                  </button>
                </span>
              ) : (
                <span className="ml-auto text-[12px] text-zinc-400">Chỉ Quản lý hoặc Quản trị duyệt được</span>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- La bàn */

export function CompassView() {
  const [openCode, setOpenCode] = useState("C-CT-07");
  const detail: Record<string, React.ReactNode> = {
    "C-CT-07": (
      <table className="w-full">
        <thead>
          <tr>
            <Th>Luật</Th>
            <Th>Lý do, nguồn</Th>
          </tr>
        </thead>
        <tbody>
          {[
            ["Không nhận dự án khi không chắc mang lại doanh thu, hoặc khi chưa hiểu khách hàng", "4 nguyên tắc trên trang chủ"],
            ["Không báo cáo sai số liệu, không giấu rủi ro", "«Trung thực tuyệt đối»"],
            ["Không hứa con số ảo (số đơn, doanh thu, số khách)", "Cam kết trang Google Ads, ChatGPT Ads"],
            ["Không cam kết lên top 3 Google Maps", "Thứ hạng do Google quyết"],
            ["Không mua đánh giá, không viết review giả", "Chính sách Google cấm"],
            ["Không giữ tài khoản quảng cáo của khách, không nhận tiền quảng cáo hộ", "Tài khoản đứng tên doanh nghiệp"],
            ["Không xin mã xác minh, mật khẩu của khách", "FAQ Tạo hồ sơ Maps"],
            ["Không bịa số liệu, không dùng số ngoài C-CT-08", "Quy tắc thương hiệu nội bộ"],
          ].map(([a, b]) => (
            <tr key={a}>
              <Td className="text-zinc-800 dark:text-zinc-100">{a}</Td>
              <Td className="text-zinc-500">{b}</Td>
            </tr>
          ))}
        </tbody>
      </table>
    ),
  };

  return (
    <div>
      <PageHead
        title="La bàn công ty"
        sub="Định hướng chung của công ty, mọi agent đọc trước khi làm việc. Nội dung đúng như trên kho GitHub."
      />

      <ChuaNoi canGi="bảng la bàn (các mục nguyên tắc, luật và nguồn trích) trong CSDL" />
      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <Card pad={false} className="h-fit overflow-hidden">
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {COMPASS.map((c) => (
              <li key={c.code}>
                <button
                  onClick={() => setOpenCode(c.code)}
                  className={`flex w-full items-start gap-2.5 px-4 py-2.5 text-left transition ${
                    openCode === c.code ? "bg-ask-50/70 dark:bg-ask-500/10" : "hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                  }`}
                >
                  <span className="mt-0.5 font-mono text-[10px] text-zinc-400">{c.code}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] text-zinc-800 dark:text-zinc-100">{c.title}</span>
                    <span className="mt-0.5 block text-[11px] text-zinc-400">đổi {c.updated}</span>
                  </span>
                  <Badge tone={c.state === "Đã duyệt" ? "emerald" : c.state === "Chờ duyệt" ? "amber" : "zinc"}>
                    {c.state}
                  </Badge>
                </button>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          {(() => {
            const c = COMPASS.find((x) => x.code === openCode)!;
            return (
              <>
                <div className="mb-4">
                  <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                    <span className="mr-2 font-mono text-[12px] text-zinc-400">{c.code}</span>
                    {c.title}
                  </h2>
                  <p className="mt-1 font-mono text-[11px] text-zinc-400">
                    00-cong-ty/la-ban/{c.file} @ b45a02a · đổi {c.updated}
                  </p>
                </div>
                {detail[openCode] ?? (
                  <div className="space-y-3 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                    <p>
                      Nội dung mục này được đồng bộ nguyên văn từ kho GitHub. Mỗi mục gồm phần nội dung chính, khối
                      <b className="text-zinc-900 dark:text-zinc-50"> Lưu ý cho agent</b> (chỗ dữ liệu mâu thuẫn),
                      <b className="text-zinc-900 dark:text-zinc-50"> Cần Quản trị</b> (quyết định còn thiếu) và
                      <b className="text-zinc-900 dark:text-zinc-50"> Trang nguồn</b>.
                    </p>
                    <div className="rounded-xl border border-gold-200 bg-gold-50/60 p-3.5 dark:border-gold-500/25 dark:bg-gold-500/10">
                      <div className="mb-1 text-[12px] font-semibold text-gold-900 dark:text-gold-200">Cần Quản trị</div>
                      <p className="text-[13px] text-gold-900/80 dark:text-gold-200/80">
                        Chốt nội dung còn thiếu để agent dùng được mục này.
                      </p>
                    </div>
                  </div>
                )}
              </>
            );
          })()}
        </Card>
      </div>
    </div>
  );
}

/* ------------------------------------------------------- Lộ trình setup */

export function SetupView() {
  const { demo, toi } = useAuth();
  const rDinhMuc = useDinhMuc();
  const dinhMuc = rDinhMuc.duLieu ?? [];
  const theoNhom = useMemo(() => {
    const m = new Map<string, typeof dinhMuc>();
    for (const d of dinhMuc) {
      const k = d.nhom || "Chưa phân nhóm";
      m.set(k, [...(m.get(k) ?? []), d]);
    }
    return [...m.entries()];
  }, [dinhMuc]);

  return (
    <div>
      <PageHead
        title="Lộ trình setup của tôi"
        sub="Các việc cần làm để phần mềm và agent hiểu đủ về bạn và các dự án bạn phụ trách. Có dự án mới thì lộ trình tự thêm việc."
      />

      <SectionTitle
        title="Bước 1 · Định mức giờ cho từng loại việc"
        sub="Khi tạo việc từ chat mà câu không nói rõ số giờ, app tra bảng này theo tên việc. Bảng trống thì mọi việc đều bị tạm tính 2 giờ, và không màn nào báo cho bạn biết."
      />
      {!demo && (
        <NapDinhMuc
          daCo={dinhMuc.map((d) => d.ma)}
          duocNap={quyen(toi?.vai_tro).laQuanTri}
        />
      )}
      {rDinhMuc.dangTai && <DangTai />}
      {rDinhMuc.loi && <Loi loi={rDinhMuc.loi} />}
      {!rDinhMuc.dangTai && !rDinhMuc.loi && (
        <div className="mb-6 grid gap-3 sm:grid-cols-2">
          {theoNhom.map(([nhom, ds]) => (
            <Card key={nhom} className="!py-4">
              <div className="mb-2 flex items-baseline justify-between">
                <span className="font-medium text-zinc-900 dark:text-zinc-50">{nhom}</span>
                <span className="text-[12px] tabular-nums text-zinc-400">{ds.length} loại việc</span>
              </div>
              <ul className="space-y-1 text-[13px]">
                {ds.map((d) => (
                  <li key={d.ma} className="flex items-baseline justify-between gap-3">
                    <span className="text-zinc-700 dark:text-zinc-300">{d.ten}</span>
                    <span className="shrink-0 tabular-nums text-zinc-500 dark:text-zinc-400">
                      {Number(d.gio_uoc)}h
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}

      <ChuaNoi canGi="một bảng hồ sơ dự án (các ô thông tin của từng khách và trạng thái duyệt từng ô)" />

      <SectionTitle
        title="Bước 2 · Hồ sơ từng dự án bạn phụ trách"
        sub="Một dự án chỉ tính là xong khi mọi ô đã điền (không còn ô «cần hỏi khách») và mọi mục đã được duyệt."

      />
      <div className="space-y-2.5">
        {SETUP_PROJECTS.map((p) => (
          <Card key={p.code} className="flex flex-wrap items-center gap-4 !py-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gold-50 text-gold-600 dark:bg-gold-500/10 dark:text-gold-400">
              <Icon name="alert" />
            </span>
            <div className="min-w-[140px]">
              <div className="font-medium text-zinc-900 dark:text-zinc-50">{p.code}</div>
              <div className="text-[12px] text-zinc-400">{p.name}</div>
            </div>
            <div className="min-w-[180px] flex-1">
              <div className="mb-1 flex items-center justify-between text-[12px] text-zinc-500 dark:text-zinc-400">
                <span>Đầy đủ</span>
                <span className="tabular-nums">{p.percent}%</span>
              </div>
              <Progress value={p.percent} tone={p.percent > 40 ? "amber" : "red"} />
              <div className="mt-1.5 text-[11px] text-zinc-400">
                Còn {p.missing} ô thiếu{p.ask ? ` (${p.ask} ô cần hỏi khách)` : ""} · Đã duyệt {p.approved}/11 mục
              </div>
            </div>
            <button className="shrink-0 rounded-lg bg-ask-600 px-3 py-2 text-[12px] font-medium text-white transition hover:bg-ask-700">
              Điền ô thiếu
            </button>
          </Card>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------ Hồ sơ dự án 3 tầng */

export function ProfileView() {
  const [tier, setTier] = useState("t1");
  const fields = [
    { code: "C-DA-01", name: "Thẻ dự án", cells: ["Họ là ai, dự án làm gì", "Hồ sơ gốc"] },
    { code: "C-DA-02", name: "Phạm vi từng dịch vụ", cells: ["Phạm vi"] },
    { code: "C-DA-03", name: "KPI cam kết, mốc nghiệm thu", cells: ["Các KPI cam kết", "Mốc nghiệm thu, ghi chú", "Bộ từ khoá cam kết"] },
    { code: "C-DA-08", name: "Người duyệt phía khách", cells: ["Người duyệt phía khách"] },
    { code: "C-DA-12", name: "Tiêu chuẩn riêng", cells: ["Tiêu chuẩn riêng của khách", "Tiêu chuẩn content", "Tiêu chuẩn offpage"] },
  ];

  return (
    <div>
      <PageHead
        title="Thông tin hồ sơ dự án"
        sub="Phòng sản xuất điền 3 tầng của từng khách: tải hợp đồng để AI điền sẵn, điền phần còn thiếu, bấm Gửi duyệt. Quản trị bấm Đồng bộ lên GitHub. Không ghi mật khẩu, tài khoản đăng nhập hay khoá API."
      />
      <ChuaNoi canGi="bảng hồ sơ dự án 3 tầng: ô thông tin, người duyệt từng ô và lịch sử đồng bộ" />

      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <Card pad={false} className="h-fit overflow-hidden">
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {SETUP_PROJECTS.map((p, i) => (
              <li key={p.code}>
                <button
                  className={`w-full px-4 py-3 text-left transition ${
                    i === 0 ? "bg-ask-50/70 dark:bg-ask-500/10" : "hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-zinc-900 dark:text-zinc-50">{p.code}</span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <div className="mb-4 flex flex-wrap gap-2">
            <button className="rounded-lg border border-zinc-200 px-3 py-1.5 text-[12px] font-medium text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">
              Tải hợp đồng / proposal
            </button>
            <button className="rounded-lg border border-zinc-200 px-3 py-1.5 text-[12px] font-medium text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">
              Tải tài liệu đầu vào
            </button>
            <button className="ml-auto rounded-lg bg-ask-600 px-3 py-1.5 text-[12px] font-medium text-white transition hover:bg-ask-700">
              Gửi duyệt
            </button>
          </div>

          <div className="mb-4">
            <Tabs
              value={tier}
              onChange={setTier}
              items={[
                { id: "t1", label: "Tầng 1 · La bàn" },
                { id: "t2", label: "Tầng 2 · Kết nối" },
                { id: "t3", label: "Tầng 3 · Tri thức" },
              ]}
            />
          </div>

          {tier === "t1" && (
            <div className="space-y-2.5">
              <div className="rounded-xl border border-ask-200 bg-ask-50/60 px-3.5 py-3 text-[13px] dark:border-ask-500/25 dark:bg-ask-500/10">
                <b className="text-zinc-900 dark:text-zinc-50">Còn thiếu, cần bạn điền</b>{" "}
                <Badge tone="red" className="ml-1">10</Badge>
                <span className="ml-2 text-zinc-500 dark:text-zinc-400">10 ô trống. Bấm tên ô để nhảy tới.</span>
              </div>
              {fields.map((f) => (
                <div key={f.code} className="rounded-xl border border-zinc-200 px-3.5 py-3 dark:border-zinc-800">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-zinc-400">{f.code}</span>
                    <span className="text-[13px] font-medium text-zinc-900 dark:text-zinc-50">{f.name}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {f.cells.map((c) => (
                      <span
                        key={c}
                        className="rounded-lg border border-dashed border-ember-300 px-2 py-1 text-[12px] text-ember-600 dark:border-ember-500/35 dark:text-ember-300"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          {tier === "t2" && (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {["Google Search Console", "Google Analytics 4", "Google Tag Manager", "Website / WordPress", "Fanpage Facebook", "Google Ads", "Google Business Profile"].map((k) => (
                <div key={k} className="flex items-center gap-2.5 rounded-xl border border-zinc-200 px-3.5 py-3 dark:border-zinc-800">
                  <Icon name="alert" className="h-4 w-4 text-zinc-300" />
                  <span className="flex-1 text-[13px] text-zinc-700 dark:text-zinc-200">{k}</span>
                  <Badge>Chưa nối</Badge>
                </div>
              ))}
            </div>
          )}
          {tier === "t3" && <Empty text="Chưa có tài liệu riêng nào của dự án." />}
        </Card>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ Máy agent */

export function MachineView() {
  // Trước đây chỗ này nằm cứng email thật của anh em trong công ty, kèm nhãn
  // vai trò không có trong hệ thống ("chỉ quản trị", "người được chọn"). Email
  // nằm trong mã nguồn là lộ ra cho bất cứ ai đọc được repo, nên đã bỏ hết.
  // Màn này chưa nối vào đâu, nên để trống và nói rõ là chưa nối, thay vì bịa
  // một danh sách khác.
  const accounts: { tool: string; list: string[] }[] = [
    { tool: "Claude", list: [] },
    { tool: "Codex", list: [] },
    { tool: "OpenCode", list: [] },
    { tool: "Hermes", list: [] },
    { tool: "Devin", list: [] },
    { tool: "Antigravity", list: [] },
  ];

  return (
    <div>
      <PageHead title="Máy agent & tài khoản AI" sub="Mỗi người một máy ảo để agent chạy việc của người đó." />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          {/* Thẻ này từng hiện "Đang bật", "186 chat đang mở" và hạn mức
              41% / 26% / 5% — toàn số bịa, cho một cái máy chưa hề tồn tại.
              Số bịa trông như số thật thì tệ hơn là không có số: người đọc sẽ
              tin rồi ra quyết định theo nó. Chưa nối thì nói là chưa nối. */}
          <SectionTitle title="Máy agent VPS" right={<Badge tone="zinc">Chưa nối</Badge>} />
          <p className="text-[13px] leading-relaxed text-zinc-500 dark:text-zinc-400">
            Chưa có máy agent nào được khai báo, nên phần mềm không biết máy có
            đang bật không, đang mở bao nhiêu chat, hay còn bao nhiêu hạn mức.
            Khi nào dựng máy và nối vào, các số ấy sẽ lấy từ chính máy đó.
          </p>
        </Card>

        <Card>
          <SectionTitle
            title="Tài khoản AI"
            sub="Tài khoản nằm trên máy agent; phần mềm này không lưu mật khẩu hay khoá nào."
          />
          <ul className="space-y-2.5">
            {accounts.map((a) => (
              <li key={a.tool} className="rounded-xl border border-zinc-200 px-3.5 py-3 dark:border-zinc-800">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-zinc-900 dark:text-zinc-50">{a.tool}</span>
                  <Badge tone={a.list.length ? "emerald" : "zinc"} className="ml-auto">
                    {a.list.length ? `${a.list.length} tài khoản` : "chưa đăng nhập"}
                  </Badge>
                </div>
                {a.list.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {a.list.map((x) => (
                      <li key={x} className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                        {x}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-xl bg-zinc-50 px-3.5 py-3 text-[12px] leading-relaxed text-zinc-500 dark:bg-zinc-800/60 dark:text-zinc-400">
            Nhiều tài khoản cùng loại = nhiều hạn mức: tài khoản đang chạy một chat hết hạn mức thì chat ấy tự chuyển
            sang tài khoản còn hạn mức trên cùng máy và làm tiếp. Chỉ Quản lý và Quản trị được đăng nhập, đăng xuất hay
            cài agent trên máy ảo.
          </p>
        </Card>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------- Hướng dẫn */

export function GuideView() {
  const [sel, setSel] = useState("00");
  const cur = GUIDES.find((g) => g[0] === sel)!;
  return (
    <div>
      <PageHead title="Hướng dẫn sử dụng" sub="40 bài · mỗi bài có video, ảnh chụp giao diện thật, cách làm từng thao tác và giọng đọc." />

      <ChuaNoi canGi="nơi lưu nội dung hướng dẫn, ví dụ một bảng tài liệu hoặc thư mục Markdown trong repo" />
      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <Card pad={false} className="h-[560px] overflow-y-auto">
          <div className="sticky top-0 border-b border-zinc-100 bg-white/90 px-4 py-2.5 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/90">
            <span className="text-[12px] font-semibold uppercase tracking-wide text-zinc-500">Mục lục · 40 bài</span>
          </div>
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {GUIDES.map(([n, t, d]) => (
              <li key={n}>
                <button
                  onClick={() => setSel(n)}
                  className={`flex w-full items-start gap-2.5 px-4 py-2.5 text-left transition ${
                    sel === n ? "bg-ask-50/70 dark:bg-ask-500/10" : "hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                  }`}
                >
                  <span className="mt-0.5 font-mono text-[11px] text-zinc-400">{n}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] text-zinc-800 dark:text-zinc-100">{t}</span>
                    {d && <span className="text-[11px] text-zinc-400">{d}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <div className="mb-3 text-[12px] font-medium uppercase tracking-wide text-ask-600 dark:text-ask-400">
            Bài {cur[0]} {cur[2] && `· ${cur[2]}`}
          </div>
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">{cur[1]}</h2>
          <div className="mt-4 flex aspect-video items-center justify-center rounded-xl bg-zinc-100 text-zinc-400 dark:bg-zinc-800">
            <Icon name="book" className="h-8 w-8" />
          </div>
          <p className="mt-4 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-300">
            Mọi việc trong bài này làm bằng cách nhắn trong chat, không cần nhớ trang nào hay nút nào. Trước khi tạo,
            giao hay sửa gì, trợ lý đọc lại cho bạn và chờ bạn đồng ý. Đang ở trong chat thì gõ{" "}
            <code className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-[12px] dark:bg-zinc-800">/help</code> để mở
            lại danh mục này ngay cạnh ô chat.
          </p>
        </Card>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- Kaizen */

export function KaizenView() {
  const [title, setTitle] = useState("");
  const [level, setLevel] = useState("Vừa");
  const [sent, setSent] = useState<{ title: string; level: string }[]>([]);

  return (
    <div>
      <PageHead
        title="Kaizen"
        sub="Thấy chỗ nào trong phần mềm chưa ổn, bị lỗi, khó dùng: ghi lại ở đây, kèm ảnh chụp màn hình hoặc video. Góp ý gửi thẳng cho Quản trị."
      />
      <Card className="mb-5">
        <div className="grid gap-3 sm:grid-cols-[1fr_200px_140px]">
          <div>
            <label className="mb-1 block text-[12px] font-medium text-zinc-600 dark:text-zinc-300">
              Chưa ổn ở đâu? <span className="text-ember-500">*</span>
            </label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Vd: Kế hoạch không lưu được hạn của việc con"
              className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-[13px] outline-none focus:border-ask-400 focus:ring-2 focus:ring-ask-100 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:ring-ask-500/20"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium text-zinc-600 dark:text-zinc-300">Trang / tính năng</label>
            <input
              placeholder="Vd: Dự án › Kế hoạch"
              className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-[13px] outline-none focus:border-ask-400 focus:ring-2 focus:ring-ask-100 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:ring-ask-500/20"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium text-zinc-600 dark:text-zinc-300">Mức độ</label>
            <Select value={level} onChange={setLevel} options={["Nhỏ", "Vừa", "Nặng, chặn việc"]} className="w-full" />
          </div>
        </div>
        <textarea
          rows={3}
          placeholder="Bấm vào đâu, thấy gì, đáng lẽ phải ra sao"
          className="mt-3 w-full resize-none rounded-lg border border-zinc-200 bg-white px-3 py-2 text-[13px] outline-none focus:border-ask-400 focus:ring-2 focus:ring-ask-100 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:ring-ask-500/20"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button className="rounded-lg border border-zinc-200 px-3 py-1.5 text-[12px] font-medium text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">
            Đính kèm ảnh
          </button>
          <button className="rounded-lg border border-zinc-200 px-3 py-1.5 text-[12px] font-medium text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">
            Đính kèm video
          </button>
          <span className="text-[11px] text-zinc-400">tối đa 6 ảnh ≤5 MB · 2 video ≤50 MB</span>
          <button
            onClick={() => {
              if (!title.trim()) return;
              setSent((s) => [{ title: title.trim(), level }, ...s]);
              setTitle("");
            }}
            disabled={!title.trim()}
            className="ml-auto rounded-lg bg-ask-600 px-3.5 py-2 text-[13px] font-medium text-white transition enabled:hover:bg-ask-700 disabled:opacity-40"
          >
            Gửi cho Quản trị
          </button>
        </div>
      </Card>

      <SectionTitle title="Góp ý bạn đã gửi" right={<Badge>{sent.length}</Badge>} />
      {sent.length === 0 ? (
        <Empty text="Chưa có góp ý nào ở mục này." />
      ) : (
        <div className="space-y-2.5">
          {sent.map((s, i) => (
            <Card key={i} className="flex items-center gap-3 !py-3.5">
              <Icon name="bulb" className="h-4 w-4 shrink-0 text-gold-500" />
              <span className="min-w-0 flex-1 truncate text-[13px] text-zinc-800 dark:text-zinc-100">{s.title}</span>
              <Badge tone={s.level === "Nặng, chặn việc" ? "red" : s.level === "Vừa" ? "amber" : "zinc"}>{s.level}</Badge>
              <Badge tone="sky">Chờ xử lý</Badge>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
