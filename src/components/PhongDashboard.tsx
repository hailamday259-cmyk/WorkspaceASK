/**
 * Dashboard từng phòng: hiện trạng công việc của một mảng nghề.
 *
 * Phần tính số nằm ở src/lib/thongKePhong.ts và có bộ kiểm riêng — màn này
 * chỉ vẽ. Tách vậy vì số sai trên biểu đồ là loại lỗi không nhìn ra được:
 * một cột cao hơn cột kia trông vẫn hợp lý dù cả hai đều sai.
 */

import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../lib/auth'
import { loiDocDuoc } from '../lib/loiHam'
import * as Q from '../lib/queries'
import {
  bonOSo, cotMuoiBonNgay, gioTheoAgent, tiLeAI, vieckKet,
  type ViecThongKe,
} from '../lib/thongKePhong'
import { Card, Stat } from './generated/seodoUi'
import { CotChongNgay, MAU_BIEU_DO, ThanhNgangDs, VongTron } from './BieuDo'
import { NhanPhong } from './PhongBanView'

const NHAN_TRANG_THAI: Record<string, string> = {
  chua_lam: 'Chưa làm', dang_lam: 'Đang làm', ai_dang_chay: 'AI đang chạy',
  cho_nguoi: 'Chờ người', dang_dung: 'Đang dừng', xong: 'Xong', huy: 'Huỷ',
}

function hanDoc(h: string | null): string {
  if (!h) return 'không đặt hạn'
  const d = new Date(h)
  return `hạn ${d.getDate()}/${d.getMonth() + 1}`
}

export function PhongDashboard({ phongMa }: { phongMa: string }) {
  const { demo } = useAuth()
  const [phong, setPhong] = useState<Q.PhongBan | null>(null)
  const [ds, setDs] = useState<ViecThongKe[] | null>(null)
  const [banDo, setBanDo] = useState<Record<string, string>>({})
  const [loi, setLoi] = useState('')

  useEffect(() => {
    if (demo) return
    setDs(null); setLoi('')
    Q.layPhongBan()
      .then((ps) => setPhong(ps.find((p) => p.ma === phongMa) ?? null))
      .catch((e) => setLoi(loiDocDuoc(e, 'đọc phòng ban')))
    Q.layViecPhong(phongMa)
      .then(setDs)
      .catch((e) => setLoi(loiDocDuoc(e, 'đọc việc của phòng')))
    Q.banDoChuanAgent().then(setBanDo).catch(() => { /* thiếu bản đồ thì
      biểu đồ giờ theo agent trống, các phần khác vẫn chạy */ })
  }, [phongMa, demo])

  // "Hôm nay" chốt một lần mỗi lượt tải, không gọi new Date() trong lúc vẽ:
  // nếu không, mỗi lần React vẽ lại là một mốc khác và số có thể nhảy.
  const homNay = useMemo(() => new Date(), [ds])

  const so = useMemo(() => bonOSo(ds ?? [], homNay), [ds, homNay])
  const cot = useMemo(() => cotMuoiBonNgay(ds ?? [], homNay), [ds, homNay])
  const gio = useMemo(
    () => gioTheoAgent(ds ?? [], (c) => banDo[c] ?? null), [ds, banDo])
  const tl = useMemo(() => tiLeAI(ds ?? []), [ds])
  const ket = useMemo(() => vieckKet(ds ?? [], homNay), [ds, homNay])

  if (demo) {
    return (
      <Card>
        <p className="text-[13px] text-zinc-600 dark:text-zinc-300">
          Chế độ demo chưa nối Supabase nên chưa có số liệu phòng ban.
        </p>
      </Card>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2.5">
        <h2 className="text-[17px] font-semibold text-zinc-900 dark:text-zinc-50">
          {phong?.ten ?? phongMa}
        </h2>
        {phong && <NhanPhong ten={phong.ma} mau={phong.mau} />}
      </div>
      {phong?.mo_ta && (
        <p className="-mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">{phong.mo_ta}</p>
      )}

      {loi && (
        <p role="alert" className="rounded-xl bg-ember-50 px-3 py-2 text-[12.5px] text-ember-700 dark:bg-ember-500/10 dark:text-ember-300">
          {loi}
        </p>
      )}

      {ds === null && !loi && (
        <p className="text-[13px] text-zinc-500 dark:text-zinc-400">Đang đọc số liệu…</p>
      )}

      {ds !== null && (
        <>
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <div data-o="dang-lam"><Stat label="Đang làm" value={so.dangLam} hint="kể cả AI đang chạy" /></div>
            <div data-o="cho-nguoi"><Stat label="Chờ người" value={so.choNguoi} hint="cần ai đó vào tay" /></div>
            <div data-o="tre-han">
              <Stat label="Trễ hạn" value={so.treHan} hint="chưa xong, đã quá hạn"
                    tone={so.treHan > 0 ? 'ember' : undefined} />
            </div>
            <div data-o="xong-tuan"><Stat label="Xong 7 ngày qua" value={so.xongTuanNay} /></div>
          </div>

          <Card>
            <div className="text-[13px] font-semibold text-zinc-800 dark:text-zinc-100">
              Việc xong 14 ngày qua
            </div>
            <div className="mt-3"><CotChongNgay ds={cot} /></div>
          </Card>

          <div className="grid gap-3 lg:grid-cols-2">
            <Card>
              <div className="text-[13px] font-semibold text-zinc-800 dark:text-zinc-100">
                Giờ ước tính theo agent
              </div>
              <div className="mt-3">
                <ThanhNgangDs
                  donVi="h"
                  ds={gio.map((g) => ({ nhan: g.agentMa, so: g.gio, phu: `${g.soViec} việc` }))}
                />
              </div>
            </Card>

            <Card>
              <div className="text-[13px] font-semibold text-zinc-800 dark:text-zinc-100">
                AI chạy so với người làm
              </div>
              <p className="mt-0.5 text-[12px] text-zinc-400 dark:text-zinc-500">
                Tính trên việc đã xong.
              </p>
              <div className="mt-3">
                {tl.tong === 0 ? (
                  <p className="py-6 text-center text-[13px] text-zinc-500 dark:text-zinc-400">
                    Phòng này chưa xong việc nào.
                  </p>
                ) : (
                  <VongTron
                    phanTram={tl.phanTramAI}
                    nhanTrong={`${tl.phanTramAI}%`}
                    chuThich={[
                      { nhan: `AI chạy: ${tl.ai} việc`, mau: MAU_BIEU_DO.ai },
                      { nhan: `Người làm: ${tl.nguoi} việc`, mau: MAU_BIEU_DO.nguoi },
                    ]}
                  />
                )}
              </div>
            </Card>
          </div>

          <Card>
            <div className="text-[13px] font-semibold text-zinc-800 dark:text-zinc-100">
              Đang kẹt ({ket.length})
            </div>
            <p className="mt-0.5 text-[12px] text-zinc-400 dark:text-zinc-500">
              Việc chờ người, hoặc đã quá hạn mà chưa xong. Hạn gần nhất lên đầu.
            </p>
            <ul className="mt-2.5 space-y-1.5" data-o="ds-ket">
              {ket.slice(0, 12).map((v) => (
                <li key={v.id} className="flex items-baseline justify-between gap-3 text-[12.5px]">
                  <span className="truncate text-zinc-700 dark:text-zinc-200">
                    {(v as ViecThongKe & { ten?: string }).ten ?? v.id.slice(0, 8)}
                  </span>
                  <span className="shrink-0 text-zinc-500 dark:text-zinc-400">
                    {NHAN_TRANG_THAI[v.trang_thai] ?? v.trang_thai} · {hanDoc(v.han)}
                  </span>
                </li>
              ))}
              {ket.length === 0 && (
                <li className="py-4 text-center text-[13px] text-zinc-500 dark:text-zinc-400">
                  Không có việc nào kẹt.
                </li>
              )}
              {ket.length > 12 && (
                <li className="pt-1 text-[12px] text-zinc-400">
                  …và {ket.length - 12} việc nữa.
                </li>
              )}
            </ul>
          </Card>
        </>
      )}
    </div>
  )
}

/** Màn chọn phòng, khi vào #/phong mà chưa chỉ phòng nào. */
export function ChonPhongView() {
  const { demo } = useAuth()
  const [ds, setDs] = useState<Q.PhongBan[] | null>(null)
  const [dem, setDem] = useState<Record<string, number>>({})

  useEffect(() => {
    if (demo) return
    Q.layPhongBan().then((p) => setDs(p.filter((x) => x.dang_dung))).catch(() => setDs([]))
    Q.demAgentTheoPhong().then(setDem).catch(() => { /* đếm hỏng thì hiện 0 */ })
  }, [demo])

  if (demo) {
    return <Card><p className="text-[13px] text-zinc-600 dark:text-zinc-300">
      Chế độ demo chưa nối Supabase nên chưa có phòng ban.
    </p></Card>
  }

  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-[17px] font-semibold text-zinc-900 dark:text-zinc-50">
          Dashboard phòng ban
        </h2>
        <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
          Chọn một phòng để xem hiện trạng công việc.
        </p>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {(ds ?? []).map((p) => (
          <a key={p.ma} href={`#/phong/${p.ma}`}
             className="rounded-2xl border border-zinc-200/80 bg-white p-4 transition hover:border-ask-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-ask-500/40">
            <NhanPhong ten={p.ten} mau={p.mau} />
            <div className="mt-2 text-[12.5px] text-zinc-500 dark:text-zinc-400">
              {dem[p.ma] ?? 0} agent
            </div>
            {p.mo_ta && (
              <p className="mt-1 text-[12px] text-zinc-400 dark:text-zinc-500">{p.mo_ta}</p>
            )}
          </a>
        ))}
      </div>
    </div>
  )
}
