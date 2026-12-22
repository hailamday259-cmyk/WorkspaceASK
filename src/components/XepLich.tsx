/**
 * Trang xếp lịch: bấm chạy → xem kết quả → gửi thành đề xuất chờ duyệt.
 *
 * Không có bước nào ghi thẳng vào bảng viec. Kết quả chạy chỉ nằm trong
 * trình duyệt cho tới khi người dùng bấm "Gửi duyệt", và việc chỉ đổi thật
 * khi quản lý bấm Duyệt ở trang Duyệt lịch.
 */

import { useState } from 'react'
import { useAuth, quyen } from '../lib/auth'
import { useDuAn } from '../hooks/useDuLieu'
import * as Q from '../lib/queries'
import { lapLich, taoDeXuatTuLich, NHAN_CANH_BAO, type KetQuaLap } from '../lib/lapLich'
import { nhanNgay } from '../lib/ngay'
import { DuyetLich } from './DuyetLich'

export function XepLichView() {
  const { toi, demo } = useAuth()
  const { duLieu: dsDuAn } = useDuAn()
  const [kq, setKq] = useState<KetQuaLap | null>(null)
  const [chay, setChay] = useState(false)
  const [guiDi, setGuiDi] = useState(false)
  const [bao, setBao] = useState<string | null>(null)
  const [loc, setLoc] = useState<string[]>([])
  // Đổi số này để danh sách đề xuất bên dưới tải lại sau khi gửi.
  const [lanGui, setLanGui] = useState(0)
  const [cuoiTuan, setCuoiTuan] = useState(false)

  const q = quyen(toi?.vai_tro)

  async function chayXep() {
    setChay(true)
    setBao(null)
    setKq(null)
    try {
      const r = await lapLich({
        duAnIds: loc.length ? loc : undefined,
        lamCuoiTuan: cuoiTuan,
      })
      setKq(r)
      if (!r.viec.length) setBao('Không có việc nào cần xếp — mọi việc đều đã xong hoặc đã huỷ.')
    } catch (e) {
      setBao(e instanceof Error ? e.message : 'Xếp lịch không thành công.')
    } finally {
      setChay(false)
    }
  }

  async function gui() {
    if (!kq || !toi) return
    setGuiDi(true)
    setBao(null)
    try {
      const hienTai = await Q.layViec({})
      const tom =
        `Xếp lại lịch ${loc.length ? `${loc.length} dự án` : 'toàn bộ'} ` +
        `từ ${nhanNgay(new Date().toISOString().slice(0, 10))}`
      const dx = await taoDeXuatTuLich(kq, toi.id, tom, hienTai)
      const so = (dx.viec_de_xuat ?? []).length
      setBao(
        so === 0
          ? 'Lịch mới không khác lịch hiện tại, nên không gửi đề xuất nào.'
          : `Đã gửi đề xuất ${so} việc đổi lịch. Chờ quản lý duyệt ở mục dưới.`,
      )
      setKq(null)
      setLanGui((n) => n + 1)
    } catch (e) {
      setBao(e instanceof Error ? e.message : 'Gửi đề xuất không thành công.')
    } finally {
      setGuiDi(false)
    }
  }

  if (demo) {
    return (
      <Khung>
        <p className="text-[13px] text-zinc-600 dark:text-zinc-300">
          Bộ xếp lịch cần dữ liệu thật: quỹ giờ từng người, định mức giờ theo loại việc,
          ngày nghỉ và danh sách việc. Nối app vào Supabase rồi mở lại trang này.
        </p>
      </Khung>
    )
  }

  const treo = kq?.viec.filter((v) => v.treo) ?? []
  const xepDuoc = kq?.viec.filter((v) => !v.treo) ?? []

  return (
    <div className="space-y-6">
      <Khung>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-[12.5px]">
            <span className="mb-1 block text-zinc-500">Dự án</span>
            <select
              multiple={false}
              value={loc[0] ?? ''}
              onChange={(e) => setLoc(e.target.value ? [e.target.value] : [])}
              className="rounded-lg border border-zinc-300 px-3 py-2 text-[13px] dark:border-zinc-700 dark:bg-zinc-900"
            >
              <option value="">Tất cả dự án</option>
              {(dsDuAn ?? []).map((d) => (
                <option key={d.id} value={d.id}>{d.ten}</option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2 pb-2 text-[12.5px]">
            <input
              type="checkbox"
              checked={cuoiTuan}
              onChange={(e) => setCuoiTuan(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300"
            />
            Xếp cả thứ bảy, chủ nhật
          </label>

          <button
            onClick={() => void chayXep()}
            disabled={chay}
            className="ml-auto rounded-lg bg-ask-600 px-4 py-2 text-[13px] font-medium text-white transition hover:bg-ask-700 disabled:opacity-50"
          >
            {chay ? 'Đang xếp…' : 'Chạy xếp lịch'}
          </button>
        </div>

        <p className="mt-3 text-[12px] text-zinc-500">
          Bộ xếp lịch không bao giờ nhét quá quỹ giờ mỗi ngày của một người. Việc không
          vừa thì bị đẩy sang ngày sau và báo cảnh báo, chứ không ép.
        </p>
      </Khung>

      {bao && (
        <div role="status" className="rounded-xl bg-ask-50 px-4 py-3 text-[13px] text-ask-800 dark:bg-ask-950 dark:text-ask-200">
          {bao.split('\n').map((d, i) => <div key={i}>{d}</div>)}
        </div>
      )}

      {kq && (
        <Khung>
          <div className="mb-4 flex flex-wrap items-center gap-4">
            <O nhan="Việc xếp được" so={xepDuoc.length} />
            <O nhan="Việc treo" so={treo.length} mau={treo.length ? 'do' : undefined} />
            <O nhan="Cảnh báo" so={kq.canhBao.length} mau={kq.canhBao.length ? 'vang' : undefined} />
            {q.ghiDuoc && xepDuoc.length > 0 && (
              <button
                onClick={() => void gui()}
                disabled={guiDi}
                className="ml-auto rounded-lg bg-ask-600 px-4 py-2 text-[13px] font-medium text-white transition hover:bg-ask-700 disabled:opacity-50"
              >
                {guiDi ? 'Đang gửi…' : 'Gửi duyệt'}
              </button>
            )}
          </div>

          {kq.canhBao.length > 0 && (
            <ul className="mb-4 space-y-1.5 rounded-xl bg-gold-50 p-4 dark:bg-gold-950/30">
              {kq.canhBao.map((c, i) => (
                <li key={i} className="text-[12.5px] text-gold-900 dark:text-gold-200">
                  <span className="font-medium">{NHAN_CANH_BAO[c.loai] ?? c.loai}:</span> {c.thong_diep}
                </li>
              ))}
            </ul>
          )}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead className="text-left text-[11px] uppercase tracking-wide text-zinc-500">
                <tr>
                  <th className="py-2 font-medium">Việc</th>
                  <th className="py-2 font-medium">Người làm</th>
                  <th className="py-2 font-medium">Bắt đầu → Hạn</th>
                  <th className="py-2 font-medium">Giờ</th>
                </tr>
              </thead>
              <tbody>
                {xepDuoc.map((v) => (
                  <tr key={v.khoa} className="border-t border-zinc-100 text-[12.5px] dark:border-zinc-800">
                    <td className="py-2.5">{v.ten}</td>
                    <td className="py-2.5 text-zinc-600 dark:text-zinc-300">
                      {v.nguoi_lam_id ? (kq.tenNguoi[v.nguoi_lam_id] ?? '—') : 'chưa gán'}
                    </td>
                    <td className="py-2.5 tabular-nums">
                      {nhanNgay(v.bat_dau, 'chưa đặt')} → {nhanNgay(v.han, 'chưa đặt hạn')}
                      {v.lat.length > 1 && (
                        <span className="ml-1.5 text-[11px] text-zinc-400">{v.lat.length} ngày</span>
                      )}
                    </td>
                    <td className="py-2.5 tabular-nums text-zinc-500">{v.gio_uoc}h</td>
                  </tr>
                ))}
                {treo.map((v) => (
                  <tr key={v.khoa} className="border-t border-zinc-100 text-[12.5px] text-zinc-400 dark:border-zinc-800">
                    <td className="py-2.5 line-through">{v.ten}</td>
                    <td className="py-2.5" colSpan={3}>không xếp được</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Khung>
      )}

      <div>
        <h2 className="mb-3 text-[15px] font-semibold">Đề xuất chờ duyệt</h2>
        <DuyetLich key={lanGui} />
      </div>
    </div>
  )
}

function Khung({ children }: { children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      {children}
    </section>
  )
}

function O({ nhan, so, mau }: { nhan: string; so: number; mau?: 'do' | 'vang' }) {
  const m =
    mau === 'do' ? 'text-ember-600 dark:text-ember-400'
    : mau === 'vang' ? 'text-gold-700 dark:text-gold-400'
    : 'text-zinc-900 dark:text-zinc-100'
  return (
    <div>
      <div className={`text-[20px] font-semibold tabular-nums ${m}`}>{so}</div>
      <div className="text-[11.5px] text-zinc-500">{nhan}</div>
    </div>
  )
}
