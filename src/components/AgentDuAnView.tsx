import { useEffect, useMemo, useState } from "react";
import { Badge, Card, Icon, Td, Th } from "./generated/seodoUi";
import { ChuaNoi, DangTai, Loi } from "./TrangThai";
import { quyen, useAuth } from "../lib/auth";
import { loiDocDuoc } from "../lib/loiHam";
import {
  useAgent, useAgentDuAn, useChuan, useDuAn, useNguoi, useThanhVien, useViec,
} from "../hooks/useDuLieu";
import * as Q from "../lib/queries";
import {
  aiNhanDuoc, daChon, demNhanSu, gomTheoNhom, gopAgent, luongChoDuAn, TEN_NHOM,
  type DongAgent,
} from "../lib/agentDuAn";

/** Việc coi là "agent đang làm". Khớp đúng trạng thái mà bộ chạy đặt. */
const DANG_CHAY = new Set(["ai_dang_chay", "cho_nguoi"]);

function TheAgent({
  d, duAnId, suaDuoc, dsNguoi, xong,
}: {
  d: DongAgent;
  duAnId: string;
  suaDuoc: boolean;
  dsNguoi: { id: string; ho_ten: string }[];
  xong: () => void;
}) {
  const [dangChay, setDangChay] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);

  const chay = async (viec: () => Promise<unknown>) => {
    setDangChay(true);
    setLoi(null);
    try { await viec(); xong(); }
    catch (e) { setLoi(loiDocDuoc(e, `đổi agent “${d.agent.ten}”`)); }
    finally { setDangChay(false); }
  };

  const trong = daChon(d);
  return (
    <Card className={`!p-4 ${trong ? "" : "opacity-70"}`}>
      <div className="flex items-start justify-between gap-2">
        <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${
          trong ? "bg-ask-50 text-ask-600 dark:bg-ask-500/15 dark:text-ask-300"
                : "bg-zinc-100 text-zinc-400 dark:bg-zinc-800"}`}>
          <Icon name="bot" />
        </span>
        {trong
          ? <Badge tone="emerald">Đang tham gia</Badge>
          : <Badge>Chưa tham gia</Badge>}
      </div>
      <div className="mt-2.5 font-medium text-zinc-900 dark:text-zinc-50">{d.agent.ten}</div>
      {d.agent.mo_ta && (
        <p className="mt-1 text-[12px] text-zinc-500 dark:text-zinc-400">{d.agent.mo_ta}</p>
      )}

      {trong && (
        <p className="mt-2 text-[12px] text-zinc-600 dark:text-zinc-300">
          {d.nguoiPhuTrach
            ? <>Phụ trách: <b>{d.nguoiPhuTrach.ho_ten}</b></>
            : <span className="text-amber-700 dark:text-amber-300">Chưa ai nhận vai trò này</span>}
        </p>
      )}

      {loi && (
        <p className="mt-2 rounded-lg bg-red-50 px-2.5 py-1.5 text-[12px] text-red-700 dark:bg-red-500/10 dark:text-red-300">
          {loi}
        </p>
      )}

      {suaDuoc && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {!trong && (
            <button type="button" disabled={dangChay}
              onClick={() => chay(() => Q.themAgentVaoDuAn(duAnId, d.agent.ma))}
              className="rounded-lg bg-ask-600 px-2.5 py-1 text-[12px] font-medium text-white hover:bg-ask-700 disabled:opacity-50">
              Chọn tham gia
            </button>
          )}
          {trong && d.ban && (
            <>
              <select
                value={d.ban.nguoi_phu_trach_id ?? ""}
                disabled={dangChay}
                aria-label={`Người phụ trách agent ${d.agent.ten}`}
                onChange={(e) => chay(() =>
                  Q.giaoNguoiPhuTrach(d.ban!.id, e.target.value || null))}
                className="rounded-lg border border-zinc-300 bg-white px-2 py-1 text-[12px] text-zinc-700 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-200"
              >
                <option value="">— chưa giao —</option>
                {dsNguoi.map((n) => (
                  <option key={n.id} value={n.id}>{n.ho_ten}</option>
                ))}
              </select>
              <button type="button" disabled={dangChay}
                onClick={() => chay(() => Q.boAgentKhoiDuAn(d.ban!.id))}
                className="rounded-lg px-2 py-1 text-[12px] text-zinc-500 hover:text-red-600 disabled:opacity-50">
                Bỏ khỏi dự án
              </button>
            </>
          )}
        </div>
      )}
    </Card>
  );
}

export function AgentDuAnView() {
  const { demo, toi } = useAuth();
  const q = quyen(toi?.vai_tro);
  const rDuAn = useDuAn();
  const rAgent = useAgent();
  const rNguoi = useNguoi();
  const rChuan = useChuan();
  const [duAnId, setDuAnId] = useState<string | null>(null);

  const dsDuAn = rDuAn.duLieu ?? [];
  useEffect(() => {
    if (!duAnId && dsDuAn.length > 0) setDuAnId(dsDuAn[0].id);
  }, [dsDuAn, duAnId]);

  const rChon = useAgentDuAn(duAnId);
  const rViec = useViec(duAnId ? { duAnId } : {});
  const rThanhVien = useThanhVien(duAnId);
  const duAn = dsDuAn.find((d) => d.id === duAnId) ?? null;

  const dong = useMemo(
    () => gopAgent(rAgent.duLieu ?? [], rChon.duLieu ?? [], rNguoi.duLieu ?? []),
    [rAgent.duLieu, rChon.duLieu, rNguoi.duLieu],
  );
  const dem = demNhanSu(dong);
  const luong = useMemo(
    () => luongChoDuAn(dong, rChuan.duLieu ?? []),
    [dong, rChuan.duLieu],
  );
  const viecDangChay = (rViec.duLieu ?? []).filter((v) => DANG_CHAY.has(v.trang_thai));
  // Chỉ mời thành viên dự án làm được việc — xem ghi chú ở aiNhanDuoc.
  const nhanDuoc = useMemo(
    () => aiNhanDuoc(rNguoi.duLieu ?? [], rThanhVien.duLieu ?? []),
    [rNguoi.duLieu, rThanhVien.duLieu],
  );

  if (demo) {
    return (
      <div>
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Agent của dự án</h1>
        <ChuaNoi canGi="cơ sở dữ liệu thật — chế độ demo không có agent của dự án nào" />
      </div>
    );
  }

  const loi = rDuAn.loi ?? rAgent.loi ?? rChon.loi ?? rChuan.loi;
  const dangTai = rDuAn.dangTai || rAgent.dangTai || rChon.dangTai;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-2xl">
            Agent của dự án
          </h1>
          <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
            Agent sẵn sàng thực thi dự án, và luồng mỗi agent mang theo.
          </p>
        </div>
        {dsDuAn.length > 0 && (
          <select
            value={duAnId ?? ""}
            onChange={(e) => setDuAnId(e.target.value)}
            aria-label="Chọn dự án để xem agent"
            className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[13px] text-zinc-700 outline-none focus:border-ask-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
          >
            {dsDuAn.map((d) => (
              <option key={d.id} value={d.id}>{d.ma} · {d.ten}</option>
            ))}
          </select>
        )}
      </div>

      {loi && <Loi loi={loi} />}
      {dangTai && <DangTai />}

      {!dangTai && dsDuAn.length === 0 && (
        <Card>
          <p className="text-[13px] text-zinc-600 dark:text-zinc-300">
            Chưa có dự án nào. Thêm dự án trước, rồi mới chọn agent cho nó.
          </p>
        </Card>
      )}

      {duAn && (
        <>
          <div className="mb-5 rounded-xl bg-zinc-900 px-4 py-3 text-zinc-100 dark:bg-zinc-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[12px] uppercase tracking-wide text-zinc-400">Dự án</p>
                <p className="text-[15px] font-semibold">{duAn.ten}</p>
                <p className="mt-0.5 text-[12px] text-zinc-400">Mã {duAn.ma}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Badge tone={dem.daChon > 0 ? "sky" : undefined}>{dem.daChon} agent tham gia</Badge>
                {/* Đếm theo đúng cách bản thiết kế đếm: bao nhiêu vai trò đã có người. */}
                <Badge tone={dem.coNguoi < dem.daChon ? "amber" : undefined}>
                  Nhân sự {dem.coNguoi}/{dem.daChon} vai trò đã có
                </Badge>
                <Badge>{luong.length} luồng dùng được</Badge>
              </div>
            </div>
          </div>

          {!q.duyetDuoc && (
            <p className="mb-3 text-[12px] text-zinc-500 dark:text-zinc-400">
              <Icon name="help" className="mr-1 inline h-3.5 w-3.5" />
              Chọn agent và giao vai trò là việc của quản lý dự án. Bạn xem để biết mình làm với ai.
            </p>
          )}

          {gomTheoNhom(dong).map((cum) => (
            <div key={cum.nhom} className="mb-5">
              <h2 className="mb-2 text-[14px] font-semibold text-zinc-900 dark:text-zinc-50">
                {TEN_NHOM[cum.nhom] ?? cum.nhom}
                <span className="ml-2 font-normal text-zinc-400">
                  {cum.dong.filter(daChon).length}/{cum.dong.length} tham gia
                </span>
              </h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {cum.dong.map((d) => (
                  <TheAgent key={d.agent.ma} d={d} duAnId={duAn.id}
                    suaDuoc={q.duyetDuoc}
                    dsNguoi={nhanDuoc}
                    xong={() => rChon.taiLai()} />
                ))}
              </div>
            </div>
          ))}

          <h2 className="mb-2 text-[15px] font-semibold text-zinc-900 dark:text-zinc-50">
            Việc agent đang làm
          </h2>
          <Card className="!p-0 mb-5">
            {viecDangChay.length === 0 ? (
              <p className="px-4 py-3 text-[13px] text-zinc-500 dark:text-zinc-400">
                Không có việc nào đang chạy hay đang chờ người ở dự án này.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-zinc-200 dark:border-zinc-800">
                      <Th>Việc</Th><Th>Trạng thái</Th><Th>Hạn</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {viecDangChay.map((v) => (
                      <tr key={v.id} className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/60">
                        <Td className="font-medium">{v.ten}</Td>
                        <Td><Badge tone={v.trang_thai === "ai_dang_chay" ? "sky" : "amber"}>
                          {v.trang_thai === "ai_dang_chay" ? "AI đang chạy" : "Chờ người"}
                        </Badge></Td>
                        <Td className="text-zinc-500">{v.han ?? "—"}</Td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <h2 className="mb-2 text-[15px] font-semibold text-zinc-900 dark:text-zinc-50">
            Luồng agent dùng được ở dự án
          </h2>
          <Card className="!p-0">
            {luong.length === 0 ? (
              <p className="px-4 py-3 text-[13px] text-zinc-500 dark:text-zinc-400">
                {dem.daChon === 0
                  ? "Chưa chọn agent nào, nên chưa có luồng nào dùng được."
                  : "Agent đã chọn chưa mang theo chuẩn nghề nào đã nạp."}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-zinc-200 dark:border-zinc-800">
                      <Th>Mã bước</Th><Th>Luồng</Th><Th>Agent giữ</Th><Th>Phiên bản</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {luong.map((c) => (
                      <tr key={c.id} className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/60">
                        <Td className="font-mono text-ask-600 dark:text-ask-400">{c.ma}</Td>
                        <Td className="font-medium">{c.ten}</Td>
                        <Td className="text-zinc-500">
                          {dong.find((d) => d.agent.ma === c.agent_ma)?.agent.ten ?? c.agent_ma}
                        </Td>
                        <Td className="text-zinc-500">v{c.phien_ban}</Td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
