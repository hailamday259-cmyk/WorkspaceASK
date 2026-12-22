import type { TaskHinh } from './ganDuLieu'

/**
 * Mấy con số trên đầu màn dự án.
 *
 * Trước đây đầu màn đóng cứng "9 việc trễ · 0 chờ duyệt" từ bản mẫu MagicPath,
 * nên dù cơ sở dữ liệu trống trơn nó vẫn khoe 9 việc trễ. Một con số sai kiểu
 * ấy nguy hơn không có số: người xem tin là thật rồi đi họp nói lại.
 */
export interface TomTat {
  /** Quá hạn mà chưa xong, chưa huỷ. */
  tre: number
  /** AI đang chạy. */
  dangChay: number
  /** Đã xong. */
  xong: number
  /** Tổng số việc đang nhìn thấy. */
  tong: number
}

const KHONG_TINH_TRE = new Set(['xong', 'huy'])

/**
 * `ngayHomNay` là ngày trong tháng (1–31), cùng hệ với `TaskHinh.end` — cả hai
 * đều là ngày trong tháng đang xem, không phải mốc thời gian đầy đủ.
 */
export function tomTatViec(ds: TaskHinh[], ngayHomNay: number): TomTat {
  let tre = 0
  let dangChay = 0
  let xong = 0
  for (const t of ds) {
    if (t.status === 'xong') xong++
    else if (t.status === 'ai_dang_chay') dangChay++
    // Hạn là hết ngày đó, nên đúng ngày hạn chưa tính là trễ.
    if (t.end < ngayHomNay && !KHONG_TINH_TRE.has(t.status)) tre++
  }
  return { tre, dangChay, xong, tong: ds.length }
}
