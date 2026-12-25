/**
 * Bảng điều khiển lượt soạn lịch tự động.
 *
 * Nút này KHÔNG tạo việc. Hàm trên máy chủ chỉ ghi đề xuất chờ duyệt, nên
 * bấm nhầm cũng không hỏng gì — chỉ thêm một đề xuất để xoá. Nói rõ điều
 * đó ngay trên nút, vì "soạn lịch tự động" nghe như nó tự ghi vào lịch.
 */
import { useState } from 'react'
import * as Q from '../lib/queries'
import { baoDoi } from '../lib/duLieuDoi'

export function SoanLichTuDong({ duocChay }: { duocChay: boolean }) {
  const [dangChay, setDangChay] = useState(false)
  const [kq, setKq] = useState<Q.KetQuaSoanLich | null>(null)
  const [loi, setLoi] = useState('')

  async function chay() {
    setDangChay(true); setLoi(''); setKq(null)
    try {
      const r = await Q.soanLichNgay()
      setKq(r)
      // Màn Duyệt lịch phải thấy đề xuất mới ngay, đừng bắt người dùng F5.
      if (r.so_de_xuat) baoDoi('de_xuat_lich')
    } catch (e) {
      setLoi(e instanceof Error ? e.message : String(e))
    } finally {
      setDangChay(false)
    }
  }

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <h3 className="text-[14.5px] font-semibold">Soạn lịch cho bảy ngày tới</h3>
      <p className="mt-1 text-[12.5px] leading-relaxed text-zinc-600 dark:text-zinc-400">
        Model đọc skill <code className="rounded bg-zinc-100 px-1 dark:bg-zinc-800">lap_lich_tu_ke_hoach</code>,
        xem việc đang mở của từng dự án đang chạy, rồi soạn danh sách việc còn
        thiếu. Nó <b>không ghi vào bảng việc</b> — mọi thứ vào mục Duyệt lịch,
        bạn xem rồi mới bấm duyệt.
      </p>

      <button
        type="button"
        onClick={chay}
        disabled={dangChay || !duocChay}
        className="mt-3 rounded-xl bg-ask-600 px-4 py-2 text-[13px] font-medium text-white disabled:opacity-50"
      >
        {dangChay ? 'Đang soạn…' : 'Soạn thử ngay'}
      </button>
      {!duocChay && (
        <p className="mt-2 text-[12px] text-zinc-500">
          Chỉ quản trị chạy được lượt này bằng tay.
        </p>
      )}

      {loi && (
        <div role="alert" className="mt-3 rounded-xl bg-ember-50 px-4 py-3 text-[12.5px] text-ember-900 dark:bg-ember-950/40 dark:text-ember-200">
          {loi}
        </div>
      )}

      {kq && (
        <div role="status" className="mt-3 rounded-xl bg-ask-50 px-4 py-3 text-[12.5px] text-ask-900 dark:bg-ask-950 dark:text-ask-200">
          {kq.bo_qua ? (
            <p>{kq.ly_do ?? 'Không có gì để soạn.'}</p>
          ) : (
            <>
              <p>
                Soạn xong {kq.so_de_xuat ?? 0} đề xuất từ {kq.so_du_an ?? 0} dự án
                {kq.ben ? `, bằng ${kq.ben}` : ''}
                {kq.chuan_da_dung?.length ? ` · skill: ${kq.chuan_da_dung.join(', ')}` : ''}.
              </p>
              {kq.chi_tiet?.length ? (
                <ul className="mt-1.5 space-y-0.5">
                  {kq.chi_tiet.map((c, i) => (
                    <li key={i}>
                      · {c.du_an}: {c.loi ? <span className="text-ember-700 dark:text-ember-300">{c.loi}</span>
                        : c.so_viec ? `${c.so_viec} việc` : 'không có việc nào đáng thêm'}
                    </li>
                  ))}
                </ul>
              ) : null}
              {(kq.so_de_xuat ?? 0) > 0 && (
                <p className="mt-1.5 font-medium">Sang mục Duyệt lịch để xem và duyệt.</p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
