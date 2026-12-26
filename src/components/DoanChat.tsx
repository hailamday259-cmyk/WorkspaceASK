/**
 * Danh sách các đoạn chat đã lưu, mở ra xem được từng lượt và tệp đã gửi.
 *
 * Trước đây màn nhật ký chỉ đọc bảng nhat_ky, tức là vết thay đổi của từng
 * DÒNG dữ liệu. Một lượt xếp lịch 50 việc hiện ra 50 dòng "Sửa việc", đúng
 * thiết kế nhưng vô dụng với người đọc: không biết ai đã hỏi gì, model nào
 * trả lời, kèm tệp nào.
 */

import { useEffect, useState } from 'react'
import * as Q from '../lib/queries'
import { Icon } from './generated/seodoUi'

function gio(iso: string): string {
  return new Date(iso).toLocaleString('vi-VN',
    { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function coChu(n: number): string {
  return n >= 1000 ? `${Math.round(n / 1000)} nghìn ký tự` : `${n} ký tự`
}

export function DoanChat() {
  const [ds, setDs] = useState<Q.PhienDay[] | null>(null)
  const [loi, setLoi] = useState('')
  const [mo, setMo] = useState<string[]>([])

  useEffect(() => {
    let huy = false
    Q.layPhienKemTin(30)
      .then((x) => { if (!huy) setDs(x) })
      .catch((e) => { if (!huy) setLoi(e instanceof Error ? e.message : 'Không đọc được') })
    return () => { huy = true }
  }, [])

  if (loi) {
    return (
      <p className="rounded-xl bg-rose-50 px-3 py-2.5 text-[13px] text-rose-700
        dark:bg-rose-500/10 dark:text-rose-300">{loi}</p>
    )
  }
  if (!ds) return <p className="text-[13px] text-zinc-400">Đang tải…</p>
  if (!ds.length) {
    return (
      <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
        Chưa có đoạn chat nào được lưu. Vào <b>Trang chủ</b> chat một lượt rồi
        quay lại đây.
      </p>
    )
  }

  return (
    <ul className="space-y-2">
      {ds.map((p) => {
        const dangMo = mo.includes(p.id)
        const soTep = p.tin_nhan.reduce((n, t) => n + (t.noi_dung?.tep?.length ?? 0), 0)
        return (
          <li key={p.id}
            className="overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
            <button
              onClick={() => setMo(dangMo ? mo.filter((x) => x !== p.id) : [...mo, p.id])}
              className="flex w-full items-start gap-2.5 bg-zinc-50 px-3 py-2.5 text-left
                transition hover:bg-zinc-100 dark:bg-zinc-800/60 dark:hover:bg-zinc-800"
            >
              <Icon name="down"
                className={`mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400 transition ${dangMo ? '' : '-rotate-90'}`} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] text-zinc-800 dark:text-zinc-100">
                  {p.tieu_de || 'Đoạn chat không tên'}
                </span>
                <span className="mt-0.5 block text-[11.5px] text-zinc-400">
                  {p.tin_nhan.length} lượt
                  {soTep > 0 && ` · ${soTep} tệp`}
                  {' · '}{gio(p.sua_luc)}
                </span>
              </span>
            </button>

            {dangMo && (
              <div className="space-y-2.5 px-3 py-3">
                {p.tin_nhan.length === 0 && (
                  <p className="text-[12.5px] text-zinc-400">Phiên này chưa có lượt nào.</p>
                )}
                {p.tin_nhan.map((t) => (
                  <div key={t.id} className={t.vai === 'user' ? 'pl-0' : 'pl-5'}>
                    <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">
                      {t.vai === 'user' ? 'Người hỏi' : 'Agent'}
                      {t.model && <span className="ml-1.5 font-mono normal-case">{t.model}</span>}
                      <span className="ml-1.5 font-normal normal-case tracking-normal">
                        {gio(t.tao_luc)}
                      </span>
                    </p>
                    <p className="mt-0.5 whitespace-pre-wrap text-[13px] text-zinc-700 dark:text-zinc-200">
                      {t.noi_dung?.chu || <i className="text-zinc-400">(trống)</i>}
                    </p>

                    {!!t.noi_dung?.tep?.length && (
                      <ul className="mt-1.5 space-y-1">
                        {t.noi_dung.tep.map((f, i) => (
                          <li key={i}
                            className="flex items-center gap-1.5 text-[12px] text-zinc-500 dark:text-zinc-400">
                            <Icon name="doc" className="h-3 w-3 shrink-0" />
                            <span className="truncate">{f.ten}</span>
                            <span className="shrink-0 text-zinc-400">
                              · {coChu(f.dai)}
                              {f.nguon === 'drive' && ' · từ link Drive'}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {!!t.noi_dung?.skill?.length && (
                      <p className="mt-1 text-[12px] text-zinc-500 dark:text-zinc-400">
                        🎯 Skill: {t.noi_dung.skill.join(', ')}
                      </p>
                    )}

                    {!!t.noi_dung?.buoc?.length && (
                      <ul className="mt-1.5 space-y-0.5">
                        {t.noi_dung.buoc.map((b, i) => (
                          <li key={i} className="text-[12px] text-zinc-500 dark:text-zinc-400">
                            <span className={b.trangThai === 'hong' ? 'text-rose-500' : 'text-emerald-500'}>
                              {b.trangThai === 'hong' ? '✕' : b.trangThai === 'bo' ? '–' : '✓'}
                            </span>{' '}
                            {b.ten}{b.ghiChu && ` — ${b.ghiChu}`}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
