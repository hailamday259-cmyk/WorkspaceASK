/**
 * Khối tiến trình SỐNG cho một lượt chat.
 *
 * Vì sao cần: trước đây cả lượt chat chỉ hiện đúng một dòng "Đang đọc câu và
 * chạy thử lịch…". Một lượt thật đi qua bảy tám bước khác nhau — đọc link
 * Drive, nạp skill, gọi model, khớp dự án, tra định mức giờ, chạy bộ xếp
 * lịch — và khi nó đứng lâu thì không ai biết nó đứng ở đâu. Lúc hỏng cũng
 * vậy: câu lỗi nói cái gì hỏng, nhưng không nói nó hỏng sau khi đã làm được
 * những gì.
 *
 * Khối này ở lại SAU KHI xong, không biến mất. Người duyệt lịch cần thấy
 * model nào đã trả lời và app đã làm gì với câu trả lời đó, chứ không chỉ
 * thấy kết quả cuối.
 */

import { useEffect, useState } from 'react'

export type TrangThaiBuoc = 'dang' | 'xong' | 'hong' | 'bo'

export interface BuocChat {
  ten: string
  trangThai: TrangThaiBuoc
  ghiChu?: string
  /** Mốc bắt đầu, để đếm giây cho bước đang chạy. */
  batDau?: number
  /** Số giây bước đã xong tiêu tốn. */
  giay?: number
}

const DAU: Record<TrangThaiBuoc, string> = {
  dang: '◐', xong: '✓', hong: '✕', bo: '–',
}
const MAU: Record<TrangThaiBuoc, string> = {
  dang: 'text-ask-600 dark:text-ask-400',
  xong: 'text-emerald-600 dark:text-emerald-400',
  hong: 'text-rose-600 dark:text-rose-400',
  bo: 'text-zinc-400 dark:text-zinc-600',
}

/** Đếm giây cho bước đang chạy, để màn hình không trông như bị treo. */
function Giay({ tu }: { tu: number }) {
  const [, lam] = useState(0)
  useEffect(() => {
    const h = setInterval(() => lam((x) => x + 1), 1000)
    return () => clearInterval(h)
  }, [])
  const s = Math.floor((Date.now() - tu) / 1000)
  if (s < 2) return null
  return <span className="tabular-nums text-zinc-400">{s}s</span>
}

export function TienTrinhChat({ buoc, xong }: { buoc: BuocChat[]; xong?: boolean }) {
  if (!buoc.length) return null
  return (
    <div className="space-y-1 rounded-lg border border-zinc-200 bg-zinc-50/60 px-3 py-2
      text-[12.5px] leading-relaxed dark:border-zinc-800 dark:bg-zinc-900/40">
      {!xong && (
        <p className="mb-1 flex items-center gap-2 text-[11.5px] font-medium uppercase
          tracking-wide text-zinc-400">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ask-500" />
          Đang làm
        </p>
      )}
      {buoc.map((b, i) => (
        <div key={i} className="flex items-baseline gap-2">
          <span className={`${MAU[b.trangThai]} w-3 shrink-0`}>{DAU[b.trangThai]}</span>
          <span className={b.trangThai === 'bo'
            ? 'text-zinc-400 dark:text-zinc-600'
            : 'text-zinc-700 dark:text-zinc-300'}>
            {b.ten}
            {b.ghiChu && (
              <span className="text-zinc-500 dark:text-zinc-400"> — {b.ghiChu}</span>
            )}
          </span>
          {b.trangThai === 'dang' && b.batDau && <Giay tu={b.batDau} />}
          {b.trangThai !== 'dang' && b.giay !== undefined && b.giay >= 2 && (
            <span className="tabular-nums text-zinc-400">{b.giay}s</span>
          )}
        </div>
      ))}
    </div>
  )
}
