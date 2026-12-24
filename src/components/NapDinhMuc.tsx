/**
 * Khối "định mức giờ có sẵn trong mã nguồn nhưng chưa nạp vào CSDL".
 *
 * Vì sao cần: khi tạo việc từ chat mà câu không nói rõ số giờ, app tra
 * bảng dinh_muc_viec theo tên việc. Bảng trống thì MỌI việc đều bị tạm
 * tính 2 giờ — Gantt sai, quỹ giờ cả tháng sai, mà màn hình không hề báo
 * gì. Đây là lỗi im lặng tệ nhất trong app, nên phải hiện ra chỗ dễ thấy.
 *
 * Nút này KHÔNG phải thứ chặn quyền. Chặn thật là Row Level Security của
 * bảng dinh_muc_viec: chỉ quản trị ghi được.
 */
import { useState } from 'react'
import { DINH_MUC_CO_SAN, SO_DINH_MUC_CO_SAN } from '../lib/dinhMucCoSan'
import * as Q from '../lib/queries'

export function NapDinhMuc({ daCo, duocNap }: { daCo: string[]; duocNap: boolean }) {
  const [dangNap, setDangNap] = useState(false)
  const [loi, setLoi] = useState<string | null>(null)
  const [xong, setXong] = useState(0)

  const co = new Set(daCo)
  const thieu = DINH_MUC_CO_SAN.filter((d) => !co.has(d.ma))
  if (!thieu.length) return null

  async function nap() {
    setDangNap(true); setLoi(null); setXong(0)
    try {
      // Nạp lần lượt, KHÔNG gộp một lượt: hỏng ở dòng thứ 20 thì 19 dòng
      // đầu vẫn nằm lại, bấm lại chỉ nạp phần còn thiếu.
      let n = 0
      for (const d of thieu) {
        await Q.luuDinhMuc(d)
        n += 1; setXong(n)
      }
    } catch (e) {
      setLoi(e instanceof Error ? e.message : String(e))
    } finally {
      setDangNap(false)
    }
  }

  const nhom = [...new Set(thieu.map((d) => d.nhom))]

  return (
    <div className="mb-4 rounded-2xl border border-gold-200 bg-gold-50/70 p-4 text-[13px] dark:border-gold-500/30 dark:bg-gold-500/10">
      <p className="font-medium text-zinc-800 dark:text-zinc-100">
        Bảng định mức giờ đang thiếu {thieu.length} trên {SO_DINH_MUC_CO_SAN} dòng.
      </p>
      <p className="mt-1 text-zinc-600 dark:text-zinc-300">
        Chưa có bảng này thì mọi việc tạo từ chat đều bị <b>tạm tính 2 giờ</b>,
        nên Gantt và quỹ giờ cả tháng đều lệch. {duocNap
          ? 'Bấm nút để nạp hết, không cần mở SQL Editor.'
          : 'Chỉ quản trị nạp được — nhờ họ bấm giúp.'}
      </p>
      <p className="mt-1 text-[12px] text-zinc-500 dark:text-zinc-400">
        {nhom.length} nhóm: {nhom.join(' · ')}. Số giờ là mốc của công ty,
        sửa được ở <code>supabase/seed/dinh_muc_viec.sql</code>.
      </p>

      {duocNap && (
        <button
          type="button"
          onClick={nap}
          disabled={dangNap}
          className="mt-3 rounded-lg bg-gold-600 px-3 py-1.5 font-medium text-white disabled:opacity-60"
        >
          {dangNap ? `Đang nạp ${xong}/${thieu.length}…` : `Nạp ${thieu.length} định mức`}
        </button>
      )}

      {xong > 0 && !dangNap && !loi && (
        <p className="mt-2 text-emerald-700 dark:text-emerald-400">
          Đã nạp {xong} định mức. Tải lại trang để thấy bảng đầy đủ.
        </p>
      )}
      {loi && <p className="mt-2 text-red-600 dark:text-red-400">{loi}</p>}
    </div>
  )
}
