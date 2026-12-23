/**
 * Bảng hạn mức AI — số THẬT, đọc từ header của lần gọi model gần nhất.
 *
 * Bản mẫu trước đây có đồng hồ "5 giờ 41% · tuần 26%". Con số đó bịa: OpenAI
 * không có khái niệm cửa sổ 5 giờ hay phần trăm tuần. Thứ OpenAI thật sự đưa
 * ra là hạn mức theo phút, gửi kèm header mỗi lần gọi.
 *
 * Ba điều màn này phải giữ, không thì lại thành đồng hồ bịa:
 *
 *   1. SỐ CŨ PHẢI NÓI LÀ CŨ. Hạn mức hồi theo cửa sổ ngắn. Số đọc mười phút
 *      trước không nói được gì về bây giờ.
 *   2. KHÔNG CÓ SỐ THÌ NÓI CHƯA BIẾT, không vẽ 0%. OpenAI có khi không gửi
 *      header nào, và 0% nhìn y như "còn nguyên hạn mức".
 *   3. CHƯA GỌI LẦN NÀO THÌ NÓI THẾ, đừng hiện bảng rỗng.
 */

import { cuRoi, nhanHoi, phanTramDaDung } from '../lib/hanMuc'
import { useHanMuc } from '../hooks/useDuLieu'

function Thanh({ nhan, con, tong, hoi }: {
  nhan: string; con: number | null; tong: number | null; hoi: number | null
}) {
  const p = phanTramDaDung(con, tong)
  return (
    <div className="mt-2.5">
      <div className="flex items-baseline justify-between text-[12.5px]">
        <span className="text-zinc-600 dark:text-zinc-300">{nhan}</span>
        {p === null
          ? <span className="text-zinc-400">chưa biết</span>
          : <span className="font-medium text-zinc-800 dark:text-zinc-100">{p}%</span>}
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
        {p !== null && (
          <div
            className={`h-full rounded-full ${p >= 90 ? 'bg-rose-500' : p >= 70 ? 'bg-amber-500' : 'bg-emerald-500'}`}
            style={{ width: `${p}%` }}
          />
        )}
      </div>
      <p className="mt-1 text-[11.5px] text-zinc-400">
        {con !== null && tong !== null
          ? `còn ${con.toLocaleString('vi-VN')} / ${tong.toLocaleString('vi-VN')}`
          : 'OpenAI không gửi số này'}
        {hoi !== null ? ` · hồi lại sau ${nhanHoi(hoi)}` : ''}
      </p>
    </div>
  )
}

export function HanMucAI() {
  const { duLieu: d, dangTai } = useHanMuc()

  if (dangTai) return null
  if (!d) {
    return (
      <section aria-label="Bảng hạn mức AI"
        className="text-[12px] text-zinc-500 dark:text-zinc-400">
        Chưa gọi model lần nào, nên chưa biết hạn mức. Chat một câu rồi quay lại.
      </section>
    )
  }

  const h = {
    conLuot: d.con_luot, tongLuot: d.tong_luot, hoiLuotGiay: d.hoi_luot_giay,
    conToken: d.con_token, tongToken: d.tong_token, hoiTokenGiay: d.hoi_token_giay,
  }
  const luc = new Date(d.luc)
  const cu = cuRoi(h, luc, new Date())
  const gio = luc.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })

  return (
    <section aria-label="Bảng hạn mức AI">
      <Thanh nhan="Lượt gọi đã dùng" con={h.conLuot} tong={h.tongLuot} hoi={h.hoiLuotGiay} />
      <Thanh nhan="Token đã dùng" con={h.conToken} tong={h.tongToken} hoi={h.hoiTokenGiay} />
      {/* Số cũ thì nói thẳng là cũ. Đây là chỗ dễ thành đồng hồ bịa nhất. */}
      <p className={`mt-2.5 text-[11.5px] ${cu ? 'text-amber-700 dark:text-amber-400' : 'text-zinc-400'}`}>
        {cu
          ? `Số đọc lúc ${gio}, đã quá cửa sổ hồi — hạn mức giờ nhiều khả năng đã về đầy. Chat một câu để đọc lại.`
          : `Đọc lúc ${gio} từ ${d.nha}${d.mo_hinh ? ` · ${d.mo_hinh}` : ''}.`}
      </p>
    </section>
  )
}
