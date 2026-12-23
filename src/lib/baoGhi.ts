/**
 * Tự báo "bảng X vừa đổi" sau MỌI lệnh ghi đi qua db().
 *
 * VÌ SAO KHÔNG VÁ TỪNG HÀM: app có hơn hai chục hàm ghi, và sẽ còn thêm. Nhớ
 * gọi baoDoi ở cuối từng hàm là thứ chắc chắn có ngày quên — mà quên thì màn
 * khác lặng lẽ hiện số cũ, không báo lỗi gì. Đặt một chốt ở db() thì hàm ghi
 * mới viết sau này cũng tự có, không ai phải nhớ.
 *
 * BÁO SAU KHI GHI XONG, KHÔNG BÁO LÚC GỌI. Báo sớm thì màn khác đi hỏi lại
 * CSDL trong lúc lệnh ghi chưa chạy xong, và nhận về đúng dữ liệu cũ — hỏng
 * còn khó tìm hơn là không báo.
 *
 * Builder của PostgREST nối chuỗi được (.insert().select().single()), mỗi lần
 * nối lại ra một builder mới, nên phải bọc lại từng cái cho tới khi ai đó
 * await. Chỗ await chính là `then`.
 *
 * KHÔNG báo khi lệnh ghi lỗi: ghi hỏng thì không có gì đổi.
 */

import { baoDoi, type BangDuLieu } from './duLieuDoi'

const GHI = new Set(['insert', 'update', 'upsert', 'delete'])

/** Bảng nào app có nghe. Bảng lạ thì bỏ qua, đừng bịa tên. */
const CO_NGHE = new Set<string>([
  'viec', 'du_an', 'khach_hang', 'nguoi', 'ngay_nghi', 'de_xuat_lich',
  'ho_so_du_an', 'kpi', 'agent', 'agent_du_an', 'nhat_ky', 'tien_trinh',
  'han_muc_ai', 'thanh_vien_du_an', 'lat_viec', 'chuan_skill', 'bai_hoc',
])

/** Vài bảng đổi thì màn khác cũng phải tải lại theo. */
const KEO_THEO: Record<string, BangDuLieu[]> = {
  agent_du_an: ['agent', 'du_an'],
  thanh_vien_du_an: ['du_an', 'nguoi'],
  lat_viec: ['viec'],
  de_xuat_lich: ['de_xuat_lich', 'viec'],
}

function bangCanBao(bang: string): BangDuLieu[] {
  const keo = KEO_THEO[bang]
  if (keo) return keo
  return CO_NGHE.has(bang) ? [bang as BangDuLieu] : []
}

function bocBuilder<T extends object>(b: T, bang: string): T {
  return new Proxy(b, {
    get(muc, ten, nhan) {
      const gt = Reflect.get(muc, ten, nhan)

      if (ten === 'then' && typeof gt === 'function') {
        return (xong?: (k: unknown) => unknown, hong?: (e: unknown) => unknown) =>
          (gt as (a?: unknown, b?: unknown) => unknown).call(
            muc,
            (kq: unknown) => {
              // PostgREST không ném lỗi; nó trả { data, error }.
              const co = kq as { error?: unknown } | null
              if (!co || !co.error) baoDoi(...bangCanBao(bang))
              return xong ? xong(kq) : kq
            },
            hong,
          )
      }

      if (typeof gt === 'function') {
        return (...th: unknown[]) => {
          const ra = (gt as (...a: unknown[]) => unknown).apply(muc, th)
          // Nối chuỗi ra builder mới thì bọc tiếp, kẻo mất dấu chỗ await.
          return ra && typeof ra === 'object' && 'then' in (ra as object)
            ? bocBuilder(ra as object, bang)
            : ra
        }
      }
      return gt
    },
  })
}

/** Bọc một client Supabase để mọi lệnh ghi tự báo. */
export function bocBao<T extends { from: (b: string) => unknown }>(sb: T): T {
  return new Proxy(sb, {
    get(muc, ten, nhan) {
      if (ten !== 'from') return Reflect.get(muc, ten, nhan)
      return (bang: string) => {
        const ban = (muc.from as (b: string) => object).call(muc, bang)
        return new Proxy(ban, {
          get(m2, t2, n2) {
            const gt = Reflect.get(m2, t2, n2)
            if (typeof t2 === 'string' && GHI.has(t2) && typeof gt === 'function') {
              return (...th: unknown[]) =>
                bocBuilder(
                  (gt as (...a: unknown[]) => object).apply(m2, th),
                  bang,
                )
            }
            return typeof gt === 'function' ? (gt as (...a: unknown[]) => unknown).bind(m2) : gt
          },
        })
      }
    },
  }) as T
}
