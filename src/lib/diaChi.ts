/**
 * Đọc tham số trong địa chỉ dạng #/du-an?khach=abc
 *
 * App đi bằng hash. Bộ định tuyến chỉ lấy phần TRƯỚC dấu ?, nên phần sau là
 * chỗ để một màn chuyển ý sang màn khác mà F5 không mất, và gửi link cho nhau
 * vẫn ra đúng cái đang xem.
 */
export function tachHash(hash: string): { duong: string; thamSo: URLSearchParams } {
  const h = hash.replace(/^#\/?/, '')
  const i = h.indexOf('?')
  if (i < 0) return { duong: h.trim(), thamSo: new URLSearchParams() }
  return {
    duong: h.slice(0, i).trim(),
    thamSo: new URLSearchParams(h.slice(i + 1)),
  }
}

export function thamSoHash(ten: string, hash?: string): string | null {
  const h = hash ?? (typeof window === 'undefined' ? '' : window.location.hash)
  return tachHash(h).thamSo.get(ten)
}

/** Dựng địa chỉ có tham số, bỏ qua tham số rỗng. */
export function duongDan(duong: string, thamSo: Record<string, string | null | undefined> = {}): string {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(thamSo)) if (v) p.set(k, v)
  const s = p.toString()
  return `#/${duong}${s ? '?' + s : ''}`
}
