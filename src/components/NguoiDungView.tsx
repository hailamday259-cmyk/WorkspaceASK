/**
 * Người dùng & phân quyền, kèm danh sách thiết bị đang dùng app.
 *
 * Trước trang này app chỉ ĐỌC bảng nguoi: muốn đổi vai trò cho ai thì phải
 * vào SQL editor của Supabase gõ tay, và không có chỗ nào thấy được tài
 * khoản đang mở ở những máy nào.
 *
 * Phân quyền ở đây chỉ là đổi cột nguoi.vai_tro. Chặn thật nằm ở RLS của
 * Postgres, đọc cùng cột đó — nên đổi ở đây là đổi quyền thật, không phải
 * chỉ ẩn hiện nút.
 */

import { useEffect, useMemo, useState } from 'react'
import { quyen, useAuth } from '../lib/auth'
import { useNguoi } from '../hooks/useDuLieu'
import { loiDocDuoc } from '../lib/loiHam'
import { maThietBi } from '../lib/thietBi'
import * as Q from '../lib/queries'
import { Card, Icon, Stat } from './generated/seodoUi'
import { HopXoa, type DongHauQua } from './HopXoa'

const VAI: Q.VaiTro[] = ['quan_tri', 'quan_ly', 'nhan_vien', 'chi_xem']

function luc(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('vi-VN',
    { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

/** "3 phút trước" dễ đọc hơn mốc giờ khi đang soi máy lạ. */
function cachDay(iso: string): string {
  const giay = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (giay < 120) return 'vừa xong'
  if (giay < 3600) return `${Math.round(giay / 60)} phút trước`
  if (giay < 86400) return `${Math.round(giay / 3600)} giờ trước`
  return `${Math.round(giay / 86400)} ngày trước`
}

export function NguoiDungView() {
  const { toi, demo } = useAuth()
  const q = quyen(toi?.vai_tro)
  const rNguoi = useNguoi()
  const maMayNay = demo ? '' : maThietBi()

  const [dsMay, setDsMay] = useState<Q.ThietBi[] | null>(null)
  const [dsPhong, setDsPhong] = useState<Q.PhongBan[]>([])
  const [loi, setLoi] = useState('')
  const [bao, setBao] = useState('')
  const [dangLuu, setDangLuu] = useState('')
  const [emailMoi, setEmailMoi] = useState('')
  const [vaiMoi, setVaiMoi] = useState<Q.VaiTro>('nhan_vien')
  const [dangMoi, setDangMoi] = useState(false)
  const [ketQuaMoi, setKetQuaMoi] = useState('')
  const [loiMoi, setLoiMoi] = useState('')
  const [hoiThuHoi, setHoiThuHoi] = useState<
    { id: string; ten: string; hauQua: DongHauQua[] } | null>(null)

  useEffect(() => {
    if (demo) return
    // Phòng trống thì ô chọn chỉ còn "chưa xếp" — vẫn xem được màn, không vỡ.
    Q.layPhongBan().then(setDsPhong).catch(() => { /* bỏ qua */ })
  }, [demo])

  const taiMay = () => {
    if (demo) return
    // Quản trị xem mọi máy; người khác chỉ xem máy của chính mình — RLS cũng
    // chặn như vậy, chỗ này chỉ để khỏi gọi thừa.
    Q.layThietBi(q.laQuanTri ? undefined : toi?.id)
      .then(setDsMay)
      .catch((e) => setLoi(loiDocDuoc(e, 'đọc danh sách thiết bị')))
  }
  useEffect(taiMay, [demo, q.laQuanTri, toi?.id])

  const ds = rNguoi.duLieu ?? []
  const tenNguoi = useMemo(() => new Map(ds.map((n) => [n.id, n.ho_ten])), [ds])
  const mayTheoNguoi = useMemo(() => {
    const m = new Map<string, Q.ThietBi[]>()
    for (const t of dsMay ?? []) {
      const c = m.get(t.nguoi_id); if (c) c.push(t); else m.set(t.nguoi_id, [t])
    }
    return m
  }, [dsMay])

  const doi = async (id: string, viec: () => Promise<void>) => {
    setLoi(''); setBao(''); setDangLuu(id)
    try { await viec(); rNguoi.taiLai(); setBao('Đã lưu.') }
    catch (e) { setLoi(loiDocDuoc(e, 'lưu thay đổi')) }
    finally { setDangLuu('') }
  }

  const moHoiThuHoi = (t: Q.ThietBi) => {
    const laMayNay = t.ma_thiet_bi === maMayNay
    setHoiThuHoi({
      id: t.id,
      ten: `${t.trinh_duyet ?? 'Trình duyệt lạ'} trên ${t.he_dieu_hanh ?? 'máy lạ'}`,
      hauQua: [
        { nhan: laMayNay
          ? 'đây CHÍNH LÀ máy bạn đang ngồi — bạn sẽ bị đăng xuất'
          : 'máy đó bị đăng xuất khỏi app trong vòng 1 phút', so: 1, mat: true },
        { nhan: 'dữ liệu của người dùng bị xoá', so: 0, mat: false },
      ],
    })
  }

  const xacNhanThuHoi = async () => {
    if (!hoiThuHoi || !toi) return
    setDangLuu(hoiThuHoi.id)
    try { await Q.thuHoiThietBi(hoiThuHoi.id, toi.id); setHoiThuHoi(null); taiMay() }
    catch (e) { setLoi(loiDocDuoc(e, 'thu hồi thiết bị')) }
    finally { setDangLuu('') }
  }

  const guiLoiMoi = async () => {
    setKetQuaMoi(''); setLoiMoi(''); setDangMoi(true)
    try {
      const r = await Q.moiNguoi(emailMoi, vaiMoi, window.location.origin)
      setKetQuaMoi(`Đã gửi lời mời tới ${r.email} — vai trò ${Q.NHAN_VAI_TRO[vaiMoi]}. `
        + 'Họ bấm link trong thư, đặt mật khẩu, là vào được.')
      setEmailMoi('')
      // Họ chưa có trong bảng nguoi cho tới khi bấm link, nên không tải lại
      // danh sách ở đây — tải lại chỉ cho ra đúng danh sách cũ.
    } catch (e) {
      setLoiMoi(loiDocDuoc(e, 'gửi lời mời'))
    } finally {
      setDangMoi(false)
    }
  }

  if (demo) {
  return (
      <div className="space-y-3">
        <h2 className="text-[17px] font-semibold text-zinc-900 dark:text-zinc-50">
          Người dùng &amp; phân quyền
        </h2>
        <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
          Đang ở chế độ demo, chưa nối Supabase nên không có người dùng thật.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[17px] font-semibold text-zinc-900 dark:text-zinc-50">
          Người dùng &amp; phân quyền
        </h2>
        <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
          Vai trò ở đây là quyền THẬT: Postgres đọc đúng cột này để cho hay chặn
          mỗi lần đọc ghi, không phải chỉ ẩn hiện nút.
        </p>
      </div>

      {loi && (
        <p className="rounded-xl bg-rose-50 px-3 py-2.5 text-[13px] text-rose-700
          dark:bg-rose-500/10 dark:text-rose-300">{loi}</p>
      )}
      {bao && (
        <p className="rounded-xl bg-emerald-50 px-3 py-2.5 text-[13px] text-emerald-800
          dark:bg-emerald-500/10 dark:text-emerald-200">{bao}</p>
      )}

      <div className="grid gap-3 sm:grid-cols-4">
        {VAI.map((v) => (
          <Stat key={v} label={Q.NHAN_VAI_TRO[v]}
            value={ds.filter((n) => n.vai_tro === v).length}
            hint={Q.TA_VAI_TRO[v]} />
        ))}
      </div>

      {/* Mời người mới: gọi hàm Edge moi-nguoi, vì tạo tài khoản đăng nhập
          cần khoá máy chủ của Supabase — khoá đó TUYỆT ĐỐI không được nằm
          trong bản web, ai mở F12 cũng đọc được và nó bỏ qua toàn bộ RLS.
          Vai trò đi kèm lời mời được ghi xuống bảng loi_moi TRƯỚC khi thư
          gửi đi, rồi trigger đọc ra lúc họ bấm link. Xem migration 0016. */}
      {q.laQuanTri && (
        <Card>
          <div className="text-[13px] font-semibold text-zinc-800 dark:text-zinc-100">
            Mời người mới
          </div>
          <p className="mt-1 text-[12.5px] text-zinc-500 dark:text-zinc-400">
            Họ nhận thư, tự đặt mật khẩu, rồi vào app đúng vai trò anh chọn ở đây.
          </p>

          <div className="mt-3 flex flex-wrap items-end gap-2">
            <label className="min-w-[220px] flex-1 text-[12px] font-medium text-zinc-600 dark:text-zinc-300">
              Email người được mời
              <input
                type="email"
                value={emailMoi}
                onChange={(e) => setEmailMoi(e.target.value)}
                placeholder="ten@vi-du.vn"
                aria-label="Email người được mời"
                className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[13px] text-zinc-900 outline-none focus:border-ask-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              />
            </label>
            <label className="text-[12px] font-medium text-zinc-600 dark:text-zinc-300">
              Vai trò
              <select
                value={vaiMoi}
                onChange={(e) => setVaiMoi(e.target.value as Q.VaiTro)}
                aria-label="Vai trò của người được mời"
                className="mt-1 block rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[13px] text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              >
                {VAI.map((v) => (
                  <option key={v} value={v}>{Q.NHAN_VAI_TRO[v]}</option>
                ))}
              </select>
            </label>
            <button
              type="button"
              disabled={dangMoi || !emailMoi.trim()}
              onClick={guiLoiMoi}
              className="rounded-lg bg-ask-600 px-3 py-1.5 text-[12.5px] font-medium text-white transition hover:bg-ask-700 disabled:opacity-50"
            >
              {dangMoi ? 'Đang gửi…' : 'Gửi lời mời'}
            </button>
          </div>

          <p className="mt-2 text-[12px] text-zinc-500 dark:text-zinc-400">
            {Q.TA_VAI_TRO[vaiMoi]}
          </p>

          {ketQuaMoi && (
            <p
              role="status"
              className="mt-2.5 rounded-lg bg-aqua-50 px-2.5 py-2 text-[12.5px] text-aqua-700 dark:bg-aqua-500/10 dark:text-aqua-300"
            >
              {ketQuaMoi}
            </p>
          )}
          {loiMoi && (
            <p
              role="alert"
              className="mt-2.5 rounded-lg bg-ember-50 px-2.5 py-2 text-[12.5px] text-ember-700 dark:bg-ember-500/10 dark:text-ember-300"
            >
              {loiMoi}
            </p>
          )}

          <p className="mt-2.5 text-[12px] text-zinc-400 dark:text-zinc-500">
            Lời mời hết hạn sau 7 ngày. Quá hạn mới bấm link thì họ vẫn vào
            được nhưng chỉ ở vai trò Chỉ xem — mời lại là xong.
          </p>
        </Card>
      )}

      {/* ----------------------------------------------------- bảng người */}
      <Card pad={false} className="overflow-x-auto">
        <table className="w-full min-w-[760px]">
          <thead>
            <tr className="border-b border-zinc-100 dark:border-zinc-800">
              <th className="px-4 py-2.5 text-left text-[12px] font-medium text-zinc-500">Người</th>
              <th className="px-4 py-2.5 text-left text-[12px] font-medium text-zinc-500">Vai trò</th>
              <th className="px-4 py-2.5 text-left text-[12px] font-medium text-zinc-500">Phòng ban</th>
              <th className="px-4 py-2.5 text-left text-[12px] font-medium text-zinc-500">Giờ/ngày</th>
              <th className="px-4 py-2.5 text-left text-[12px] font-medium text-zinc-500">Đang làm</th>
              <th className="px-4 py-2.5 text-left text-[12px] font-medium text-zinc-500">Thiết bị</th>
            </tr>
          </thead>
          <tbody>
            {ds.map((n) => {
              const may = mayTheoNguoi.get(n.id) ?? []
              const conSong = may.filter((m) => !m.thu_hoi_luc).length
              const laToi = n.id === toi?.id
              return (
                <tr key={n.id} className="border-b border-zinc-50 last:border-0 dark:border-zinc-800/60">
                  <td className="px-4 py-2.5">
                    <div className="text-[13px] text-zinc-900 dark:text-zinc-50">
                      {n.ho_ten}{laToi && <span className="ml-1.5 text-[11px] text-ask-600">(bạn)</span>}
                    </div>
                    <div className="text-[12px] text-zinc-400">{n.email}</div>
                  </td>
                  <td className="px-4 py-2.5">
                    {q.laQuanTri && !laToi ? (
                      <select value={n.vai_tro} disabled={dangLuu === n.id}
                        aria-label={`Vai trò của ${n.email}`}
                        onChange={(e) => void doi(n.id,
                          () => Q.doiVaiTro(n.id, e.target.value as Q.VaiTro))}
                        className="rounded-lg border border-zinc-300 bg-white px-2 py-1 text-[12.5px]
                          disabled:opacity-50 dark:border-zinc-600 dark:bg-zinc-800">
                        {VAI.map((v) => <option key={v} value={v}>{Q.NHAN_VAI_TRO[v]}</option>)}
                      </select>
                    ) : (
                      <span className="text-[12.5px] text-zinc-600 dark:text-zinc-300">
                        {Q.NHAN_VAI_TRO[n.vai_tro as Q.VaiTro]}
                        {/* Tự hạ vai trò của chính mình là cách nhanh nhất để
                            khoá cửa mà bỏ quên chìa bên trong: nếu đó là quản
                            trị duy nhất thì không còn ai nâng lại được. */}
                        {laToi && q.laQuanTri && (
                          <span className="ml-1.5 text-[11px] text-zinc-400">
                            không tự đổi vai trò của mình
                          </span>
                        )}
                      </span>
                    )}
                  </td>
                  {/* Phòng ban quyết định người này thấy tệp của phòng nào
                      trong kho tệp. Chưa xếp phòng thì không thấy tệp nào. */}
                  <td className="px-4 py-2.5">
                    {q.laQuanTri ? (
                      <select value={n.phong_ban_ma ?? ''} disabled={dangLuu === n.id}
                        aria-label={`Phòng ban của ${n.email}`}
                        onChange={(e) => void doi(n.id,
                          () => Q.xepPhongChoNguoi(n.id, e.target.value || null))}
                        className="rounded-lg border border-zinc-300 bg-white px-2 py-1 text-[12.5px]
                          disabled:opacity-50 dark:border-zinc-600 dark:bg-zinc-800">
                        <option value="">— chưa xếp —</option>
                        {dsPhong.map((p) => <option key={p.ma} value={p.ma}>{p.ten}</option>)}
                      </select>
                    ) : (
                      <span className="text-[12.5px] text-zinc-600 dark:text-zinc-300">
                        {dsPhong.find((p) => p.ma === n.phong_ban_ma)?.ten ?? '—'}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    {q.laQuanTri ? (
                      <input type="number" min={1} max={24} step={0.5}
                        defaultValue={n.quy_gio_ngay} disabled={dangLuu === n.id}
                        aria-label={`Quỹ giờ mỗi ngày của ${n.email}`}
                        onBlur={(e) => {
                          const g = Number(e.target.value)
                          if (g !== n.quy_gio_ngay && g > 0 && g <= 24) {
                            void doi(n.id, () => Q.doiQuyGio(n.id, g))
                          }
                        }}
                        className="w-16 rounded-lg border border-zinc-300 bg-white px-2 py-1
                          text-[12.5px] disabled:opacity-50 dark:border-zinc-600 dark:bg-zinc-800" />
                    ) : (
                      <span className="text-[12.5px] text-zinc-600 dark:text-zinc-300">
                        {n.quy_gio_ngay}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    {q.laQuanTri && !laToi ? (
                      <button type="button" disabled={dangLuu === n.id}
                        aria-label={`Bật tắt làm việc của ${n.email}`}
                        onClick={() => void doi(n.id,
                          () => Q.datDangLamViec(n.id, !n.dang_lam_viec))}
                        className={`rounded-full px-2.5 py-1 text-[11.5px] font-medium transition ${
                          n.dang_lam_viec
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                            : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'}`}>
                        {n.dang_lam_viec ? 'Đang làm' : 'Nghỉ'}
                      </button>
                    ) : (
                      <span className="text-[12.5px] text-zinc-500">
                        {n.dang_lam_viec ? 'Đang làm' : 'Nghỉ'}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-[12.5px] text-zinc-600 dark:text-zinc-300">
                    {dsMay === null ? '…' : conSong ? `${conSong} máy` : '—'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </Card>

      {/* ----------------------------------------------------- thiết bị */}
      <div>
        <h3 className="text-[15px] font-semibold text-zinc-900 dark:text-zinc-50">
          Thiết bị đang dùng app
        </h3>
        <p className="mt-1 text-[12.5px] text-zinc-500 dark:text-zinc-400">
          {q.laQuanTri ? 'Mọi máy của mọi người.' : 'Các máy của riêng bạn.'}{' '}
          Thu hồi thì máy đó bị đăng xuất khỏi app trong vòng một phút.
        </p>
        <p className="mt-1.5 rounded-lg bg-amber-50 px-3 py-2 text-[12px] text-amber-800
          dark:bg-amber-500/10 dark:text-amber-200">
          <Icon name="alert" className="mr-1 inline h-3.5 w-3.5" />
          Hai điều cần biết: thông tin máy do trình duyệt tự khai nên <b>giả
          được</b> — dùng để nhận ra máy lạ bằng mắt, đừng coi là hàng rào an
          ninh. Và thu hồi ở đây đăng xuất máy đó khỏi app chứ <b>không huỷ
          phiên Supabase</b>; mất máy thật thì đổi mật khẩu và đăng xuất tài
          khoản đó trong bảng điều khiển Supabase.
        </p>

        <div className="mt-3 space-y-2">
          {dsMay === null && <p className="text-[13px] text-zinc-400">Đang tải…</p>}
          {dsMay?.length === 0 && (
            <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
              Chưa ghi nhận máy nào. Mỗi trình duyệt tự khai khi mở app.
            </p>
          )}
          {dsMay?.map((t) => {
            const laMayNay = t.ma_thiet_bi === maMayNay
            return (
              <div key={t.id}
                className={`flex flex-wrap items-center gap-3 rounded-xl border px-3 py-2.5 ${
                  t.thu_hoi_luc
                    ? 'border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-800/40'
                    : 'border-zinc-200 dark:border-zinc-800'}`}>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] text-zinc-800 dark:text-zinc-100">
                    {t.trinh_duyet ?? 'Trình duyệt lạ'} trên {t.he_dieu_hanh ?? 'máy lạ'}
                    {laMayNay && (
                      <span className="ml-1.5 rounded-full bg-ask-50 px-1.5 py-0.5 text-[11px]
                        text-ask-700 dark:bg-ask-500/15 dark:text-ask-300">máy này</span>
                    )}
                    {t.thu_hoi_luc && (
                      <span className="ml-1.5 rounded-full bg-rose-50 px-1.5 py-0.5 text-[11px]
                        text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">đã thu hồi</span>
                    )}
                  </p>
                  <p className="mt-0.5 text-[12px] text-zinc-500 dark:text-zinc-400">
                    {q.laQuanTri && `${tenNguoi.get(t.nguoi_id) ?? 'người lạ'} · `}
                    màn {t.man_hinh ?? '—'} · dùng {cachDay(t.lan_cuoi)}
                    {' · '}lần đầu {luc(t.lan_dau)}
                    {t.thu_hoi_luc && ` · thu hồi ${luc(t.thu_hoi_luc)}`}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-zinc-400"
                    title={t.tac_nhan ?? ''}>
                    {t.tac_nhan ?? '—'}
                  </p>
                </div>
                {t.thu_hoi_luc ? (
                  <button type="button" disabled={dangLuu === t.id}
                    aria-label={`Bỏ thu hồi ${t.id}`}
                    onClick={() => void doi(t.id, async () => { await Q.boThuHoi(t.id); taiMay() })}
                    className="shrink-0 rounded-lg border border-zinc-300 px-2.5 py-1.5 text-[12.5px]
                      text-zinc-600 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-600
                      dark:text-zinc-300">
                    Bỏ thu hồi
                  </button>
                ) : (
                  <button type="button" disabled={dangLuu === t.id}
                    aria-label={`Thu hồi ${t.id}`}
                    onClick={() => moHoiThuHoi(t)}
                    className="shrink-0 rounded-lg border border-rose-300 px-2.5 py-1.5 text-[12.5px]
                      font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50
                      dark:border-rose-500/40 dark:text-rose-300 dark:hover:bg-rose-500/10">
                    Thu hồi
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {hoiThuHoi && (
        <HopXoa
          ten={hoiThuHoi.ten} loai="thiết bị" hauQua={hoiThuHoi.hauQua}
          dangXoa={dangLuu === hoiThuHoi.id} loi=""
          onXoa={() => void xacNhanThuHoi()} onDong={() => setHoiThuHoi(null)}
        />
      )}
    </div>
  )
}
