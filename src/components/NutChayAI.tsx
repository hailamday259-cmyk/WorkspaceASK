/**
 * Nút "Cho AI làm" gắn vào từng dòng việc ở Bảng việc.
 *
 * Nó chỉ hiện khi đủ mọi điều kiện, và im lặng khi thiếu — vì một nút bấm vào là
 * hỏng thì tệ hơn không có nút:
 *
 *   - không ở chế độ demo (demo không có máy chủ để gọi)
 *   - việc có id thật và có mã bước chuẩn
 *   - bước đó là bước "AI làm" theo chuẩn nghề
 *   - người đang xem có quyền: quản trị, quản lý, hoặc chính người được giao
 *
 * Điều kiện cuối chỉ để ẩn nút. Chặn thật nằm ở hàm lam-viec và ở RLS của
 * Postgres — ẩn nút không phải là bảo vệ.
 *
 * Nút hỏi tên miền trước khi chạy. Bảng `viec` không có cột tên miền, mà bước
 * audit thì bắt buộc phải biết làm trên trang nào, nên phải hỏi chứ không đoán.
 */
import { useState } from 'react'
import { useAuth } from '../lib/auth'
import { chayDuoc } from '../lib/chayDuoc'
import * as Q from '../lib/queries'
import type { KetQuaChayViec } from '../lib/queries'
import type { ChuanSkill } from '../lib/database.types'
import type { TaskHinh } from '../lib/ganDuLieu'
import { tenMien } from '../lib/agent/yDinh'
import { Icon } from './generated/seodoUi'
import { TienTrinhChay } from './TienTrinhChay'

export function NutChayAI({ t, chuan }: { t: TaskHinh; chuan: ChuanSkill[] }) {
  const { toi, demo } = useAuth()
  const [moHop, setMoHop] = useState(false)
  const [mien, setMien] = useState('')
  const [dangChay, setDangChay] = useState(false)
  const [kq, setKq] = useState<KetQuaChayViec | null>(null)
  const [loi, setLoi] = useState<string | null>(null)

  // Điều kiện nằm ở lib/chayDuoc.ts, dùng chung với ô chọn chạy hàng loạt. Hai
  // chỗ mà hai điều kiện thì tích được việc rồi bấm chạy mới biết không chạy được.
  const kl = chayDuoc(t, { demo, toi, chuan })
  if (!kl.chay) return null
  const buoc = kl.buoc!

  async function chay() {
    const m = tenMien(mien)
    if (!m) { setLoi('Tên miền không đọc được. Ví dụ: vi-du.com'); return }
    setDangChay(true); setLoi(null)
    try {
      setKq(await Q.giaoChoAI(t.id!, m))
      setMoHop(false)
    } catch (e) {
      setLoi(e instanceof Error ? e.message : String(e))
    } finally {
      setDangChay(false)
    }
  }

  return (
    <div className="mt-1.5">
      {!moHop && !kq && (
        <button
          onClick={() => setMoHop(true)}
          className="inline-flex items-center gap-1 rounded-md border border-ask-200 px-1.5 py-0.5 text-[11px] font-medium text-ask-700 transition hover:bg-ask-50 dark:border-ask-800 dark:text-ask-300 dark:hover:bg-ask-950/40"
        >
          <Icon name="spark" className="h-3 w-3" /> Cho AI làm
        </button>
      )}

      {moHop && !kq && (
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            value={mien}
            onChange={(e) => setMien(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !dangChay) void chay() }}
            placeholder="Làm trên tên miền nào? vi-du.com"
            disabled={dangChay}
            className="min-w-0 flex-1 rounded-md border border-zinc-200 px-2 py-1 text-[11.5px] outline-none focus:border-ask-400 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900"
          />
          <button
            onClick={() => void chay()}
            disabled={dangChay || !mien.trim()}
            className="rounded-md bg-ask-600 px-2 py-1 text-[11.5px] font-medium text-white transition hover:bg-ask-700 disabled:opacity-40"
          >
            {dangChay ? 'Đang chạy…' : 'Chạy'}
          </button>
          {!dangChay && (
            <button
              onClick={() => { setMoHop(false); setLoi(null) }}
              className="rounded-md px-1.5 py-1 text-[11.5px] text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
            >
              Thôi
            </button>
          )}
        </div>
      )}

      {dangChay && (
        <p className="mt-1 text-[11.5px] text-zinc-500 dark:text-zinc-400">
          Model đang làm bước «{buoc.ten}». Việc này có thể mất vài phút.
        </p>
      )}

      {loi && (
        <p className="mt-1 rounded-md bg-ember-50 px-2 py-1 text-[11.5px] text-ember-800 dark:bg-ember-950/30 dark:text-ember-200">
          {loi}
        </p>
      )}

      {kq && (
        <div className="mt-1.5 rounded-lg border border-zinc-200 p-2.5 dark:border-zinc-700">
          <TienTrinhChay kq={kq} />
          <button
            onClick={() => { setKq(null); setMien('') }}
            className="mt-2 text-[11.5px] text-ask-700 hover:underline dark:text-ask-300"
          >
            Cho AI làm lại
          </button>
        </div>
      )}
    </div>
  )
}

/**
 * Ô tích để gom việc chạy một lượt.
 *
 * Dùng CHUNG điều kiện chayDuoc() với nút trên từng dòng, nên không bao giờ có
 * chuyện tích được một việc rồi bấm chạy mới biết nó không chạy được.
 */
export function ONhoChon({
  t,
  chuan,
  dangChon,
  bat,
}: {
  t: TaskHinh
  chuan: ChuanSkill[]
  dangChon: boolean
  bat: (id: string) => void
}) {
  const { toi, demo } = useAuth()
  const kl = chayDuoc(t, { demo, toi, chuan })
  if (!kl.chay) return null

  return (
    <label className="inline-flex cursor-pointer items-center" title={`Chọn để chạy một lượt: ${t.name}`}>
      <input
        type="checkbox"
        checked={dangChon}
        onChange={() => bat(t.id!)}
        aria-label={`Chọn việc ${t.name} để cho AI chạy`}
        className="h-3.5 w-3.5 cursor-pointer accent-ask-600"
      />
    </label>
  )
}
