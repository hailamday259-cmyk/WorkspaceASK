import { useMemo, useState } from "react";
import { Badge, Card, Icon, Stat, Td, Th } from "./generated/seodoUi";
import { ChuaNoi, DangTai, Loi } from "./TrangThai";
import { quyen, useAuth } from "../lib/auth";
import { loiDocDuoc } from "../lib/loiHam";
import { duongDan } from "../lib/diaChi";
import {
  useDuAn, useHoSoTatCa, useKhachHang, useMucHoSo, useNguoi,
} from "../hooks/useDuLieu";
import * as Q from "../lib/queries";
import { HopXoa, type DongHauQua } from "./HopXoa";
import {
  locKhach, NHAN_TRANG_THAI_KHACH, nhanDangCo, raCsv, thongKeKhach, tienDoLaBan,
} from "../lib/khachHang";
import type { KhachHang, Nguoi, TrangThaiKhach } from "../lib/database.types";

const TONE: Record<TrangThaiKhach, string> = {
  cho_duyet: "amber", chinh_thuc: "emerald", tu_choi: "zinc",
};

/** Nhãn dịch vụ gợi ý sẵn trong hộp thêm khách, theo ảnh anh gửi. */
const NHAN_GOI_Y = ["Dự án đẩy", "Duy trì", "SEO trọn gói", "Chỉ Ads", "Nội bộ"];

/* ------------------------------------------------- hộp thêm khách hàng */

/**
 * Một ô nhập có nhãn.
 *
 * PHẢI khai ở ngoài, KHÔNG được khai trong thân HopThemKhach. Khai bên trong
 * thì mỗi lần vẽ lại là một hàm MỚI, React coi là component khác hẳn nên tháo
 * <input> cũ và dựng <input> mới: gõ một ký tự là con trỏ bật ra, ô trống lại.
 * Bản đầu mắc đúng lỗi này — gõ "Sàn gỗ Phương Nam" vào chỉ còn chữ "S".
 */
function O({ nhanO, gt, dat, ...r }: {
  nhanO: string; gt: string; dat: (v: string) => void; placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] font-medium text-zinc-600 dark:text-zinc-300">{nhanO}</span>
      <input
        value={gt} onChange={(e) => dat(e.target.value)} {...r}
        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-[13px] text-zinc-900 outline-none focus:border-ask-500 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100"
      />
    </label>
  );
}

function HopThemKhach({
  tuDuyet, toiId, dsNguoi, dong, xong,
}: {
  tuDuyet: boolean;
  toiId: string | null;
  dsNguoi: Nguoi[];
  dong: () => void;
  xong: () => void;
}) {
  const [ten, setTen] = useState("");
  const [nganh, setNganh] = useState("");
  const [website, setWebsite] = useState("");
  const [dauMoi, setDauMoi] = useState("");
  const [phuTrach, setPhuTrach] = useState("");
  const [nhan, setNhan] = useState<string[]>([]);
  const [goiNganh, setGoiNganh] = useState("");
  const [dangLuu, setDangLuu] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);

  const doi = (n: string) =>
    setNhan((cu) => (cu.includes(n) ? cu.filter((x) => x !== n) : [...cu, n]));

  const luu = async () => {
    if (!ten.trim()) { setLoi("Chưa có tên khách hàng."); return; }
    setDangLuu(true); setLoi(null);
    try {
      await Q.themKhachHang({
        ten: ten.trim(),
        nganh: nganh.trim() || null,
        website: website.trim() || null,
        dau_moi: dauMoi.trim() || null,
        phu_trach_id: phuTrach || null,
        nhan,
        // Gói ngành là NHIỀU ngành, nên tách bằng dấu phẩy rồi lưu thành mảng.
        // Nhồi cả câu vào một ô thì sau này lọc theo ngành là phải cắt chuỗi.
        goi_nganh: goiNganh.split(",").map((s) => s.trim()).filter(Boolean),
      }, tuDuyet, toiId);
      xong(); dong();
    } catch (e) {
      setLoi(loiDocDuoc(e, "thêm khách hàng"));
    } finally { setDangLuu(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:items-center">
      <div role="dialog" aria-label="Thêm khách hàng"
        className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl dark:bg-zinc-900">
        <h2 className="text-[16px] font-semibold text-zinc-900 dark:text-zinc-50">Thêm khách hàng</h2>
        <p className="mt-1 text-[12px] text-zinc-500 dark:text-zinc-400">
          {tuDuyet
            ? "Bạn là quản lý nên khách vào thẳng danh sách chính thức, không cần duyệt."
            : "Bản bạn gửi sẽ ở trạng thái chờ duyệt cho tới khi quản lý duyệt."}
        </p>

        <div className="mt-4 space-y-3">
          <O nhanO="Tên khách hàng" gt={ten} dat={setTen} placeholder="Công ty TNHH ..." />
          <div className="grid gap-3 sm:grid-cols-2">
            <O nhanO="Ngành" gt={nganh} dat={setNganh} placeholder="Sàn gỗ" />
            <O nhanO="Website" gt={website} dat={setWebsite} placeholder="vi-du.vn" />
          </div>
          <O nhanO="Gói ngành (cách nhau dấu phẩy)" gt={goiNganh} dat={setGoiNganh}
             placeholder="Nội thất, Sàn gỗ, Cửa gỗ" />
          <O nhanO="Đầu mối phía khách" gt={dauMoi} dat={setDauMoi}
             placeholder="Tên · chức danh · số điện thoại" />

          <label className="block">
            <span className="mb-1 block text-[12px] font-medium text-zinc-600 dark:text-zinc-300">
              Người phụ trách (SEODO)
            </span>
            <select value={phuTrach} onChange={(e) => setPhuTrach(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-[13px] text-zinc-900 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100">
              <option value="">— chưa giao —</option>
              {dsNguoi.map((n) => <option key={n.id} value={n.id}>{n.ho_ten}</option>)}
            </select>
          </label>

          <div>
            <span className="mb-1.5 block text-[12px] font-medium text-zinc-600 dark:text-zinc-300">Nhãn</span>
            <div className="flex flex-wrap gap-1.5">
              {NHAN_GOI_Y.map((n) => (
                <button key={n} type="button" onClick={() => doi(n)}
                  aria-pressed={nhan.includes(n)}
                  className={`rounded-lg border px-2.5 py-1 text-[12px] font-medium transition ${
                    nhan.includes(n)
                      ? "border-ask-500 bg-ask-50 text-ask-700 dark:bg-ask-500/15 dark:text-ask-300"
                      : "border-zinc-300 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-600 dark:text-zinc-300"}`}>
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loi && (
          <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-[12px] text-red-700 dark:bg-red-500/10 dark:text-red-300">
            {loi}
          </p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={dong}
            className="rounded-lg px-3 py-2 text-[13px] text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200">
            Huỷ
          </button>
          <button type="button" onClick={luu} disabled={dangLuu}
            className="rounded-lg bg-ask-600 px-3.5 py-2 text-[13px] font-medium text-white hover:bg-ask-700 disabled:opacity-50">
            {/* Chữ trên nút đổi theo vai trò cho khỏi nhầm. Cổng duyệt thật nằm
                ở RLS, không nằm ở chữ này. */}
            {tuDuyet ? "Thêm khách hàng" : "Gửi quản lý duyệt"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------- màn chính */

export function KhachHangView() {
  const { demo, toi } = useAuth();
  const q = quyen(toi?.vai_tro);
  const rKhach = useKhachHang();
  const rDuAn = useDuAn();
  const rNguoi = useNguoi();
  const rMuc = useMucHoSo();
  const rHoSo = useHoSoTatCa();

  const [tim, setTim] = useState("");
  const [dichVu, setDichVu] = useState("");
  const [trangThai, setTrangThai] = useState<TrangThaiKhach | "">("");
  const [moHop, setMoHop] = useState(false);
  const [loiDuyet, setLoiDuyet] = useState<string | null>(null);

  const ds = rKhach.duLieu ?? [];
  const dsDuAn = rDuAn.duLieu ?? [];
  const tenNguoi = useMemo(
    () => new Map((rNguoi.duLieu ?? []).map((n) => [n.id, n.ho_ten])),
    [rNguoi.duLieu],
  );
  const hien = useMemo(
    () => locKhach(ds, { tim, dichVu, trangThai }),
    [ds, tim, dichVu, trangThai],
  );
  const tk = thongKeKhach(ds, dsDuAn);
  const soMuc = (rMuc.duLieu ?? []).length;

  // Khách đang hỏi xoá. Chỉ mở hộp khi ĐÃ đếm xong số dự án bị ảnh hưởng.
  const [hoiXoa, setHoiXoa] = useState<
    { id: string; ten: string; hauQua: DongHauQua[] } | null>(null);
  const [dangXoa, setDangXoa] = useState(false);
  const [loiXoa, setLoiXoa] = useState("");

  const moHoiXoa = async (k: KhachHang) => {
    setLoiXoa("");
    try {
      const t = await Q.xemTruocXoaKhach(k.id);
      setHoiXoa({ id: k.id, ten: k.ten, hauQua: [
        // du_an.khach_hang_id là "on delete set null": dự án KHÔNG mất.
        // Nói thẳng ra, kẻo tưởng xoá khách là xoá sạch dự án của khách.
        { nhan: "dự án rơi mất liên kết khách (KHÔNG bị xoá)", so: t.duAn, mat: false },
        { nhan: "việc, KPI, đoạn chat bị xoá", so: 0, mat: true },
      ] });
    } catch (e) { setLoiDuyet(loiDocDuoc(e, `đếm dự án của khách “${k.ten}”`)); }
  };

  const xacNhanXoa = async () => {
    if (!hoiXoa) return;
    setDangXoa(true); setLoiXoa("");
    try { await Q.xoaKhach(hoiXoa.id); setHoiXoa(null); rKhach.taiLai(); rDuAn.taiLai(); }
    catch (e) { setLoiXoa(loiDocDuoc(e, "xoá khách hàng")); }
    finally { setDangXoa(false); }
  };

  const duyet = async (k: KhachHang, tt: TrangThaiKhach) => {
    setLoiDuyet(null);
    try {
      await Q.datTrangThaiKhach(k.id, tt, toi?.id ?? null);
      rKhach.taiLai();
    } catch (e) { setLoiDuyet(loiDocDuoc(e, `duyệt khách “${k.ten}”`)); }
  };

  const taiCsv = () => {
    const blob = new Blob([raCsv(hien, rNguoi.duLieu ?? [])],
                          { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `khach-hang-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  if (demo) {
    return (
      <div>
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Khách hàng</h1>
        <ChuaNoi canGi="cơ sở dữ liệu thật — chế độ demo không có khách hàng nào" />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-2xl">
            Khách hàng
          </h1>
          <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
            Hợp đồng &amp; dịch vụ. Một khách có thể có nhiều dự án.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={taiCsv} disabled={hien.length === 0}
            className="rounded-lg border border-zinc-300 px-3 py-2 text-[13px] font-medium text-zinc-600 hover:border-zinc-400 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300">
            Xuất CSV
          </button>
          {q.ghiDuoc && (
            <button type="button" onClick={() => setMoHop(true)}
              className="rounded-lg bg-ask-600 px-3.5 py-2 text-[13px] font-medium text-white hover:bg-ask-700">
              Thêm khách hàng
            </button>
          )}
        </div>
      </div>

      {(rKhach.loi ?? rDuAn.loi) && <Loi loi={rKhach.loi ?? rDuAn.loi!} />}
      {loiDuyet && (
        <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700 dark:bg-red-500/10 dark:text-red-300">
          {loiDuyet}
        </p>
      )}
      {rKhach.dangTai && <DangTai />}

      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Tất cả khách" value={tk.tatCa} hint="mọi tình trạng" />
        <Stat label="Hợp đồng" value={tk.hopDong} hint="đã là khách chính thức" />
        <Stat label="Đang thực thi" value={tk.dangThucThi} hint="có ít nhất 1 dự án đang chạy" />
        <Stat label="Chờ duyệt" value={tk.choDuyet}
          hint="nhân viên gửi lên, chờ quản lý" tone={tk.choDuyet ? "amber" : undefined} />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input value={tim} onChange={(e) => setTim(e.target.value)}
          placeholder="Tìm tên, mã khách, ngành…" aria-label="Tìm khách hàng"
          className="min-w-[200px] flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-[13px] outline-none focus:border-ask-500 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100" />
        <select value={trangThai} aria-label="Lọc theo tình trạng"
          onChange={(e) => setTrangThai(e.target.value as TrangThaiKhach | "")}
          className="rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-[13px] text-zinc-700 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-200">
          <option value="">Mọi tình trạng</option>
          <option value="chinh_thuc">Chính thức</option>
          <option value="cho_duyet">Chờ duyệt</option>
          <option value="tu_choi">Từ chối</option>
        </select>
      </div>

      {/* Dải nút dịch vụ dựng từ nhãn CÓ THẬT trong dữ liệu — nút lọc ra 0 dòng
          làm người dùng tưởng mất dữ liệu. */}
      <div className="mb-4 flex flex-wrap gap-1.5">
        {[{ v: "", n: "Mọi dịch vụ" }, ...nhanDangCo(ds).map((n) => ({ v: n, n }))].map((x) => (
          <button key={x.v || "tat-ca"} type="button" onClick={() => setDichVu(x.v)}
            aria-pressed={dichVu === x.v}
            className={`rounded-lg border px-2.5 py-1 text-[12px] font-medium transition ${
              dichVu === x.v
                ? "border-ask-500 bg-ask-50 text-ask-700 dark:bg-ask-500/15 dark:text-ask-300"
                : "border-zinc-300 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-600 dark:text-zinc-300"}`}>
            {x.n}
          </button>
        ))}
      </div>

      <Card className="!p-0">
        {hien.length === 0 ? (
          <p className="px-4 py-6 text-center text-[13px] text-zinc-500 dark:text-zinc-400">
            {ds.length === 0
              ? "Chưa có khách hàng nào. Bấm “Thêm khách hàng” để thêm."
              : "Không có khách nào khớp bộ lọc đang chọn."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800">
                  <Th>Khách hàng</Th><Th>Mã khách</Th><Th>Dịch vụ</Th>
                  <Th>Gói ngành</Th><Th>La bàn</Th><Th>Người phụ trách</Th>
                  <Th>Tình trạng</Th><Th>Mở</Th>
                </tr>
              </thead>
              <tbody>
                {hien.map((k) => {
                  const lb = tienDoLaBan(k.id, dsDuAn, rHoSo.duLieu ?? [], soMuc);
                  const soDuAn = dsDuAn.filter((d) => d.khach_hang_id === k.id).length;
                  return (
                    <tr key={k.id} className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/60">
                      <Td>
                        <div className="font-medium text-zinc-900 dark:text-zinc-50">{k.ten}</div>
                        {k.nganh && <div className="text-[12px] text-zinc-500">{k.nganh}</div>}
                      </Td>
                      <Td className="font-mono text-[12px] text-ask-600 dark:text-ask-400">{k.ma}</Td>
                      <Td>
                        <div className="flex flex-wrap gap-1">
                          {k.nhan.length === 0
                            ? <span className="text-zinc-400">—</span>
                            : k.nhan.map((n) => <Badge key={n}>{n}</Badge>)}
                        </div>
                      </Td>
                      <Td className="text-zinc-500">
                        {k.goi_nganh.length ? k.goi_nganh.join(" · ") : "—"}
                      </Td>
                      <Td className="text-zinc-500">
                        {/* Khách chưa có dự án thì KHÔNG viết 0/11: đọc nhầm
                            thành "đã mở ra mà chưa điền". */}
                        {lb ? (
                          <>
                            {lb.daDuyet}/{lb.tong} đã duyệt
                            {/* Một khách nhiều dự án thì tổng là 11 × số dự án.
                                Không nói ra thì nhìn "0/22" không hiểu 22 ở đâu
                                ra, vì cả màn chỉ nhắc tới 11 mục. */}
                            {soDuAn > 1 && (
                              <div className="text-[11px] text-zinc-400">{soDuAn} dự án</div>
                            )}
                          </>
                        ) : "chưa có dự án"}
                      </Td>
                      <Td className="text-zinc-500">
                        {k.phu_trach_id ? (tenNguoi.get(k.phu_trach_id) ?? "—") : "—"}
                      </Td>
                      <Td>
                        <Badge tone={TONE[k.trang_thai]}>{NHAN_TRANG_THAI_KHACH[k.trang_thai]}</Badge>
                        {q.duyetDuoc && k.trang_thai === "cho_duyet" && (
                          <span className="ml-2 inline-flex gap-1">
                            <button type="button" onClick={() => duyet(k, "chinh_thuc")}
                              className="rounded border border-green-500 px-1.5 py-0.5 text-[11px] font-medium text-green-700 hover:bg-green-50 dark:text-green-300">
                              Duyệt
                            </button>
                            <button type="button" onClick={() => duyet(k, "tu_choi")}
                              className="rounded border border-zinc-300 px-1.5 py-0.5 text-[11px] text-zinc-500 hover:bg-zinc-50 dark:border-zinc-600">
                              Từ chối
                            </button>
                          </span>
                        )}
                      </Td>
                      <Td>
                        {/* Trước đây nút này tắt khi khách chưa có dự án, mà
                            đó LẠI LÀ lúc cần bấm nhất: sang bên kia để mở dự
                            án đầu tiên cho khách. Và nó dẫn sang danh sách
                            chung, không lọc theo khách nào. */}
                        <button type="button"
                          onClick={() => { window.location.hash = duongDan("du-an", { khach: k.id }); }}
                          title={soDuAn === 0
                            ? "Khách này chưa có dự án nào — mở để thêm"
                            : `${soDuAn} dự án`}
                          className="rounded-lg border border-zinc-300 px-2 py-0.5 text-[12px] text-zinc-600 hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-600 dark:text-zinc-300">
                          Mở
                        </button>
                        {/* Chỉ quản trị. RLS (khach_xoa) cũng chặn sẵn, nhưng
                            để nút hiện rồi báo lỗi thì tưởng app hỏng. */}
                        {q.laQuanTri && (
                          <button type="button" onClick={() => void moHoiXoa(k)}
                            aria-label={`Xoá khách ${k.ten}`}
                            className="ml-1.5 rounded-lg border border-zinc-300 px-2 py-0.5 text-[12px] text-zinc-500 hover:border-rose-300 hover:text-rose-700 dark:border-zinc-600 dark:text-zinc-400 dark:hover:border-rose-500/50 dark:hover:text-rose-300">
                            Xoá
                          </button>
                        )}
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <p className="mt-3 text-[12px] text-zinc-500 dark:text-zinc-400">
        <Icon name="help" className="mr-1 inline h-3.5 w-3.5" />
        Hai cột trong bản thiết kế chưa có ở đây: <b>Hợp đồng</b> và <b>Giai đoạn
        gần nhất</b>. Cơ sở dữ liệu chưa có chỗ nào chứa số hợp đồng theo khách
        hay mốc giai đoạn, nên em để trống còn hơn hiện số không có thật.
      </p>

      {hoiXoa && (
        <HopXoa
          ten={hoiXoa.ten} loai="khách hàng" hauQua={hoiXoa.hauQua}
          dangXoa={dangXoa} loi={loiXoa}
          onXoa={() => void xacNhanXoa()} onDong={() => setHoiXoa(null)}
        />
      )}

      {moHop && (
        <HopThemKhach tuDuyet={q.duyetDuoc} toiId={toi?.id ?? null}
          dsNguoi={rNguoi.duLieu ?? []}
          dong={() => setMoHop(false)} xong={() => rKhach.taiLai()} />
      )}
    </div>
  );
}
