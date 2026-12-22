/**
 * Chạy nhiều việc một lượt: thanh gom hiện ra khi đã tích ít nhất một việc.
 *
 * Ba quyết định đáng ghi lại:
 *
 * 1. CHẠY LẦN LƯỢT, không bắn cùng lúc. Mỗi việc có thể mất vài phút và tốn
 *    token thật; mười việc bắn một lúc là mười lần gọi model song song, dễ đụng
 *    hạn mức nhà cung cấp rồi hỏng cả mẻ. Chạy lần lượt thì chậm hơn nhưng đọc
 *    được tiến độ và dừng được giữa chừng.
 *
 * 2. MỘT VIỆC HỎNG VẪN CHẠY TIẾP. Hỏng ở việc thứ ba không có nghĩa việc thứ tư
 *    cũng hỏng. Cuối mẻ báo đúng bao nhiêu xong, bao nhiêu hỏng, không gộp
 *    thành một chữ "xong".
 *
 * 3. DỪNG ĐƯỢC. Nút Dừng chặn các việc CHƯA chạy, không huỷ được việc đang
 *    chạy — model đã nhận yêu cầu rồi, tiền đã tiêu rồi. Nói đúng như vậy trên
 *    màn hình chứ không hứa huỷ được.
 */
import { useRef, useState } from 'react'
import * as Q from '../lib/queries'
import type { KetQuaChayViec } from '../lib/queries'
import type { TaskHinh } from '../lib/ganDuLieu'
import { tenMien } from '../lib/agent/yDinh'
import { TienTrinhChay } from './TienTrinhChay'
import { Icon } from './generated/seodoUi'

type TrangThaiMot = 'cho' | 'dang' | 'xong' | 'hong' | 'bo'

interface DongMe {
  t: TaskHinh
  trang_thai: TrangThaiMot
  kq?: KetQuaChayViec
  loi?: string
}

const NHAN_TT: Record<TrangThaiMot, string> = {
  cho: 'Đang xếp hàng',
  dang: 'Đang chạy',
  xong: 'Xong',
  hong: 'Hỏng',
  bo: 'Đã bỏ vì bấm Dừng',
}

export function ChayNhieuViec({
  dsChon,
  boChon,
}: {
  dsChon: TaskHinh[]
  boChon: () => void
}) {
  const [mien, setMien] = useState('')
  const [me, setMe] = useState<DongMe[] | null>(null)
  const [dangChay, setDangChay] = useState(false)
  const [loiMien, setLoiMien] = useState<string | null>(null)
  // useRef chứ không useState: vòng lặp đọc cờ này giữa chừng, mà state trong
  // closure thì đứng yên ở giá trị cũ — bấm Dừng sẽ không ăn thua.
  const dung = useRef(false)

  async function chayMe() {
    const m = tenMien(mien)
    if (!m) { setLoiMien('Tên miền không đọc được. Ví dụ: vi-du.com'); return }
    setLoiMien(null)
    dung.current = false
    setDangChay(true)

    const dong: DongMe[] = dsChon.map((t) => ({ t, trang_thai: 'cho' }))
    setMe([...dong])

    for (let i = 0; i < dong.length; i++) {
      if (dung.current) {
        for (let j = i; j < dong.length; j++) dong[j].trang_thai = 'bo'
        setMe([...dong])
        break
      }
      dong[i].trang_thai = 'dang'
      setMe([...dong])
      try {
        dong[i].kq = await Q.giaoChoAI(dong[i].t.id!, m)
        dong[i].trang_thai = 'xong'
      } catch (e) {
        dong[i].loi = e instanceof Error ? e.message : String(e)
        dong[i].trang_thai = 'hong'
      }
      setMe([...dong])
    }
    setDangChay(false)
  }

  const xong = me?.filter((d) => d.trang_thai === 'xong').length ?? 0
  const hong = me?.filter((d) => d.trang_thai === 'hong').length ?? 0
  const bo = me?.filter((d) => d.trang_thai === 'bo').length ?? 0

  return (
    <div className="mb-3 rounded-xl border border-ask-200 bg-ask-50/60 p-3 dark:border-ask-800 dark:bg-ask-950/20">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[13px] font-medium text-ask-900 dark:text-ask-100">
          Đã chọn {dsChon.length} việc
        </span>

        {!me && (
          <>
            <input
              value={mien}
              onChange={(e) => setMien(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !dangChay) void chayMe() }}
              placeholder="Làm trên tên miền nào? vi-du.com"
              className="min-w-0 flex-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[12.5px] outline-none focus:border-ask-400 dark:border-zinc-700 dark:bg-zinc-900"
            />
            <button
              onClick={() => void chayMe()}
              disabled={!mien.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-ask-600 px-3 py-1.5 text-[12.5px] font-medium text-white transition hover:bg-ask-700 disabled:opacity-40"
            >
              <Icon name="spark" className="h-3.5 w-3.5" />
              Cho AI làm {dsChon.length} việc
            </button>
          </>
        )}

        {dangChay && (
          <button
            onClick={() => { dung.current = true }}
            className="rounded-lg border border-ember-300 px-3 py-1.5 text-[12.5px] font-medium text-ember-700 transition hover:bg-ember-50 dark:border-ember-800 dark:text-ember-300 dark:hover:bg-ember-950/30"
          >
            Dừng
          </button>
        )}

        {!dangChay && (
          <button
            onClick={() => { setMe(null); setMien(''); boChon() }}
            className="ml-auto rounded-lg px-2 py-1.5 text-[12.5px] text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-100"
          >
            {me ? 'Đóng' : 'Bỏ chọn'}
          </button>
        )}
      </div>

      {loiMien && (
        <p className="mt-2 text-[12.5px] text-ember-700 dark:text-ember-300">{loiMien}</p>
      )}

      {!me && !dangChay && (
        <p className="mt-2 text-[12px] text-zinc-600 dark:text-zinc-400">
          Các việc chạy lần lượt, không chạy song song — mỗi việc có thể mất vài
          phút và tốn token thật. Bấm Dừng thì những việc chưa chạy sẽ bị bỏ;
          việc đang chạy không huỷ được vì model đã nhận yêu cầu.
        </p>
      )}

      {me && (
        <>
          {!dangChay && (
            <p className="mt-2 text-[12.5px] font-medium text-zinc-800 dark:text-zinc-100">
              Xong {xong}/{me.length} việc
              {hong > 0 && <span className="text-ember-700 dark:text-ember-300"> · {hong} hỏng</span>}
              {bo > 0 && <span className="text-zinc-500"> · {bo} bỏ dở</span>}
            </p>
          )}

          <ol className="mt-2 space-y-2">
            {me.map((d, i) => (
              <li
                key={d.t.id ?? i}
                className="rounded-lg border border-zinc-200 bg-white p-2.5 dark:border-zinc-700 dark:bg-zinc-900"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="w-4 shrink-0 tabular-nums text-[11px] text-zinc-400">{i + 1}</span>
                  <span className="font-mono text-[11px] text-zinc-400">{d.t.code}</span>
                  <span className="min-w-0 flex-1 truncate text-[12.5px] text-zinc-800 dark:text-zinc-100">
                    {d.t.name}
                  </span>
                  <span
                    className={`shrink-0 text-[11.5px] font-medium ${
                      d.trang_thai === 'hong'
                        ? 'text-ember-700 dark:text-ember-300'
                        : d.trang_thai === 'xong'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {NHAN_TT[d.trang_thai]}
                  </span>
                </div>

                {d.loi && (
                  <p className="mt-1.5 rounded-md bg-ember-50 px-2 py-1 text-[11.5px] text-ember-800 dark:bg-ember-950/30 dark:text-ember-200">
                    {d.loi}
                  </p>
                )}

                {d.kq && (
                  <div className="mt-2 border-t border-zinc-100 pt-2 dark:border-zinc-800">
                    <TienTrinhChay kq={d.kq} />
                  </div>
                )}
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  )
}
