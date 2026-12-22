/**
 * Gantt theo giờ: mỗi người một hàng, mỗi ngày một cột, trong ô là số giờ.
 *
 * Vì sao không vẽ từ bat_dau và han: hai cột đó chỉ nói việc chạy từ ngày nào
 * đến ngày nào. Một việc 8 giờ trải hai ngày có thể là 6+2 hay 4+4, và nếu
 * giữa đó có ngày lễ thì còn khác nữa. Vẽ bằng cách chia đều sẽ ra một bức
 * tranh trông hợp lý nhưng sai — tệ hơn là không vẽ, vì không ai biết nó sai.
 * Nên màn này đọc bảng lat_viec, là thứ bộ xếp lịch đã tính và người duyệt đã
 * gật đầu.
 */

import { useMemo, useState } from 'react'
import { useQuery } from '../hooks/useQuery'
import { useDuAn, useNguoi, useViec } from '../hooks/useDuLieu'
import { useAuth } from '../lib/auth'
import * as Q from '../lib/queries'
import { cachNgay, laCuoiTuan, nhanNgay, themNgay, thuTrongTuan, type Ngay } from '../lib/ngay'
import { DangTai, Loi, BangDemo } from './TrangThai'

const THU = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
const KHOANG = [
  { id: 7, nhan: '1 tuần' },
  { id: 14, nhan: '2 tuần' },
  { id: 28, nhan: '4 tuần' },
] as const

/** Thứ Hai của tuần chứa ngày đó. */
function dauTuan(s: Ngay): Ngay {
  const t = thuTrongTuan(s)
  return themNgay(s, t === 0 ? -6 : 1 - t)
}

export function GanttView() {
  const { demo, toi } = useAuth()
  const [soNgay, setSoNgay] = useState<number>(14)
  const [moc, setMoc] = useState<Ngay>(() => dauTuan(new Date().toISOString().slice(0, 10)))
  const [chiToi, setChiToi] = useState(false)

  const den = themNgay(moc, soNgay - 1)
  const ngay = useMemo(
    () => Array.from({ length: soNgay }, (_, i) => themNgay(moc, i)),
    [moc, soNgay],
  )

  const rNguoi = useNguoi()
  const rViec = useViec()
  const rDuAn = useDuAn()
  const rLat = useQuery(() => Q.layLat(moc, den), [moc, den], !demo)
  const rNghi = useQuery(() => Q.layNgayNghi(moc, den), [moc, den], !demo)

  if (demo) {
    return (
      <div>
        <BangDemo />
        <p className="text-[13px] text-zinc-600 dark:text-zinc-300">
          Gantt theo giờ đọc bảng giờ-từng-ngày trong Supabase, nên chế độ demo không
          dựng được. Nối Supabase rồi duyệt một đề xuất lịch là màn này có dữ liệu.
        </p>
      </div>
    )
  }
  const dangTai = rNguoi.dangTai || rViec.dangTai || rLat.dangTai || rNghi.dangTai
  const loi = rNguoi.loi || rViec.loi || rLat.loi || rNghi.loi || rDuAn.loi
  if (loi) return <Loi loi={loi} />
  if (dangTai) return <DangTai />

  const dsNguoi = (rNguoi.duLieu ?? []).filter((n) => n.vai_tro !== 'chi_xem')
  const dsViec = rViec.duLieu ?? []
  const dsLat = rLat.duLieu ?? []
  const dsNghi = rNghi.duLieu ?? []
  const tenDuAn = new Map((rDuAn.duLieu ?? []).map((d) => [d.id, d.ten]))
  const viecTheoId = new Map(dsViec.map((v) => [v.id, v]))

  // Nghỉ: nguoi_id null nghĩa là cả công ty nghỉ.
  const nghiChung = new Set(dsNghi.filter((n) => !n.nguoi_id).map((n) => n.ngay))
  const nghiRieng = new Map<string, Set<string>>()
  for (const n of dsNghi) {
    if (!n.nguoi_id) continue
    if (!nghiRieng.has(n.nguoi_id)) nghiRieng.set(n.nguoi_id, new Set())
    nghiRieng.get(n.nguoi_id)!.add(n.ngay)
  }
  const nghi = (nguoiId: string, d: Ngay) =>
    nghiChung.has(d) || laCuoiTuan(d) || (nghiRieng.get(nguoiId)?.has(d) ?? false)

  // Gom lát: người → ngày → giờ, và người → việc → ngày → giờ.
  const taiNgay = new Map<string, Map<string, number>>()
  const theoViec = new Map<string, Map<string, Map<string, number>>>()
  for (const l of dsLat) {
    const g = Number(l.gio)
    if (!taiNgay.has(l.nguoi_id)) taiNgay.set(l.nguoi_id, new Map())
    const m = taiNgay.get(l.nguoi_id)!
    m.set(l.ngay, (m.get(l.ngay) ?? 0) + g)

    if (!theoViec.has(l.nguoi_id)) theoViec.set(l.nguoi_id, new Map())
    const mv = theoViec.get(l.nguoi_id)!
    if (!mv.has(l.viec_id)) mv.set(l.viec_id, new Map())
    mv.get(l.viec_id)!.set(l.ngay, g)
  }

  // Lát cũ: việc đã bị sửa ngày tay sau khi duyệt. Nói ra, không giấu.
  const lech: string[] = []
  for (const [, mv] of theoViec) {
    for (const [viecId, md] of mv) {
      const v = viecTheoId.get(viecId)
      if (!v) continue
      const cac = [...md.keys()].sort()
      if (v.bat_dau && cac[0] && v.bat_dau !== cac[0]) lech.push(v.ten)
      else if (v.han && cac[cac.length - 1] && v.han < cac[cac.length - 1]) lech.push(v.ten)
    }
  }

  const hang = chiToi && toi ? dsNguoi.filter((n) => n.id === toi.id) : dsNguoi
  const coLat = dsLat.length > 0
  const cot = `180px repeat(${soNgay}, minmax(34px, 1fr))`

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg border border-zinc-200 dark:border-zinc-700">
          {KHOANG.map((k) => (
            <button
              key={k.id}
              onClick={() => setSoNgay(k.id)}
              className={`px-3 py-1.5 text-[12.5px] first:rounded-l-lg last:rounded-r-lg ${
                soNgay === k.id
                  ? 'bg-ask-600 text-white'
                  : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
              }`}
            >
              {k.nhan}
            </button>
          ))}
        </div>
        <button
          onClick={() => setMoc(themNgay(moc, -soNgay))}
          className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[12.5px] hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
        >
          ‹ Trước
        </button>
        <button
          onClick={() => setMoc(dauTuan(new Date().toISOString().slice(0, 10)))}
          className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[12.5px] hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
        >
          Tuần này
        </button>
        <button
          onClick={() => setMoc(themNgay(moc, soNgay))}
          className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[12.5px] hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
        >
          Sau ›
        </button>
        <span className="text-[12.5px] text-zinc-500">
          {nhanNgay(moc)} → {nhanNgay(den)}
        </span>
        <label className="ml-auto flex items-center gap-1.5 text-[12.5px] text-zinc-600 dark:text-zinc-300">
          <input type="checkbox" checked={chiToi} onChange={(e) => setChiToi(e.target.checked)} />
          Chỉ mình tôi
        </label>
      </header>

      {!coLat && (
        <div className="rounded-xl border border-gold-200 bg-gold-50 p-4 text-[13px] text-gold-900 dark:border-gold-900 dark:bg-gold-950/30 dark:text-gold-200">
          <p className="font-medium">Chưa có giờ nào được ghi trong khoảng này.</p>
          <p className="mt-1">
            Giờ từng ngày chỉ được ghi khi một đề xuất lịch được duyệt. Chạy bộ xếp lịch
            ở mục <span className="font-medium">Xếp lịch</span>, gửi duyệt, rồi quay lại đây.
            Việc tạo tay hoặc sửa ngày tay không sinh ra giờ từng ngày.
          </p>
        </div>
      )}

      {lech.length > 0 && (
        <div className="rounded-xl border border-ember-200 bg-ember-50 p-3 text-[12.5px] text-ember-900 dark:border-ember-900 dark:bg-ember-950/30 dark:text-ember-200">
          Giờ hiển thị đã cũ so với ngày của việc: {[...new Set(lech)].slice(0, 5).join(', ')}
          {lech.length > 5 && `, và ${lech.length - 5} việc nữa`}. Ai đó sửa ngày bằng tay sau
          khi duyệt. Chạy lại bộ xếp lịch để giờ khớp với ngày.
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
        <div className="min-w-[760px]">
          {/* hàng ngày */}
          <div
            className="grid border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900"
            style={{ gridTemplateColumns: cot }}
          >
            <div className="px-3 py-2 text-[11.5px] font-medium text-zinc-500">Người · việc</div>
            {ngay.map((d) => (
              <div
                key={d}
                className={`border-l border-zinc-200 px-1 py-2 text-center text-[11px] dark:border-zinc-800 ${
                  laCuoiTuan(d) || nghiChung.has(d)
                    ? 'bg-zinc-100 text-zinc-400 dark:bg-zinc-800'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                <div>{THU[thuTrongTuan(d)]}</div>
                <div className="font-medium">{d.slice(8)}</div>
              </div>
            ))}
          </div>

          {hang.map((n) => {
            const quy = Number(n.quy_gio_ngay)
            const tai = taiNgay.get(n.id) ?? new Map()
            const viecCua = theoViec.get(n.id) ?? new Map()
            return (
              <div key={n.id} className="border-b border-zinc-100 last:border-0 dark:border-zinc-800">
                {/* hàng tải của người */}
                <div className="grid items-stretch" style={{ gridTemplateColumns: cot }}>
                  <div className="px-3 py-2">
                    <div className="truncate text-[13px] font-medium">{n.ho_ten}</div>
                    <div className="text-[11px] text-zinc-400">{quy}h/ngày</div>
                  </div>
                  {ngay.map((d) => {
                    const g = tai.get(d) ?? 0
                    const off = nghi(n.id, d)
                    const ty = quy > 0 ? g / quy : 0
                    return (
                      <div
                        key={d}
                        title={off ? 'Nghỉ' : `${g}h / ${quy}h`}
                        className={`relative border-l border-zinc-100 px-1 py-2 text-center text-[11px] dark:border-zinc-800 ${
                          off
                            ? 'bg-zinc-100 text-zinc-300 dark:bg-zinc-800/60 dark:text-zinc-600'
                            : g === 0
                              ? 'text-zinc-300 dark:text-zinc-600'
                              : ty > 1
                                ? 'bg-ember-100 font-semibold text-ember-800 dark:bg-ember-950/60 dark:text-ember-200'
                                : ty >= 0.99
                                  ? 'bg-ask-100 font-medium text-ask-800 dark:bg-ask-950 dark:text-ask-200'
                                  : 'bg-ask-50 text-ask-700 dark:bg-ask-950/40 dark:text-ask-300'
                        }`}
                      >
                        {off ? '·' : g === 0 ? '–' : g}
                        {!off && ty > 0 && ty <= 1 && (
                          <span
                            className="absolute inset-x-1 bottom-0.5 h-0.5 rounded bg-ask-500/60"
                            style={{ width: `calc(${Math.round(ty * 100)}% - 0.5rem)` }}
                          />
                        )}
                      </div>
                    )
                  })}
                </div>

                {/* từng việc */}
                {[...viecCua.entries()].map(([viecId, md]) => {
                  const v = viecTheoId.get(viecId)
                  const nhan = v?.ten ?? 'Việc đã xoá'
                  const da = tenDuAn.get(v?.du_an_id ?? '')
                  return (
                    <div
                      key={viecId}
                      className="grid items-stretch bg-white dark:bg-zinc-950"
                      style={{ gridTemplateColumns: cot }}
                    >
                      <div className="truncate py-1 pl-6 pr-2 text-[12px] text-zinc-600 dark:text-zinc-300">
                        {nhan}
                        {da && <span className="ml-1 text-zinc-400">· {da}</span>}
                      </div>
                      {ngay.map((d) => {
                        const g = md.get(d)
                        return (
                          <div
                            key={d}
                            title={g ? `${nhan}: ${g}h ngày ${nhanNgay(d)}` : undefined}
                            className="border-l border-zinc-100 px-0.5 py-1 dark:border-zinc-800"
                          >
                            {g ? (
                              <div className="rounded bg-ask-500/85 py-0.5 text-center text-[10.5px] font-medium text-white">
                                {g}h
                              </div>
                            ) : (
                              <div className="h-[18px]" />
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )
                })}

                {viecCua.size === 0 && (
                  <div className="py-1 pl-6 text-[11.5px] text-zinc-400">
                    Không có việc nào trong khoảng này.
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      <p className="text-[11.5px] text-zinc-400">
        Số trong ô là giờ làm thực của ngày đó, lấy từ lịch đã duyệt — không phải chia đều
        từ ngày đầu đến ngày cuối. Ô đỏ là vượt quỹ giờ. Khoảng đang xem:{' '}
        {cachNgay(moc, den) + 1} ngày.
      </p>
    </div>
  )
}
