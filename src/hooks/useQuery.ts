import { useCallback, useEffect, useRef, useState } from 'react'

export interface KetQua<T> {
  duLieu: T | null
  dangTai: boolean
  loi: string | null
  taiLai: () => void
}

/**
 * Đổi lỗi bất kỳ thành câu đọc được.
 *
 * String(e) trên lỗi của Supabase ra đúng chữ "[object Object]": lỗi
 * PostgREST là object thường, không phải Error. Người dùng nhìn thấy
 * "Không tải được dữ liệu / [object Object]" thì không biết hỏng ở đâu.
 */
export function doiLoi(e: unknown): string {
  if (e instanceof Error) return e.message
  if (e && typeof e === 'object') {
    const o = e as Record<string, unknown>
    const phan = [o.message, o.details, o.hint]
      .filter((x): x is string => typeof x === 'string' && x.trim() !== '')
    if (phan.length) {
      const ma = typeof o.code === 'string' ? ` (mã ${o.code})` : ''
      return phan.join(' — ') + ma
    }
    try { return JSON.stringify(e) } catch { /* vòng tròn thì thôi */ }
  }
  return String(e)
}

/**
 * Gọi một hàm bất đồng bộ và theo dõi trạng thái tải / lỗi.
 * `deps` quyết định khi nào gọi lại — giống useEffect.
 * Kết quả về muộn của lần gọi cũ bị bỏ qua, nên đổi bộ lọc nhanh
 * không làm dữ liệu nhảy ngược.
 */
export function useQuery<T>(fn: () => Promise<T>, deps: unknown[], bat = true): KetQua<T> {
  const [duLieu, setDuLieu] = useState<T | null>(null)
  const [dangTai, setDangTai] = useState(bat)
  const [loi, setLoi] = useState<string | null>(null)
  const [lan, setLan] = useState(0)
  const moiNhat = useRef(0)
  const fnRef = useRef(fn)
  fnRef.current = fn

  useEffect(() => {
    if (!bat) {
      setDangTai(false)
      return
    }
    const id = ++moiNhat.current
    setDangTai(true)
    setLoi(null)
    fnRef.current().then(
      (kq) => {
        if (id !== moiNhat.current) return
        setDuLieu(kq)
        setDangTai(false)
      },
      (e: unknown) => {
        if (id !== moiNhat.current) return
        setLoi(doiLoi(e))
        setDangTai(false)
      },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, lan, bat])

  const taiLai = useCallback(() => setLan((n) => n + 1), [])
  return { duLieu, dangTai, loi, taiLai }
}
