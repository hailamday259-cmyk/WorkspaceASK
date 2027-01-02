/**
 * Hồ sơ của tôi — xem mình là ai trong workspace này.
 *
 * Trang này CHỈ XEM, cố ý. Không cho tự sửa vai trò hay phòng ban của
 * chính mình: cho sửa là mở thẳng đường leo quyền, nhân viên tự đặt mình
 * thành quản trị trong hai cú bấm. Đổi vai trò là việc của quản trị, ở
 * trang Người dùng & phân quyền, và RLS bên Postgres mới là thứ chặn thật.
 *
 * Phần thiết bị hiện máy nào đang đăng nhập tài khoản này. Thu hồi vẫn để
 * ở trang quản trị, vì đây là trang của người dùng thường.
 */
import { useEffect, useState } from 'react'
import * as Q from '../lib/queries'
import { useAuth, quyen } from '../lib/auth'
import { PageHead, Icon } from './generated/seodoUi'

const TEN_VAI: Record<string, string> = {
  quan_tri: 'Quản trị',
  quan_ly: 'Quản lý',
  nhan_vien: 'Nhân viên',
  chi_xem: 'Chỉ xem',
}

const NOI_VAI: Record<string, string> = {
  quan_tri: 'Làm được mọi thứ, kể cả xoá dự án và đổi vai trò người khác.',
  quan_ly: 'Duyệt lịch, giao việc sang phòng khác, thêm khách hàng không cần duyệt.',
  nhan_vien: 'Tạo và làm việc của mình, trong phòng của mình và dự án mình tham gia.',
  chi_xem: 'Chỉ đọc. Không ghi được gì, kể cả việc của chính mình.',
}

export function HoSoToiView() {
  const { toi } = useAuth()
  const q = quyen(toi?.vai_tro)
  const [phong, setPhong] = useState<Q.PhongBan | null>(null)
  const [laTruong, setLaTruong] = useState(false)
  const [may, setMay] = useState<Q.ThietBi[]>([])
  const [vuong, setVuong] = useState<string | null>(null)

  useEffect(() => {
    if (!toi) return
    let con = true
    ;(async () => {
      try {
        const [ds, truong, tb] = await Promise.all([
          Q.layPhongBan(), Q.layTruongPhong(), Q.layThietBi(toi.id),
        ])
        if (!con) return
        setPhong(ds.find((b) => b.ma === toi.phong_ban_ma) ?? null)
        setLaTruong(truong.some((t) => t.nguoi_id === toi.id))
        setMay(tb.filter((m) => !m.thu_hoi_luc))
      } catch (e) {
        if (con) setVuong(e instanceof Error ? e.message : 'Không đọc được hồ sơ.')
      }
    })()
    return () => { con = false }
  }, [toi])

  if (!toi) return <p className="text-[13px] text-zinc-500">Chưa đăng nhập.</p>

  const vai = toi.vai_tro ?? 'nhan_vien'

  return (
    <div>
      <PageHead title="Hồ sơ của tôi" sub="Bạn là ai trong workspace này, và đang đăng nhập ở đâu." />

      {vuong && (
        <p className="mb-4 rounded-lg border border-ember-200 bg-ember-50 px-3 py-2 text-[13px] text-ember-700 dark:border-ember-500/30 dark:bg-ember-950 dark:text-ember-200">
          {vuong}
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-700">
          <h3 className="mb-3 text-[13px] font-semibold">Tài khoản</h3>
          <dl className="space-y-2 text-[13px]">
            <Dong nhan="Họ tên" gia={toi.ho_ten} />
            <Dong nhan="Thư" gia={toi.email} />
            <Dong nhan="Quỹ giờ mỗi ngày" gia={`${toi.quy_gio_ngay} giờ`} />
            <Dong
              nhan="Phòng ban"
              gia={phong
                ? `${phong.ten}${laTruong ? ' — bạn là trưởng phòng' : ''}`
                : 'Chưa gán phòng'}
            />
          </dl>
          {!phong && (
            // Không phải cảnh báo cho vui: dự phòng phòng ban dựa đúng vào ô
            // này. Chưa gán thì việc người này tạo rơi vào "không phòng" và
            // không hiện trên dashboard phòng nào.
            <p className="mt-3 rounded-lg bg-gold-50 px-3 py-2 text-[12px] text-gold-800 dark:bg-gold-950 dark:text-gold-200">
              Chưa có phòng ban. Việc bạn tạo mà không khớp skill nào sẽ không
              thuộc phòng nào, nên không hiện trên dashboard phòng. Nhờ quản trị
              gán giúp ở trang Người dùng &amp; phân quyền.
            </p>
          )}
        </section>

        <section className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-700">
          <h3 className="mb-1 text-[13px] font-semibold">Quyền của bạn</h3>
          <p className="mb-3 text-[12px] text-zinc-500">
            Vai trò do quản trị đặt. Bạn không tự đổi được — và đó là chủ ý.
          </p>
          <p className="mb-2 inline-flex rounded-lg bg-ask-50 px-2.5 py-1 text-[13px] font-medium text-ask-700 dark:bg-ask-950 dark:text-ask-200">
            {TEN_VAI[vai] ?? vai}
          </p>
          <p className="text-[12.5px] text-zinc-600 dark:text-zinc-300">{NOI_VAI[vai]}</p>
          <ul className="mt-3 space-y-1 text-[12.5px]">
            <Co co={q.ghiDuoc} chu="Tạo và sửa việc" />
            <Co co={q.duyetDuoc} chu="Duyệt lịch agent soạn" />
            <Co co={q.duyetDuoc} chu="Giao việc sang phòng khác" />
            <Co co={q.laQuanTri} chu="Đổi vai trò, xoá dự án và khách hàng" />
          </ul>
        </section>
      </div>

      <section className="mt-4 rounded-xl border border-zinc-200 p-4 dark:border-zinc-700">
        <h3 className="mb-1 text-[13px] font-semibold">Thiết bị đang đăng nhập</h3>
        <p className="mb-3 text-[12px] text-zinc-500">
          Thấy máy lạ thì báo quản trị thu hồi ở trang Người dùng &amp; phân quyền.
        </p>
        {may.length === 0 ? (
          <p className="text-[13px] text-zinc-500">Chưa ghi nhận thiết bị nào.</p>
        ) : (
          <ul className="space-y-1.5">
            {may.map((m) => (
              <li key={m.id} className="flex flex-wrap items-baseline gap-x-2 text-[13px]">
                <span className="font-medium">{m.trinh_duyet ?? 'Trình duyệt lạ'}</span>
                <span className="text-zinc-500">{m.he_dieu_hanh ?? ''}</span>
                <span className="text-[11.5px] text-zinc-400">
                  lần cuối {new Date(m.lan_cuoi).toLocaleString('vi-VN')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function Dong({ nhan, gia }: { nhan: string; gia: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-zinc-500">{nhan}</dt>
      <dd className="text-right font-medium">{gia}</dd>
    </div>
  )
}

function Co({ co, chu }: { co: boolean; chu: string }) {
  return (
    <li className={co ? 'text-zinc-700 dark:text-zinc-200' : 'text-zinc-400 line-through'}>
      {/* Bộ icon không có dấu x; dùng gạch ngang cho vế không có quyền,
          vì một ô check mờ đi dễ đọc nhầm thành "có nhưng đang tắt". */}
      {co
        ? <Icon name="check" className="mr-1.5 inline h-3 w-3" />
        : <span className="mr-1.5 inline-block w-3 text-center">–</span>}
      {chu}
    </li>
  )
}
