/**
 * Màn duyệt đề xuất lịch. Đây là chốt chặn: bộ xếp lịch chỉ đề xuất, việc
 * chỉ đổi thật khi người có quyền bấm Duyệt. RLS chặn ở cùng chỗ, nên ẩn
 * nút chỉ là cho đỡ rối mắt chứ không phải là lớp bảo vệ.
 */

import { useState } from 'react'
import { useAuth, quyen } from '../lib/auth'
import { useDeXuatChoDuyet, useNguoi } from '../hooks/useDuLieu'
import * as Q from '../lib/queries'
import { NHAN_CANH_BAO, type ViecTrongDeXuat } from '../lib/lapLich'
import type { CanhBaoXep } from '../lib/scheduler'
import { nhanNgay } from '../lib/ngay'
import { DangTai, Loi } from './TrangThai'

export function DuyetLich() {
  const { toi } = useAuth()
  const { duLieu: ds, dangTai, loi, taiLai } = useDeXuatChoDuyet()
  const { duLieu: dsNguoi } = useNguoi()
  const [dangChay, setDangChay] = useState<string | null>(null)
  const [bao, setBao] = useState<string | null>(null)

  const q = quyen(toi?.vai_tro)
  const ten = new Map((dsNguoi ?? []).map((n) => [n.id, n.ho_ten]))

  async function duyet(id: string) {
    if (!toi) return
    setDangChay(id)
    setBao(null)
    try {
      const viec = await Q.duyetDeXuat(id, toi.id)
      setBao(`Đã duyệt. ${viec.length} việc được cập nhật vào lịch.`)
      taiLai()
    } catch (e) {
      setBao(e instanceof Error ? e.message : 'Duyệt không thành công.')
    } finally {
      setDangChay(null)
    }
  }

  async function tuChoi(id: string) {
    if (!toi) return
    const lyDo = window.prompt('Lý do từ chối (người đề xuất sẽ đọc được):')
    if (lyDo == null) return
    setDangChay(id)
    setBao(null)
    try {
      await Q.tuChoiDeXuat(id, toi.id, lyDo.trim() || 'Không nêu lý do')
      setBao('Đã từ chối đề xuất.')
      taiLai()
    } catch (e) {
      setBao(e instanceof Error ? e.message : 'Từ chối không thành công.')
    } finally {
      setDangChay(null)
    }
  }

  if (dangTai) return <DangTai />
  if (loi) return <Loi loi={loi} taiLai={taiLai} />

  // Báo kết quả phải nằm NGOÀI nhánh rỗng: duyệt xong thì danh sách rỗng
  // ngay, nếu để bên trong thì người bấm không thấy gì xác nhận cả.
  const khoiBao = bao ? (
    <div
      role="status"
      className="mb-4 rounded-xl bg-ask-50 px-4 py-3 text-[13px] text-ask-800 dark:bg-ask-950 dark:text-ask-200"
    >
      {bao.split('\n').map((d, i) => (
        <div key={i}>{d}</div>
      ))}
    </div>
  ) : null

  if (!ds?.length) {
    return (
      <>
      {khoiBao}
      <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center dark:border-zinc-800 dark:bg-zinc-900">
        <p className="text-[14px] font-medium text-zinc-700 dark:text-zinc-200">
          Không có đề xuất nào đang chờ duyệt.
        </p>
        <p className="mt-1 text-[12.5px] text-zinc-500">
          Khi bộ xếp lịch chạy, đề xuất mới sẽ hiện ở đây.
        </p>
      </div>
      </>
    )
  }

  return (
    <div className="space-y-4">
      {khoiBao}

      {ds.map((dx) => {
        const viec = (dx.viec_de_xuat ?? []) as ViecTrongDeXuat[]
        // Việc mới và việc xếp lại đọc khác nhau hẳn: cái đầu là thêm vào
        // bảng, cái sau là dời cái đã có. Gộp làm một thì người duyệt không
        // biết mình đang đồng ý thêm bao nhiêu việc.
        const moi = viec.filter((v) => !v.viec_id)
        const doiLich = viec.filter((v) => v.viec_id)
        const canhBao = (dx.canh_bao ?? []) as CanhBaoXep[]
        const nang = canhBao.filter(
          (c) => c.loai === 'qua_tai' || c.loai === 'vuot_moc' || c.loai === 'vong_phu_thuoc',
        )
        return (
          <article
            key={dx.id}
            className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
          >
            <header className="border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-[14.5px] font-semibold">{dx.tom_tat}</h3>
                {dx.nguon === 'tu_dong' && (
                  <span className="rounded-full bg-gold-100 px-2 py-0.5 text-[11px] font-medium text-gold-800 dark:bg-gold-500/15 dark:text-gold-300">
                    Máy soạn theo lịch
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[12px] text-zinc-500">
                {/* Lượt chạy theo lịch không có người yêu cầu — đừng ghi
                    "Không rõ", nghe như dữ liệu hỏng. Nói thẳng là máy soạn. */}
                {dx.nguon === 'tu_dong'
                  ? 'Không ai gõ câu này — lượt soạn tự động'
                  : `${(dx.nguoi_yeu_cau_id && ten.get(dx.nguoi_yeu_cau_id)) || 'Không rõ'} đề xuất`}
                {' · '}{moi.length > 0 ? `${moi.length} việc mới` : `${viec.length} việc đổi lịch`}
                {moi.length > 0 && doiLich.length > 0 && `, ${doiLich.length} việc đổi lịch`}
                {canhBao.length > 0 && ` · ${canhBao.length} cảnh báo`}
              </p>
              {/* Luật của người dùng: phải nói ra đã dùng skill nào, đừng áp
                  lặng lẽ. Đề xuất không qua skill nào thì nói thẳng ra thế,
                  vì đó là thứ đáng ngờ chứ không phải chuyện bình thường. */}
              <p className="mt-1 text-[11.5px]">
                {dx.chuan_ma?.length ? (
                  <span className="text-ask-700 dark:text-ask-300">
                    🎯 Soạn theo skill: {dx.chuan_ma.join(' · ')}
                    {dx.mo_hinh ? ` — ${dx.mo_hinh}` : ''}
                  </span>
                ) : dx.nguon === 'tu_dong' ? (
                  <span className="text-ember-700 dark:text-ember-300">
                    ⚠ Không qua skill nào — đọc kỹ hơn bình thường
                  </span>
                ) : null}
              </p>
            </header>

            {nang.length > 0 && (
              <div className="border-b border-ember-200 bg-ember-50 px-5 py-3 dark:border-ember-900 dark:bg-ember-950/40">
                <p className="text-[12px] font-semibold text-ember-800 dark:text-ember-200">
                  Đọc kỹ trước khi duyệt
                </p>
                <ul className="mt-1.5 space-y-1">
                  {nang.map((c, i) => (
                    <li key={i} className="text-[12.5px] text-ember-900 dark:text-ember-200">
                      <span className="font-medium">{NHAN_CANH_BAO[c.loai] ?? c.loai}:</span>{' '}
                      {c.thong_diep}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="max-h-[320px] overflow-y-auto">
              <table className="w-full">
                <thead className="sticky top-0 bg-zinc-50 text-left text-[11px] uppercase tracking-wide text-zinc-500 dark:bg-zinc-950">
                  <tr>
                    <th className="px-5 py-2 font-medium">Việc</th>
                    <th className="px-3 py-2 font-medium">Người làm</th>
                    <th className="px-3 py-2 font-medium">Lịch mới</th>
                    <th className="px-5 py-2 font-medium">Đang là</th>
                  </tr>
                </thead>
                <tbody>
                  {viec.map((v) => (
                    <tr
                      key={v.viec_id}
                      className="border-t border-zinc-100 text-[12.5px] dark:border-zinc-800"
                    >
                      <td className="px-5 py-2.5">{v.ten}</td>
                      <td className="px-3 py-2.5 text-zinc-600 dark:text-zinc-300">
                        {v.nguoi_lam_id ? (ten.get(v.nguoi_lam_id) ?? '—') : 'chưa gán'}
                        {v.cu && v.cu.nguoi_lam_id !== v.nguoi_lam_id && (
                          <span className="ml-1 text-[11px] text-gold-700 dark:text-gold-400">
                            (đổi người)
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums">
                        {nhanNgay(v.bat_dau, 'chưa đặt')} → {nhanNgay(v.han, 'chưa đặt hạn')}
                        <span className="ml-1.5 text-[11px] text-zinc-400">{v.gio_uoc}h</span>
                      </td>
                      <td className="px-5 py-2.5 tabular-nums text-zinc-400">
                        {v.cu?.han
                          ? `${nhanNgay(v.cu.bat_dau, 'chưa đặt')} → ${nhanNgay(v.cu.han)}`
                          : 'chưa có lịch'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <footer className="flex items-center gap-2 border-t border-zinc-200 px-5 py-3 dark:border-zinc-800">
              {q.duyetDuoc ? (
                <>
                  <button
                    onClick={() => void duyet(dx.id)}
                    disabled={dangChay === dx.id}
                    className="rounded-lg bg-ask-600 px-3.5 py-2 text-[13px] font-medium text-white transition hover:bg-ask-700 disabled:opacity-50"
                  >
                    {dangChay === dx.id ? 'Đang áp…' : 'Duyệt và áp vào lịch'}
                  </button>
                  <button
                    onClick={() => void tuChoi(dx.id)}
                    disabled={dangChay === dx.id}
                    className="rounded-lg border border-zinc-300 px-3.5 py-2 text-[13px] transition hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                  >
                    Từ chối
                  </button>
                </>
              ) : (
                <p className="text-[12.5px] text-zinc-500">
                  Chỉ quản lý hoặc quản trị mới duyệt được đề xuất này.
                </p>
              )}
            </footer>
          </article>
        )
      })}
    </div>
  )
}
