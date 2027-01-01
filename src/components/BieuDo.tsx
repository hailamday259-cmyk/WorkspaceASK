/**
 * Ba biểu đồ vẽ bằng SVG thuần: cột chồng, thanh ngang, vòng tròn.
 *
 * Vì sao không dùng thư viện biểu đồ: repo này có đúng 4 dependency
 * (@supabase/supabase-js, react, react-dom, xlsx), và PlanView đã vẽ dòng
 * thời gian bằng div + CSS. Thêm recharts là +180KB bundle để đổi lấy ba hình
 * vẽ được trong chừng này dòng. Nếu sau cần biểu đồ tương tác thật sự — kéo
 * thu phóng, chọn vùng — thì lúc đó mới đáng đổi.
 *
 * Mọi biểu đồ ở đây đều kèm số đọc được bằng chữ, không chỉ hình. Người mù
 * màu và trình đọc màn hình vẫn phải lấy được thông tin; và khi số liệu trông
 * lạ, có chữ để đối chiếu thì biết ngay là sai ở đâu.
 */

const MAU_AI = '#2563eb'      // ask-600
const MAU_NGUOI = '#0d9488'   // aqua-600

export interface CotChong {
  nhan: string
  ai: number
  nguoi: number
}

/**
 * Cột chồng: mỗi cột một ngày, phần dưới là AI, phần trên là người.
 *
 * Khi mọi ngày đều bằng 0 thì vẽ một đường đáy phẳng chứ không chia cho 0.
 */
export function CotChongNgay({ ds, cao = 150 }: { ds: CotChong[]; cao?: number }) {
  const dinh = Math.max(1, ...ds.map((d) => d.ai + d.nguoi))
  const rong = 100 / Math.max(1, ds.length)
  const tong = ds.reduce((s, d) => s + d.ai + d.nguoi, 0)

  if (tong === 0) {
    return (
      <p className="py-8 text-center text-[13px] text-zinc-500 dark:text-zinc-400">
        Chưa có việc nào xong trong {ds.length} ngày qua.
      </p>
    )
  }

  return (
    <div>
      <svg
        viewBox={`0 0 100 ${cao}`} preserveAspectRatio="none"
        className="h-[150px] w-full" role="img"
        aria-label={`Việc xong ${ds.length} ngày qua: tổng ${tong} việc, cao nhất ${dinh} việc một ngày`}
      >
        {ds.map((d, i) => {
          const x = i * rong
          const hAi = ((d.ai / dinh) * (cao - 14))
          const hNg = ((d.nguoi / dinh) * (cao - 14))
          return (
            <g key={d.nhan}>
              <rect x={x + rong * 0.18} y={cao - 14 - hAi} width={rong * 0.64} height={hAi}
                    fill={MAU_AI} />
              <rect x={x + rong * 0.18} y={cao - 14 - hAi - hNg} width={rong * 0.64} height={hNg}
                    fill={MAU_NGUOI} />
            </g>
          )
        })}
        <line x1="0" y1={cao - 14} x2="100" y2={cao - 14} stroke="currentColor"
              strokeWidth="0.3" className="text-zinc-300 dark:text-zinc-700" />
      </svg>
      {/* Nhãn ngày để ngoài SVG: preserveAspectRatio="none" kéo giãn chữ bên
          trong thành méo mó. */}
      <div className="flex text-[10px] text-zinc-400 dark:text-zinc-500">
        {ds.map((d, i) => (
          <span key={d.nhan} className="shrink-0 text-center"
                style={{ width: `${rong}%` }}>
            {i % 2 === 0 ? d.nhan : ''}
          </span>
        ))}
      </div>
      <div className="mt-2 flex gap-3 text-[12px] text-zinc-600 dark:text-zinc-300">
        <span className="flex items-center gap-1.5">
          <i className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: MAU_AI }} />
          AI chạy
        </span>
        <span className="flex items-center gap-1.5">
          <i className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: MAU_NGUOI }} />
          Người làm
        </span>
        <span className="ml-auto text-zinc-400">{tong} việc</span>
      </div>
    </div>
  )
}

export interface ThanhNgang {
  nhan: string
  so: number
  phu?: string
}

/** Thanh ngang, dài theo giá trị lớn nhất. Số hiện bằng chữ bên phải. */
export function ThanhNgangDs({ ds, donVi = '' }: { ds: ThanhNgang[]; donVi?: string }) {
  if (ds.length === 0) {
    return (
      <p className="py-6 text-center text-[13px] text-zinc-500 dark:text-zinc-400">
        Chưa có việc nào gắn agent của phòng này.
      </p>
    )
  }
  const dinh = Math.max(1, ...ds.map((d) => d.so))
  return (
    <ul className="space-y-2">
      {ds.map((d) => (
        <li key={d.nhan}>
          <div className="flex items-baseline justify-between text-[12.5px]">
            <span className="truncate text-zinc-700 dark:text-zinc-200">{d.nhan}</span>
            <span className="ml-2 shrink-0 tabular-nums text-zinc-500 dark:text-zinc-400">
              {d.so}{donVi}{d.phu ? ` · ${d.phu}` : ''}
            </span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
            <div className="h-full rounded-full bg-ask-500"
                 style={{ width: `${Math.max(2, (d.so / dinh) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

/**
 * Vòng tròn hai phần, vẽ bằng một đường tròn và stroke-dasharray.
 *
 * Không dùng cung path: tính cung bằng lượng giác rồi sai một dấu là hình méo
 * mà vẫn trông như biểu đồ. Dasharray trên chu vi thì sai là thấy ngay.
 */
export function VongTron({
  phanTram, nhanTrong, chuThich,
}: { phanTram: number; nhanTrong: string; chuThich: { nhan: string; mau: string }[] }) {
  const r = 38
  const chuVi = 2 * Math.PI * r
  const phan = (Math.max(0, Math.min(100, phanTram)) / 100) * chuVi
  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 100 100" className="h-[104px] w-[104px] shrink-0" role="img"
           aria-label={`${phanTram}% do AI chạy`}>
        <circle cx="50" cy="50" r={r} fill="none" stroke={MAU_NGUOI} strokeWidth="14" />
        <circle
          cx="50" cy="50" r={r} fill="none" stroke={MAU_AI} strokeWidth="14"
          strokeDasharray={`${phan} ${chuVi - phan}`}
          transform="rotate(-90 50 50)"
        />
        <text x="50" y="54" textAnchor="middle"
              className="fill-zinc-900 text-[18px] font-semibold dark:fill-zinc-50">
          {nhanTrong}
        </text>
      </svg>
      <ul className="space-y-1.5 text-[12.5px]">
        {chuThich.map((c) => (
          <li key={c.nhan} className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
            <i className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: c.mau }} />
            {c.nhan}
          </li>
        ))}
      </ul>
    </div>
  )
}

export const MAU_BIEU_DO = { ai: MAU_AI, nguoi: MAU_NGUOI }
