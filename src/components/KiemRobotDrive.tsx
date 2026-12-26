/**
 * Nút tự kiểm tài khoản robot đọc Drive.
 *
 * Vì sao cần một nút riêng: không có nó thì cách duy nhất để thử cấu hình là
 * dán một link thật rồi đoán — lỗi nằm ở khoá sai, ở chưa bật API, hay ở chỗ
 * chưa chia sẻ thư mục cho robot? Ba nguyên nhân ấy trông giống hệt nhau từ
 * phía người dùng. Nút này tách được hai cái đầu ra khỏi cái thứ ba, và in
 * sẵn email robot để dán vào hộp Chia sẻ.
 */

import { useState } from 'react'
import { db } from '../lib/supabase'
import { thanLoiHam, viCoHam } from '../lib/agent/viCo'
import { maDuAn } from '../lib/noiAI'

interface KetQua { on?: boolean; email_robot?: string; cau?: string; loi?: string }

export function KiemRobotDrive() {
  const [dangChay, setDangChay] = useState(false)
  const [kq, setKq] = useState<KetQua | null>(null)

  async function chay() {
    setDangChay(true)
    setKq(null)
    try {
      const { data, error } = await db().functions.invoke('doc-drive', {
        body: { kiem_robot: true },
      })
      if (error) throw error
      setKq(data as KetQua)
    } catch (e) {
      const san = await thanLoiHam(e)
      setKq({
        on: false,
        loi: san || viCoHam(e, 'doc-drive',
          maDuAn(import.meta.env.VITE_SUPABASE_URL as string | undefined)),
      })
    } finally {
      setDangChay(false)
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-[14px] font-semibold text-zinc-900 dark:text-zinc-50">
          Robot đọc Drive
        </h3>
        <p className="mt-1 text-[12.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
          Chưa dựng robot thì app chỉ đọc được tài liệu đã mở “Bất kỳ ai có link”.
          Cách dựng: <code>supabase/DOC-DRIVE-NOI-BO.md</code>.
        </p>
      </div>

      <button
        type="button"
        onClick={chay}
        disabled={dangChay}
        className="rounded-lg bg-zinc-900 px-3 py-2 text-[13px] font-medium text-white
          disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
      >
        {dangChay ? 'Đang kiểm…' : 'Kiểm tra robot'}
      </button>

      {kq?.on && (
        <div className="space-y-2 rounded-lg bg-emerald-50 px-3 py-2.5 text-[12.5px]
          leading-relaxed text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-300">
          <p><b>Robot sẵn sàng.</b> Vé lấy được, Drive API đã bật.</p>
          {kq.email_robot && (
            <p>
              Chia sẻ thư mục Drive cho địa chỉ này, quyền <b>Người xem</b>:
              <br />
              <code className="break-all">{kq.email_robot}</code>
            </p>
          )}
        </div>
      )}

      {kq && !kq.on && (
        <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-[12.5px] leading-relaxed
          text-amber-900 dark:bg-amber-500/10 dark:text-amber-300">
          {kq.loi ?? 'Không rõ vì sao.'}
        </p>
      )}
    </div>
  )
}
