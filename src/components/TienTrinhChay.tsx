/**
 * Khối hiển thị kết quả một lượt AI chạy việc: dòng tóm tắt, cảnh báo khi không
 * có bằng chứng, danh sách tiến trình, và sản phẩm model nộp.
 *
 * Tách ra file riêng vì giờ có hai chỗ dùng: màn Chat và Bảng việc. Chép lại thì
 * mỗi lần sửa phải nhớ sửa hai nơi — mà đúng loại lỗi ấy vừa xảy ra một lần:
 * cảnh báo "model không mở trang nào" đếm tổng số bước thay vì đếm bước tra cứu,
 * nên dịch vụ chat luôn trả vài bước trạng thái là cảnh báo im luôn.
 */
import type { KetQuaChayViec } from '../lib/queries'

/** Tên người đọc được của bên chạy. Khoá là cột `ben` trong ket_qua_model. */
export const NHAN_BEN: Record<string, string> = {
  claude: 'Claude',
  openai: 'OpenAI',
  bo_chay: 'Bộ chạy riêng',
  ask_chat: 'Dịch vụ chat công ty',
}

/**
 * Tên công cụ cho người đọc. Tên lạ thì hiện nguyên văn chứ không giấu: bộ chạy
 * riêng do máy chủ khác viết, nó gọi công cụ gì mình không biết trước.
 */
export const NHAN_CONG_CU: Record<string, string> = {
  tai_trang: 'Mở trang',
  fetch_page: 'Mở trang',
  fetch: 'Mở trang',
  get_page: 'Mở trang',
  bon_bien_the: 'Thử bốn biến thể địa chỉ',
  robots_sitemap: 'Đọc robots.txt và sitemap.xml',
  robots_txt: 'Đọc robots.txt',
  sitemap: 'Đọc sitemap.xml',
  web_search: 'Tìm trên web',
  search: 'Tìm kiếm',
  // Không phải công cụ: là trạng thái của model. Gọi đúng tên để không ai
  // đọc nhầm thành đã kiểm website.
  trang_thai_model: 'Trạng thái model',
}

export function TienTrinhChay({ kq }: { kq: KetQuaChayViec }) {
  const buoc = kq.tien_trinh ?? []
  const soHong = buoc.filter((b) => b.hong).length
  // Bước nào là tra cứu thật (mở trang, tìm kiếm), bước nào chỉ là trạng thái
  // của model. Chỉ bước tra cứu mới là bằng chứng.
  const soBuocTra = buoc.filter((b) => b.cong_cu !== 'trang_thai_model').length

  return (
    <>
      <p className="text-[12.5px] text-zinc-700 dark:text-zinc-200">
        {NHAN_BEN[kq.ben] ?? kq.ben} ({kq.mo_hinh}) đã làm xong: tải{' '}
        {kq.so_lan_tai} trang, sản phẩm {kq.dai.toLocaleString('vi-VN')} ký tự,
        tốn {(kq.ton.vao + kq.ton.ra).toLocaleString('vi-VN')} token.
      </p>

      {soBuocTra === 0 && (
        // Đây là đúng trường hợp trong ảnh chụp người dùng gửi: model trả lời
        // mà không tra gì. Nói thẳng ra, đừng để nó trông như đã kiểm.
        //
        // Đếm bước TRA CỨU, không đếm tổng số bước: dịch vụ chat công ty luôn
        // trả về vài bước "trạng thái model" (đã nhận / đang nghĩ / xong), nên
        // nếu đếm tổng thì đúng ca cần cảnh báo nhất lại không cảnh báo.
        <p className="mt-2 rounded-lg bg-gold-50 px-3 py-2 text-[12.5px] text-gold-900 dark:bg-gold-950/30 dark:text-gold-200">
          Model không mở trang nào. Sản phẩm dưới đây là suy đoán, chưa có bằng
          chứng từ website.
        </p>
      )}

      {buoc.length > 0 && (
        <>
          <p className="mt-2.5 text-[12px] font-semibold text-zinc-600 dark:text-zinc-300">
            Tiến trình · {buoc.length} bước
            {soHong > 0 && <span className="text-ember-600"> · {soHong} bước hỏng</span>}
          </p>
          <ol className="mt-1.5 space-y-1">
            {buoc.map((b, i) => (
              <li key={i} className="flex gap-2 text-[12px]">
                <span className="w-4 shrink-0 tabular-nums text-zinc-400">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span
                    className={
                      b.hong
                        ? 'font-medium text-ember-700 dark:text-ember-300'
                        : 'font-medium text-zinc-700 dark:text-zinc-200'
                    }
                  >
                    {NHAN_CONG_CU[b.cong_cu] ?? b.cong_cu}
                  </span>
                  {typeof b.tham_so.url === 'string' && (
                    <span className="ml-1.5 break-all text-zinc-400">{b.tham_so.url}</span>
                  )}
                  <span className="ml-1.5 text-zinc-500 dark:text-zinc-400">— {b.tom_tat}</span>
                </span>
                <span className="shrink-0 tabular-nums text-zinc-400">{b.giay}s</span>
              </li>
            ))}
          </ol>
        </>
      )}

      {kq.san_pham && (
        <details className="mt-3">
          <summary className="cursor-pointer text-[12.5px] font-medium text-ask-700 dark:text-ask-300">
            Xem sản phẩm model nộp
          </summary>
          <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap rounded-xl bg-zinc-50 p-3 text-[12px] leading-relaxed text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
            {kq.san_pham}
          </pre>
        </details>
      )}
    </>
  )
}
