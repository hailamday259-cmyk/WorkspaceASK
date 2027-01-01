import { useMemo, useState } from "react";
import type { DuAn, KhachHang, LoaiDuAn, Nguoi } from "../lib/database.types";
import * as Q from "../lib/queries";
import { goiYMa, soatDuAn } from "../lib/duAnMoi";
import { loiDocDuoc } from "../lib/loiHam";

/**
 * Ô nhập có nhãn.
 *
 * Khai ở ngoài thân component cha, KHÔNG được khai bên trong: khai bên trong
 * thì mỗi lần vẽ lại là một hàm mới, React tháo <input> cũ dựng cái mới, gõ
 * một ký tự là con trỏ bật ra. Hộp Thêm khách hàng đã mắc đúng lỗi đó.
 */
function O({ nhanO, gt, dat, loi, ...r }: {
  nhanO: string; gt: string; dat: (v: string) => void; loi?: string;
  placeholder?: string; type?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] font-medium text-zinc-600 dark:text-zinc-300">{nhanO}</span>
      <input
        value={gt} onChange={(e) => dat(e.target.value)} {...r}
        className={`w-full rounded-lg border bg-white px-3 py-2 text-[13px] text-zinc-900 outline-none dark:bg-zinc-800 dark:text-zinc-100 ${
          loi ? "border-red-400 focus:border-red-500"
              : "border-zinc-300 focus:border-ask-500 dark:border-zinc-600"}`}
      />
      {loi && <span className="mt-1 block text-[12px] text-red-600 dark:text-red-400">{loi}</span>}
    </label>
  );
}

export function HopThemDuAn({
  dsKhach, dsNguoi, dsDuAn, toiId, khachSan, dong, xong,
}: {
  dsKhach: KhachHang[]; dsNguoi: Nguoi[]; dsDuAn: DuAn[]; toiId: string | null;
  /** Khách chọn sẵn, khi bấm Thêm dự án từ dòng khách. */
  khachSan?: string | null;
  dong: () => void; xong: (d: DuAn) => void;
}) {
  const [khachId, setKhachId] = useState(khachSan ?? "");
  const [ma, setMa] = useState("");
  const [maTuSua, setMaTuSua] = useState(false);
  const [ten, setTen] = useState("");
  const [loai, setLoai] = useState<LoaiDuAn>("day");
  const [batDau, setBatDau] = useState("");
  const [ketThuc, setKetThuc] = useState("");
  const [phuTrach, setPhuTrach] = useState("");
  const [dangLuu, setDangLuu] = useState(false);
  const [loiChung, setLoiChung] = useState<string | null>(null);

  const maDaCo = useMemo(() => dsDuAn.map((d) => d.ma), [dsDuAn]);
  const tenKhach = dsKhach.find((k) => k.id === khachId)?.ten ?? "";
  // Mã gợi ý theo khách, nhưng người dùng sửa rồi thì không đè lên nữa.
  const maHien = maTuSua ? ma : (ma || goiYMa(tenKhach, maDaCo));

  const loi = soatDuAn(
    { ma: maHien, ten, ngay_bat_dau: batDau, ngay_ket_thuc: ketThuc }, maDaCo,
  );
  const loiCua = (t: string) => loi.find((l) => l.truong === t)?.cau;
  // Tên miền: hàng đợi tự chạy CẦN nó để biết đang làm cho site nào. Trước
  // đây người dùng gõ tên miền mỗi lần bấm "Giao cho AI" và nó không được lưu
  // ở đâu, nên không có ai gõ là AI không chạy được.
  const [tenMien, setTenMien] = useState("");
  const [daGui, setDaGui] = useState(false);

  const luu = async () => {
    setDaGui(true);
    if (loi.length > 0 || !toiId) return;
    setDangLuu(true); setLoiChung(null);
    try {
      const d = await Q.themDuAn({
        ma: maHien.trim(), ten: ten.trim(),
        khach_hang_id: khachId || null, loai,
        ngay_bat_dau: batDau || null, ngay_ket_thuc: ketThuc || null,
        phu_trach_id: phuTrach || null,
        ten_mien: tenMien.trim().toLowerCase()
          .replace(/^https?:\/\//, "").replace(/\/.*$/, "") || null,
      }, toiId);
      xong(d); dong();
    } catch (e) {
      setLoiChung(loiDocDuoc(e, "thêm dự án"));
    } finally { setDangLuu(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:items-center">
      <div role="dialog" aria-label="Thêm dự án"
        className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl dark:bg-zinc-900">
        <h2 className="text-[16px] font-semibold text-zinc-900 dark:text-zinc-50">Thêm dự án</h2>
        <p className="mt-1 text-[12px] text-zinc-500 dark:text-zinc-400">
          Bạn và người phụ trách được thêm vào dự án ngay, nếu không thì dự án
          mở ra mà không ai nhìn thấy.
        </p>

        <div className="mt-4 space-y-3">
          <label className="block">
            <span className="mb-1 block text-[12px] font-medium text-zinc-600 dark:text-zinc-300">Khách hàng</span>
            <select value={khachId} onChange={(e) => setKhachId(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-[13px] text-zinc-900 outline-none focus:border-ask-500 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100">
              <option value="">— chưa gắn khách —</option>
              {dsKhach.map((k) => (
                <option key={k.id} value={k.id}>{k.ma} · {k.ten}</option>
              ))}
            </select>
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <O nhanO="Mã dự án" gt={maHien}
               dat={(v) => { setMaTuSua(true); setMa(v); }}
               placeholder="ASKGRO" loi={daGui ? loiCua("ma") : undefined} />
            <label className="block">
              <span className="mb-1 block text-[12px] font-medium text-zinc-600 dark:text-zinc-300">Loại</span>
              <select value={loai} onChange={(e) => setLoai(e.target.value as LoaiDuAn)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-[13px] text-zinc-900 outline-none focus:border-ask-500 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100">
                <option value="day">Dự án đẩy</option>
                <option value="duy_tri">Duy trì</option>
              </select>
            </label>
          </div>

          <O nhanO="Tên miền" gt={tenMien} dat={setTenMien}
             placeholder="vi-du.vn" />
          <p className="-mt-2 text-[11.5px] text-zinc-400 dark:text-zinc-500">
            Để trống cũng được, nhưng hàng đợi tự chạy sẽ bỏ qua việc của dự án
            này vì không biết làm cho site nào.
          </p>

          <O nhanO="Tên dự án" gt={ten} dat={setTen}
             placeholder="SEO tổng thể 2026" loi={daGui ? loiCua("ten") : undefined} />

          <div className="grid gap-3 sm:grid-cols-2">
            <O nhanO="Ngày bắt đầu" gt={batDau} dat={setBatDau} type="date" />
            <O nhanO="Ngày kết thúc" gt={ketThuc} dat={setKetThuc} type="date"
               loi={daGui ? loiCua("ngay_ket_thuc") : undefined} />
          </div>

          <label className="block">
            <span className="mb-1 block text-[12px] font-medium text-zinc-600 dark:text-zinc-300">
              Người phụ trách
            </span>
            <select value={phuTrach} onChange={(e) => setPhuTrach(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-[13px] text-zinc-900 outline-none focus:border-ask-500 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100">
              <option value="">— chưa giao —</option>
              {dsNguoi.filter((n) => n.vai_tro !== "chi_xem").map((n) => (
                <option key={n.id} value={n.id}>{n.ho_ten}</option>
              ))}
            </select>
          </label>
        </div>

        {loiChung && (
          <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700 dark:bg-red-500/10 dark:text-red-300">
            {loiChung}
          </p>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button type="button" onClick={dong}
            className="rounded-lg px-3 py-2 text-[13px] text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800">
            Huỷ
          </button>
          <button type="button" onClick={luu} disabled={dangLuu}
            className="rounded-lg bg-ask-600 px-4 py-2 text-[13px] font-medium text-white hover:bg-ask-700 disabled:opacity-50">
            {dangLuu ? "Đang lưu…" : "Thêm dự án"}
          </button>
        </div>
      </div>
    </div>
  );
}
