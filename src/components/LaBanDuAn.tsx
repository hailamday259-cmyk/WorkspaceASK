import { useEffect, useMemo, useState } from "react";
import { Badge, Card, Icon, Td, Th } from "./generated/seodoUi";
import { ChuaNoi, DangTai, Loi } from "./TrangThai";
import { quyen, useAuth } from "../lib/auth";
import { loiDocDuoc } from "../lib/loiHam";
import { useDuAn, useHoSoDuAn, useMucHoSo } from "../hooks/useDuLieu";
import * as Q from "../lib/queries";
import {
  coNhap, demLaBan, gopLaBan, NHAN_TRANG_THAI_HO_SO, noiDungDaDuyet,
  type DongLaBan,
} from "../lib/laBan";
import type { TrangThaiHoSo } from "../lib/database.types";

const TONE_TT: Record<TrangThaiHoSo, string> = {
  nhap: "zinc",
  cho_duyet: "amber",
  da_duyet: "green",
};

/* --------------------------------------------------------- ô soạn một mục */

function SoanMuc({
  dong, duAnId, duyetDuoc, dong_lai, daLuu,
}: {
  dong: DongLaBan;
  duAnId: string;
  duyetDuoc: boolean;
  dong_lai: () => void;
  daLuu: () => void;
}) {
  const { toi } = useAuth();
  const [chu, setChu] = useState(dong.ban?.noi_dung ?? "");
  const [dangLuu, setDangLuu] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);

  const chay = async (viec: () => Promise<unknown>) => {
    setDangLuu(true);
    setLoi(null);
    try {
      await viec();
      daLuu();
      dong_lai();
    } catch (e) {
      // Dịch sang tiếng Việt trước khi hiện. Postgres trả nguyên văn tiếng
      // Anh kèm tên bảng và tên chính sách — người dùng đọc không hiểu mình
      // sai gì, mà lại lộ cấu trúc CSDL ra màn hình.
      setLoi(loiDocDuoc(e, `lưu mục “${dong.muc.ten}”`));
    } finally {
      setDangLuu(false);
    }
  };

  const luu = (trang_thai: TrangThaiHoSo) =>
    chay(() => Q.luuMucHoSo(duAnId, dong.muc.ma, { noi_dung: chu, trang_thai }));

  return (
    <div className="mt-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-700 dark:bg-zinc-900">
      <p className="mb-2 text-[12px] text-zinc-500 dark:text-zinc-400">
        Định dạng nhập: {dong.muc.dang_nhap}
        {dong.muc.tep_mau && <> · Tệp: <span className="font-mono">{dong.muc.tep_mau}</span></>}
      </p>
      <textarea
        value={chu}
        onChange={(e) => setChu(e.target.value)}
        rows={8}
        aria-label={`Nội dung mục ${dong.muc.ten}`}
        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-[13px] text-zinc-900 outline-none focus:border-ask-500 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100"
      />
      {loi && (
        <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-[12px] text-red-700 dark:bg-red-500/10 dark:text-red-300">
          {loi}
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" disabled={dangLuu} onClick={() => luu("nhap")}
          className="rounded-lg border border-zinc-300 px-3 py-1.5 text-[13px] font-medium text-zinc-700 hover:bg-white disabled:opacity-50 dark:border-zinc-600 dark:text-zinc-200">
          Lưu nháp
        </button>
        <button type="button" disabled={dangLuu} onClick={() => luu("cho_duyet")}
          className="rounded-lg bg-ask-600 px-3 py-1.5 text-[13px] font-medium text-white hover:bg-ask-700 disabled:opacity-50">
          Gửi duyệt
        </button>
        {duyetDuoc && dong.ban && dong.trang_thai !== "da_duyet" && (
          <button type="button" disabled={dangLuu}
            onClick={() => chay(() => Q.datTrangThaiHoSo(dong.ban!.id, "da_duyet", toi?.id ?? null))}
            className="rounded-lg bg-green-600 px-3 py-1.5 text-[13px] font-medium text-white hover:bg-green-700 disabled:opacity-50">
            Duyệt
          </button>
        )}
        {duyetDuoc && dong.trang_thai === "da_duyet" && dong.ban && (
          /* Mở khoá: mục đã duyệt thì RLS không cho người thường sửa nữa. */
          <button type="button" disabled={dangLuu}
            onClick={() => chay(() => Q.datTrangThaiHoSo(dong.ban!.id, "nhap", null))}
            className="rounded-lg border border-amber-400 px-3 py-1.5 text-[13px] font-medium text-amber-700 hover:bg-amber-50 disabled:opacity-50 dark:text-amber-300">
            Mở khoá để sửa
          </button>
        )}
        <button type="button" onClick={dong_lai}
          className="rounded-lg px-3 py-1.5 text-[13px] text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200">
          Đóng
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- màn chính */

export function LaBanView() {
  const { demo, toi } = useAuth();
  const q = quyen(toi?.vai_tro);
  const rDuAn = useDuAn();
  const rMuc = useMucHoSo();
  const [duAnId, setDuAnId] = useState<string | null>(null);
  const [moMuc, setMoMuc] = useState<string | null>(null);

  const dsDuAn = rDuAn.duLieu ?? [];
  // Chọn sẵn dự án đầu tiên, nhưng chỉ một lần — không ghi đè lựa chọn của
  // người dùng mỗi lần danh sách tải lại.
  useEffect(() => {
    if (!duAnId && dsDuAn.length > 0) setDuAnId(dsDuAn[0].id);
  }, [dsDuAn, duAnId]);

  const rHoSo = useHoSoDuAn(duAnId);
  const duAn = dsDuAn.find((d) => d.id === duAnId) ?? null;

  const dong = useMemo(
    () => gopLaBan(rMuc.duLieu ?? [], rHoSo.duLieu ?? []),
    [rMuc.duLieu, rHoSo.duLieu],
  );
  const dem = demLaBan(dong);

  if (demo) {
    return (
      <div>
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">La bàn dự án</h1>
        <ChuaNoi canGi="cơ sở dữ liệu thật — chế độ demo không có La bàn của dự án nào" />
      </div>
    );
  }

  const loi = rDuAn.loi ?? rMuc.loi ?? rHoSo.loi;
  const dangTai = rDuAn.dangTai || rMuc.dangTai || rHoSo.dangTai;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-2xl">
            La bàn dự án
          </h1>
          <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
            Agent đọc <b>bản đã duyệt</b> trước mọi việc. Nhân viên điền, quản lý duyệt.
          </p>
        </div>
        {dsDuAn.length > 0 && (
          /* Select dùng chung chỉ nhận string[] — nhãn CHÍNH LÀ giá trị. Ở đây
             cần id thật làm giá trị, hai dự án trùng tên vẫn phải phân biệt
             được, nên viết thẻ select riêng thay vì sửa thành phần dùng chung
             mà các màn khác đang phụ thuộc. */
          <select
            value={duAnId ?? ""}
            onChange={(e) => { setDuAnId(e.target.value); setMoMuc(null); }}
            aria-label="Chọn dự án để xem La bàn"
            className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[13px] text-zinc-700 outline-none transition focus:border-ask-400 focus:ring-2 focus:ring-ask-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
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
            Chưa có dự án nào. Thêm dự án trước, rồi mới điền La bàn cho nó.
          </p>
        </Card>
      )}

      {duAn && (
        <>
          <div className="mb-4 rounded-xl bg-zinc-900 px-4 py-3 text-zinc-100 dark:bg-zinc-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[12px] uppercase tracking-wide text-zinc-400">Dự án</p>
                <p className="text-[15px] font-semibold">{duAn.ten}</p>
                <p className="mt-0.5 text-[12px] text-zinc-400">
                  Mã {duAn.ma}
                  {duAn.khach_hang && <> · Khách: {duAn.khach_hang}</>}
                  {" · "}{duAn.loai === "day" ? "Dự án đẩy" : "Duy trì"}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Badge tone={dem.daDuyet > 0 ? "green" : undefined}>{dem.daDuyet} đã duyệt</Badge>
                <Badge tone={dem.choDuyet > 0 ? "amber" : undefined}>{dem.choDuyet} chờ duyệt</Badge>
                <Badge>{dem.nhap} nháp</Badge>
              </div>
            </div>
          </div>

          {/* Thẻ tóm tắt: CHỈ hiện nội dung bản đã duyệt. Hiện nháp lên đây là
              người đọc tưởng đã chốt rồi đi làm theo. */}
          <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {dong.map((d) => {
              const noi = noiDungDaDuyet(d);
              return (
                <Card key={d.muc.ma} className="!p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[14px] font-semibold text-zinc-900 dark:text-zinc-50">{d.muc.ten}</h3>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {coNhap(d) && <Badge tone="amber">có nháp</Badge>}
                      {q.ghiDuoc && (
                        <button type="button"
                          onClick={() => setMoMuc(moMuc === d.muc.ma ? null : d.muc.ma)}
                          className="rounded-lg border border-zinc-300 px-2 py-1 text-[12px] font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-600 dark:text-zinc-200">
                          {moMuc === d.muc.ma ? "Đóng" : "Sửa"}
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-[13px] text-zinc-600 dark:text-zinc-300">
                    {noi ?? "Chưa có bản duyệt."}
                  </p>
                  <p className="mt-2 font-mono text-[11px] text-ask-600 dark:text-ask-400">{d.muc.ma}</p>
                  {moMuc === d.muc.ma && (
                    <SoanMuc dong={d} duAnId={duAn.id} duyetDuoc={q.duyetDuoc}
                      dong_lai={() => setMoMuc(null)} daLuu={() => rHoSo.taiLai()} />
                  )}
                </Card>
              );
            })}
          </div>

          <h2 className="mb-2 text-[15px] font-semibold text-zinc-900 dark:text-zinc-50">
            Các mục của La bàn
          </h2>
          <Card className="!p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800">
                    <Th>Mã</Th><Th>Mục</Th><Th>Định dạng nhập</Th><Th>Trạng thái</Th>
                    <Th>Tệp trên GitHub</Th><Th>Ô cũ gộp vào</Th><Th>Duyệt lần cuối</Th>
                  </tr>
                </thead>
                <tbody>
                  {dong.map((d) => (
                    <tr key={d.muc.ma} className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/60">
                      <Td className="font-mono text-ask-600 dark:text-ask-400">{d.muc.ma}</Td>
                      <Td className="font-medium">{d.muc.ten}</Td>
                      <Td>{d.muc.dang_nhap}</Td>
                      <Td><Badge tone={TONE_TT[d.trang_thai]}>{NHAN_TRANG_THAI_HO_SO[d.trang_thai]}</Badge></Td>
                      <Td className="font-mono text-[11px] text-zinc-500">{d.ban?.tep_github ?? d.muc.tep_mau ?? "—"}</Td>
                      <Td className="text-zinc-500">{d.muc.o_cu_gop_vao ?? "—"}</Td>
                      <Td className="text-zinc-500">
                        {d.ban?.duyet_luc ? new Date(d.ban.duyet_luc).toLocaleDateString("vi-VN") : "—"}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {q.chiXem && (
            <p className="mt-3 text-[12px] text-zinc-500 dark:text-zinc-400">
              <Icon name="help" className="mr-1 inline h-3.5 w-3.5" />
              Bạn đang ở quyền chỉ xem nên không sửa được mục nào.
            </p>
          )}
        </>
      )}
    </div>
  );
}
