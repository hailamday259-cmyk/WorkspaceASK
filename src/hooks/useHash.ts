import { useEffect, useState } from 'react'
import { thamSoHash } from '../lib/diaChi'

/**
 * Theo dõi một tham số trong địa chỉ. Đổi địa chỉ là màn hình đổi theo, kể cả
 * khi người dùng bấm Back.
 */
export function useThamSoHash(ten: string): string | null {
  const [gt, setGt] = useState(() => thamSoHash(ten))
  useEffect(() => {
    const doi = () => setGt(thamSoHash(ten))
    doi()
    window.addEventListener('hashchange', doi)
    window.addEventListener('popstate', doi)
    return () => {
      window.removeEventListener('hashchange', doi)
      window.removeEventListener('popstate', doi)
    }
  }, [ten])
  return gt
}
