/**
 * Hộp xác nhận xoá, dùng chung cho xoá dự án và xoá khách hàng.
 *
 * Hai lệnh đó khác hẳn nhau về sức tàn phá, nên hộp này nhận hai mức:
 *
 * - goTen = true: phải GÕ ĐÚNG TÊN mới bấm xoá được. Dùng cho xoá dự án,
 *   vì nó kéo theo toàn bộ việc, KPI và đoạn chat của dự án — bấm nhầm là
 *   mất một quý làm việc, không lấy lại được.
 * - goTen = false: chỉ cần bấm xác nhận. Dùng cho xoá khách, vì dự án của
 *   khách KHÔNG mất, chỉ rơi mất liên kết.
 *
 * Danh sách hậu quả do bên gọi truyền vào và luôn hiện trước nút xoá:
 * không ai nên xoá mà chưa biết mình mất gì.
 */

import { useEffect, useState } from 'react'
import { Icon } from './generated/seodoUi'

export interface DongHauQua {
  nhan: string
  /** Số lượng. 0 thì vẫn hiện, để người ta thấy rõ là KHÔNG mất gì. */
  so: number
  /** true khi dòng này là thứ bị XOÁ, false khi chỉ bị đổi. */
  mat: boolean
}

export function HopXoa({
  ten, loai, hauQua, goTen, dangXoa, loi, onXoa, onDong,
}: {
  ten: string
  loai: string
  hauQua: DongHauQua[]
  goTen?: boolean
  dangXoa?: boolean
  loi?: string
  onXoa: () => void
  onDong: () => void
}) {
  const [go, setGo] = useState('')
  useEffect(() => { setGo('') }, [ten])
  const xoaDuoc = !dangXoa && (!goTen || go.trim() === ten.trim())

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 p-4"
      role="dialog" aria-modal="true" aria-label={`Xoá ${loai}`}>
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl dark:bg-zinc-900">
        <div className="flex items-start gap-2.5">
          <Icon name="alert" className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-zinc-900 dark:text-zinc-50">
              Xoá {loai} “{ten}”?
            </h3>
            <p className="mt-0.5 text-[12.5px] text-zinc-500 dark:text-zinc-400">
              Xoá rồi không lấy lại được.
            </p>
          </div>
        </div>

        <ul className="mt-3.5 space-y-1 rounded-xl bg-zinc-50 px-3 py-2.5 dark:bg-zinc-800/60">
          {hauQua.map((h) => (
            <li key={h.nhan}
              className={`flex items-baseline gap-2 text-[12.5px] ${
                h.mat && h.so > 0
                  ? 'text-rose-700 dark:text-rose-300'
                  : 'text-zinc-600 dark:text-zinc-300'}`}>
              <span className="w-10 shrink-0 text-right font-semibold tabular-nums">{h.so}</span>
              <span>{h.nhan}</span>
            </li>
          ))}
        </ul>

        {goTen && (
          <label className="mt-3.5 block text-[12.5px] text-zinc-600 dark:text-zinc-300">
            Gõ đúng tên <b>{ten}</b> để xác nhận
            <input value={go} onChange={(e) => setGo(e.target.value)} autoFocus
              aria-label="Gõ tên để xác nhận"
              className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5
                text-[13px] outline-none focus:border-rose-400 dark:border-zinc-700
                dark:bg-zinc-900" />
          </label>
        )}

        {loi && (
          <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-[12.5px] text-rose-700
            dark:bg-rose-500/10 dark:text-rose-300">{loi}</p>
        )}

        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onDong} disabled={dangXoa}
            className="rounded-lg border border-zinc-200 px-3 py-1.5 text-[13px] font-medium
              text-zinc-600 transition hover:border-zinc-300 disabled:opacity-50
              dark:border-zinc-700 dark:text-zinc-300">
            Thôi
          </button>
          <button type="button" onClick={onXoa} disabled={!xoaDuoc}
            className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-[13px] font-medium text-white
              transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-40">
            {dangXoa ? 'Đang xoá…' : `Xoá ${loai}`}
          </button>
        </div>
      </div>
    </div>
  )
}
