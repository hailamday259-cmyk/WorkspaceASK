/** Các khối dùng chung cho trạng thái đang tải / lỗi / rỗng. */

export function DangTai({ text = 'Đang tải…' }: { text?: string }) {
  return (
    <div className="flex items-center gap-2 px-1 py-6 text-[13px] text-zinc-400">
      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-zinc-300 border-t-ask-600" />
      {text}
    </div>
  )
}

export function Loi({ loi, taiLai }: { loi: string; taiLai?: () => void }) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-ember-200 bg-ember-50 px-4 py-3 text-[13px] text-ember-700 dark:border-ember-700 dark:bg-ember-500/10 dark:text-ember-300"
    >
      <div className="font-medium">Không tải được dữ liệu</div>
      <div className="mt-0.5 opacity-80">{loi}</div>
      {taiLai && (
        <button
          onClick={taiLai}
          className="mt-2 rounded-lg border border-ember-300 px-2.5 py-1 text-[12px] font-medium transition hover:bg-ember-100 dark:border-ember-700 dark:hover:bg-ember-500/20"
        >
          Thử lại
        </button>
      )}
    </div>
  )
}

export function BangDemo() {
  return (
    <div className="mb-4 flex items-center gap-2 rounded-xl border border-gold-200 bg-gold-50 px-3 py-2 text-[12.5px] text-gold-800 dark:border-gold-700 dark:bg-gold-500/10 dark:text-gold-300">
      <span className="font-medium">Chế độ demo</span>
      <span className="opacity-80">
        — đang hiện dữ liệu mẫu. Khai báo VITE_SUPABASE_URL và
        VITE_SUPABASE_PUBLISHABLE_KEY để nối dữ liệu thật.
      </span>
    </div>
  )
}

/** Dải báo cho những màn chưa có bảng tương ứng trong CSDL. Thà nói thẳng còn
 *  hơn để nguyên số liệu của bản mẫu: số bịa trông như số thật thì người đọc
 *  sẽ tin rồi ra quyết định theo nó. */
export function ChuaNoi({ canGi }: { canGi: string }) {
  return (
    <div className="mb-4 rounded-xl border border-gold-200 bg-gold-50/70 px-4 py-3 text-[13px] leading-relaxed text-gold-900 dark:border-gold-500/25 dark:bg-gold-500/10 dark:text-gold-200">
      <b>Màn này chưa nối vào cơ sở dữ liệu.</b> Nội dung bên dưới là bố cục mẫu,
      không phải số liệu thật. Cần {canGi} thì mới chạy được.
    </div>
  )
}
