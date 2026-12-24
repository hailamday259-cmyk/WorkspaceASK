/**
 * Khối "skill có sẵn trong mã nguồn nhưng chưa nạp vào CSDL".
 *
 * Vì sao cần: màn Kho skill đọc thẳng bảng chuan_skill. Ai chưa chạy tệp
 * supabase/seed/chuan_skill.sql thì bảng trống, màn trống, và người dùng
 * tưởng skill bị xoá mất. Nay danh sách nằm sẵn trong mã nguồn nên hiện
 * được ngay, và quản trị bấm một nút là nạp hết.
 *
 * Nút này KHÔNG phải thứ chặn quyền. Nó chỉ ẩn đi cho đỡ rối; chặn thật
 * là Row Level Security của bảng chuan_skill — tài khoản không đủ quyền
 * bấm vào sẽ nhận lỗi từ CSDL chứ không ghi được gì.
 */
import { useState } from 'react'
import { SKILL_CO_SAN, SO_SKILL_CO_SAN } from '../lib/skillCoSan'
import * as Q from '../lib/queries'

export function NapSkillCoSan({ daCo, duocNap }: { daCo: string[]; duocNap: boolean }) {
  const [dangNap, setDangNap] = useState(false)
  const [loi, setLoi] = useState<string | null>(null)
  const [xong, setXong] = useState(0)

  const co = new Set(daCo)
  const thieu = SKILL_CO_SAN.filter((s) => !co.has(s.ma))
  if (!thieu.length) return null

  async function nap() {
    setDangNap(true); setLoi(null); setXong(0)
    try {
      // Nạp lần lượt, KHÔNG gộp một lượt: hỏng ở skill thứ 5 thì 4 cái
      // đầu vẫn nằm lại trong kho, bấm lại chỉ nạp phần còn thiếu.
      let n = 0
      for (const s of thieu) {
        await Q.luuChuan({ ma: s.ma, ten: s.ten, noi_dung: s.noi_dung, agent_ma: s.agent_ma || null })
        n += 1; setXong(n)
      }
    } catch (e) {
      setLoi(e instanceof Error ? e.message : String(e))
    } finally {
      setDangNap(false)
    }
  }

  return (
    <div className="mb-4 rounded-2xl border border-gold-200 bg-gold-50/70 p-4 text-[13px] dark:border-gold-500/30 dark:bg-gold-500/10">
      <p className="font-medium text-zinc-800 dark:text-zinc-100">
        Mã nguồn có sẵn {SO_SKILL_CO_SAN} skill — kho đang thiếu {thieu.length}.
      </p>
      <p className="mt-1 text-zinc-600 dark:text-zinc-300">
        Không có gì bị xoá. Các skill dưới đây nằm trong{' '}
        <code>supabase/seed/chuan_skill.sql</code> nhưng chưa vào cơ sở dữ liệu,
        nên AI chưa dùng được. {duocNap
          ? 'Bấm nút để nạp hết, không cần mở SQL Editor.'
          : 'Chỉ quản trị và quản lý nạp được — nhờ họ bấm giúp.'}
      </p>

      <ul className="mt-2 grid gap-1 sm:grid-cols-2">
        {thieu.map((s) => (
          <li key={s.ma} className="text-zinc-700 dark:text-zinc-300">
            <code className="text-[12px]">{s.ma}</code> — {s.ten}
          </li>
        ))}
      </ul>

      {duocNap && (
        <button
          type="button"
          onClick={() => void nap()}
          disabled={dangNap}
          className="mt-3 rounded-lg bg-ask-600 px-3 py-1.5 text-[13px] font-medium text-white hover:bg-ask-700 disabled:opacity-60"
        >
          {dangNap ? `Đang nạp ${xong}/${thieu.length}…` : `Nạp ${thieu.length} skill vào kho`}
        </button>
      )}

      {loi && (
        <p className="mt-2 rounded-lg bg-rose-50 p-2 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
          Nạp được {xong}/{thieu.length} thì dừng: {loi}
        </p>
      )}
    </div>
  )
}
