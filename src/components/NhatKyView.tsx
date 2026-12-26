/**
 * Nhật ký hoạt động của MỘT tài khoản.
 *
 * Tab Chat trước đây là màn danh sách phiên của bản mẫu, rồi thành chat thật.
 * Nay chat thật nằm ở Trang chủ (gõ và đính kèm cùng một chỗ), nên chỗ này
 * chuyển hẳn thành nhật ký: ai đã làm gì, lúc nào, do người hay do AI.
 *
 * Số liệu lấy từ bảng nhat_ky, do trigger trong CSDL ghi — không phải do màn
 * hình tự ghi. Nghĩa là nó ghi cả những thay đổi làm từ nơi khác, và không
 * bỏ sót khi ai đó sửa thẳng trong CSDL.
 */

import { useAuth } from '../lib/auth'
import { useState } from 'react'
import { useNhatKy } from '../hooks/useDuLieu'
import { DoanChat } from './DoanChat'
import { cauNhatKy, gomTheoNgay, nhanNgayNhatKy } from '../lib/nhatKy'
import { Icon } from './generated/seodoUi'

export function NhatKyView() {
  const { toi } = useAuth()
  const { duLieu, dangTai, loi } = useNhatKy(200, toi?.id)
  const homNay = new Date().toISOString().slice(0, 10)
  // Mặc định mở tab đoạn chat: đó là thứ người ta vào đây để tìm. Vết thay
  // đổi từng dòng dữ liệu vẫn giữ, nhưng nó là việc của người đi soát.
  const [tab, setTab] = useState<'chat' | 'du_lieu'>('chat')

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-[17px] font-semibold text-zinc-900 dark:text-zinc-50">
          Nhật ký hoạt động
        </h2>
        <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
          Những gì tài khoản {toi?.ho_ten ?? 'này'} đã làm, mới nhất trước.
          Muốn chat với AI thì vào <b>Trang chủ</b> — ô chat và nút đính kèm tệp ở đó.
        </p>
      </div>

      <div className="flex gap-1.5">
        {([['chat', 'Đoạn chat'], ['du_lieu', 'Thay đổi dữ liệu']] as const).map(([k, n]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`rounded-full px-3 py-1.5 text-[12.5px] font-medium transition ${
              tab === k
                ? 'bg-ask-600 text-white'
                : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
            }`}
          >
            {n}
          </button>
        ))}
      </div>

      {tab === 'chat' && <DoanChat />}

      {tab === 'du_lieu' && loi && (
        <p className="rounded-xl bg-rose-50 px-3 py-2.5 text-[13px] text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
          {loi}
        </p>
      )}
      {tab === 'du_lieu' && dangTai && <p className="text-[13px] text-zinc-400">Đang tải…</p>}

      {tab === 'du_lieu' && !dangTai && !loi && (!duLieu || duLieu.length === 0) && (
        <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
          Chưa có hoạt động nào được ghi cho tài khoản này.
        </p>
      )}

      {tab === 'du_lieu' && duLieu && duLieu.length > 0 && gomTheoNgay(duLieu).map(({ ngay, dong }) => (
        <section key={ngay}>
          <p className="mb-1.5 text-[12px] font-medium uppercase tracking-wide text-zinc-400">
            {nhanNgayNhatKy(ngay, homNay)}
          </p>
          <ul className="space-y-1.5">
            {dong.map((d) => (
              <li key={d.id}
                className="flex items-center gap-2.5 rounded-xl bg-zinc-50 px-3 py-2 text-[13px] dark:bg-zinc-800/60">
                <Icon
                  name={d.boi_agent ? 'spark' : 'check'}
                  className={`h-3.5 w-3.5 shrink-0 ${d.boi_agent ? 'text-ask-500' : 'text-zinc-400'}`}
                />
                <span className="text-zinc-700 dark:text-zinc-200">
                  {cauNhatKy(d.bang, d.hanh_dong, d.boi_agent)}
                </span>
                <span className="ml-auto shrink-0 text-[12px] text-zinc-400">
                  {new Date(d.tao_luc).toLocaleTimeString('vi-VN',
                    { hour: '2-digit', minute: '2-digit' })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
