/**
 * Dọn việc — xoá việc theo khoảng thời gian và theo dự án, hoặc xoá nguyên
 * một cụm do AI soạn.
 *
 * Trước màn này app KHÔNG có đường nào xoá việc. Một lượt AI soạn nhầm 70
 * việc thì chỉ còn cách vào thẳng Supabase gõ SQL.
 *
 * Xoá là việc không lùi lại được, nên màn này dựng theo lối XEM TRƯỚC rồi
 * mới xoá: bấm "Xem trước" ra đúng danh sách, đọc xong mới có nút xoá, và
 * nút xoá nói rõ con số. Không có nút nào xoá thẳng từ bộ lọc.
 */

import { useEffect, useMemo, useState } from 'react'
import { quyen, useAuth } from '../lib/auth'
import { useDuAn } from '../hooks/useDuLieu'
import { baoDoi } from '../lib/duLieuDoi'
import * as Q from '../lib/queries'
import { Icon } from './generated/seodoUi'

const NHAN_TRUONG: Record<Q.LocDonViec['truong'], string> = {
  han: 'Hạn chót',
  bat_dau: 'Ngày bắt đầu',
  tao_luc: 'Lúc việc được tạo',
}

function ngay(iso: string | null): string {
  return iso ? iso.slice(0, 10).split('-').reverse().join('/') : '—'
}

function gioPhut(iso: string): string {
  return new Date(iso).toLocaleString('vi-VN',
    { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

export function DonViecView() {
  const { toi } = useAuth()
  const q = quyen(toi?.vai_tro)
  const rDuAn = useDuAn()

  const [duAn, setDuAn] = useState<Q.PhamViDuAn>('tat_ca')
  const [truong, setTruong] = useState<Q.LocDonViec['truong']>('han')
  const [tu, setTu] = useState('')
  const [den, setDen] = useState('')
  const [chiAgent, setChiAgent] = useState(false)
  const [giuViecXong, setGiuViecXong] = useState(true)

  const [xem, setXem] = useState<Q.XemTruocXoa | null>(null)
  const [dangXem, setDangXem] = useState(false)
  const [dangXoa, setDangXoa] = useState(false)
  const [loi, setLoi] = useState('')
  const [bao, setBao] = useState('')

  const [cum, setCum] = useState<Q.CumAgent[] | null>(null)
  const [tab, setTab] = useState<'loc' | 'cum'>('loc')

  const tenDuAn = useMemo(() => {
    const m = new Map<string, string>()
    for (const d of rDuAn.duLieu ?? []) m.set(d.id, d.ten)
    return m
  }, [rDuAn.duLieu])

  useEffect(() => {
    if (tab !== 'cum' || cum) return
    Q.layCumAgent().then(setCum).catch((e) =>
      setLoi(e instanceof Error ? e.message : 'Không đọc được danh sách cụm'))
  }, [tab, cum])

  if (!q.duyetDuoc) {
    return (
      <div className="space-y-3">
        <h2 className="text-[17px] font-semibold text-zinc-900 dark:text-zinc-50">Dọn việc</h2>
        <p className="rounded-xl bg-amber-50 px-3 py-2.5 text-[13px] text-amber-800
          dark:bg-amber-500/10 dark:text-amber-200">
          Chỉ quản trị và quản lý xoá được việc. Tài khoản này chỉ xem và sửa
          việc của mình.
        </p>
      </div>
    )
  }

  async function xemTruoc() {
    setLoi(''); setBao(''); setXem(null); setDangXem(true)
    try {
      setXem(await Q.xemTruocXoa({
        duAn, truong, tu: tu || null, den: den || null, chiAgent, giuViecXong,
      }))
    } catch (e) {
      setLoi(e instanceof Error ? e.message : 'Không xem trước được')
    } finally { setDangXem(false) }
  }

  async function xoa(ids: string[], nhan: string) {
    setLoi(''); setBao(''); setDangXoa(true)
    try {
      const kq = await Q.xoaViec(ids)
      // RLS chặn xoá thì KHÔNG báo lỗi — dòng chỉ vô hình và câu lệnh xoá 0
      // dòng. Nên phải đối chiếu số đã xoá với số đã yêu cầu, không thì màn
      // này báo "đã xoá" trong khi CSDL còn nguyên.
      if (kq.daXoa === 0) {
        setLoi(`Không xoá được việc nào trong ${kq.yeuCau} việc. Cơ sở dữ liệu`
          + ' từ chối: tài khoản này không quản lý dự án đó. Nhờ quản trị'
          + ' thêm bạn vào dự án ở màn Khách hàng.')
      } else if (kq.daXoa < kq.yeuCau) {
        setBao(`Đã xoá ${kq.daXoa}/${kq.yeuCau} việc (${nhan}). ${kq.yeuCau - kq.daXoa}`
          + ' việc còn lại thuộc dự án bạn không quản lý nên cơ sở dữ liệu giữ lại.')
      } else {
        setBao(`Đã xoá ${kq.daXoa} việc (${nhan}).`)
      }
      baoDoi('viec')
      setXem(null); setCum(null)
    } catch (e) {
      setLoi(e instanceof Error ? e.message : 'Không xoá được')
    } finally { setDangXoa(false) }
  }

  const tong = xem ? xem.viec.length + xem.conLay.length : 0

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-[17px] font-semibold text-zinc-900 dark:text-zinc-50">Dọn việc</h2>
        <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
          Xoá việc theo khoảng thời gian và theo dự án, hoặc xoá nguyên một cụm
          do AI soạn. <b>Xoá rồi không lấy lại được</b> — luôn xem trước danh sách.
        </p>
      </div>

      <div className="flex gap-1.5">
        {([['loc', 'Theo thời gian & dự án'], ['cum', 'Theo cụm AI soạn']] as const).map(([k, n]) => (
          <button key={k} onClick={() => { setTab(k); setXem(null); setBao(''); setLoi('') }}
            className={`rounded-full px-3 py-1.5 text-[12.5px] font-medium transition ${
              tab === k ? 'bg-ask-600 text-white'
                : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'}`}>
            {n}
          </button>
        ))}
      </div>

      {loi && (
        <p className="rounded-xl bg-rose-50 px-3 py-2.5 text-[13px] text-rose-700
          dark:bg-rose-500/10 dark:text-rose-300">{loi}</p>
      )}
      {bao && (
        <p className="rounded-xl bg-emerald-50 px-3 py-2.5 text-[13px] text-emerald-800
          dark:bg-emerald-500/10 dark:text-emerald-200">{bao}</p>
      )}

      {tab === 'loc' && (
        <>
          <div className="grid gap-3 rounded-xl border border-zinc-200 p-3.5 sm:grid-cols-2
            dark:border-zinc-800">
            <label className="text-[12.5px] text-zinc-600 dark:text-zinc-300">
              Dự án
              <select value={duAn} onChange={(e) => { setDuAn(e.target.value); setXem(null) }}
                className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5
                  text-[13px] dark:border-zinc-700 dark:bg-zinc-900">
                <option value="tat_ca">Tất cả dự án</option>
                <option value="khong_du_an">Việc chưa gắn dự án</option>
                {(rDuAn.duLieu ?? []).map((d) => (
                  <option key={d.id} value={d.id}>{d.ten}</option>
                ))}
              </select>
            </label>

            <label className="text-[12.5px] text-zinc-600 dark:text-zinc-300">
              Lọc theo
              <select value={truong}
                onChange={(e) => { setTruong(e.target.value as Q.LocDonViec['truong']); setXem(null) }}
                className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5
                  text-[13px] dark:border-zinc-700 dark:bg-zinc-900">
                {(Object.keys(NHAN_TRUONG) as Q.LocDonViec['truong'][]).map((k) => (
                  <option key={k} value={k}>{NHAN_TRUONG[k]}</option>
                ))}
              </select>
            </label>

            <label className="text-[12.5px] text-zinc-600 dark:text-zinc-300">
              Từ ngày
              <input type="date" value={tu} onChange={(e) => { setTu(e.target.value); setXem(null) }}
                className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5
                  text-[13px] dark:border-zinc-700 dark:bg-zinc-900" />
            </label>
            <label className="text-[12.5px] text-zinc-600 dark:text-zinc-300">
              Đến ngày
              <input type="date" value={den} onChange={(e) => { setDen(e.target.value); setXem(null) }}
                className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5
                  text-[13px] dark:border-zinc-700 dark:bg-zinc-900" />
            </label>

            <label className="flex items-center gap-2 text-[12.5px] text-zinc-600 dark:text-zinc-300">
              <input type="checkbox" checked={chiAgent}
                onChange={(e) => { setChiAgent(e.target.checked); setXem(null) }} />
              Chỉ việc do AI tạo
            </label>
            <label className="flex items-center gap-2 text-[12.5px] text-zinc-600 dark:text-zinc-300">
              <input type="checkbox" checked={giuViecXong}
                onChange={(e) => { setGiuViecXong(e.target.checked); setXem(null) }} />
              Giữ lại việc đã xong
            </label>
          </div>

          <button onClick={xemTruoc} disabled={dangXem}
            className="rounded-lg bg-zinc-900 px-3.5 py-2 text-[13px] font-medium text-white
              transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900">
            {dangXem ? 'Đang tìm…' : 'Xem trước danh sách'}
          </button>
        </>
      )}

      {tab === 'cum' && (
        <div className="space-y-2">
          {!cum && <p className="text-[13px] text-zinc-400">Đang tải…</p>}
          {cum && !cum.length && (
            <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
              Chưa có việc nào do AI tạo.
            </p>
          )}
          {cum?.map((c) => (
            <div key={c.tao_luc}
              className="flex items-start gap-3 rounded-xl border border-zinc-200 px-3 py-2.5
                dark:border-zinc-800">
              <div className="min-w-0 flex-1">
                <p className="text-[13px] text-zinc-800 dark:text-zinc-100">
                  {c.soViec} việc · {gioPhut(c.tao_luc)}
                </p>
                <p className="mt-0.5 truncate text-[12px] text-zinc-500 dark:text-zinc-400">
                  {c.duAnIds.map((id) => (id ? tenDuAn.get(id) ?? 'Dự án khác' : 'Chưa gắn dự án'))
                    .join(', ')}
                  {' · '}{c.tenMau.join(' · ')}{c.soViec > 3 ? '…' : ''}
                </p>
              </div>
              <button onClick={() => xoa(c.ids, `cụm ${gioPhut(c.tao_luc)}`)} disabled={dangXoa}
                className="shrink-0 rounded-lg border border-rose-300 px-2.5 py-1.5 text-[12.5px]
                  font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-50
                  dark:border-rose-500/40 dark:text-rose-300 dark:hover:bg-rose-500/10">
                Xoá cụm
              </button>
            </div>
          ))}
        </div>
      )}

      {xem && (
        <div className="space-y-3 rounded-xl border border-zinc-200 p-3.5 dark:border-zinc-800">
          {!tong && (
            <p className="text-[13px] text-zinc-500 dark:text-zinc-400">
              Không có việc nào khớp bộ lọc. Không xoá gì cả.
            </p>
          )}

          {!!xem.viec.length && (
            <>
              <p className="text-[13px] font-medium text-zinc-800 dark:text-zinc-100">
                {xem.viec.length} việc khớp bộ lọc
              </p>
              <ul className="max-h-72 space-y-1 overflow-y-auto">
                {xem.viec.map((v) => (
                  <li key={v.id}
                    className="flex items-center gap-2 rounded-lg bg-zinc-50 px-2.5 py-1.5
                      text-[12.5px] dark:bg-zinc-800/60">
                    <span className="min-w-0 flex-1 truncate text-zinc-700 dark:text-zinc-200">
                      {v.ten}
                    </span>
                    <span className="shrink-0 text-zinc-400">
                      {v.du_an_id ? tenDuAn.get(v.du_an_id) ?? 'dự án khác' : 'chưa gắn dự án'}
                      {' · hạn '}{ngay(v.han)}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}

          {!!xem.conLay.length && (
            <div className="rounded-lg bg-amber-50 px-3 py-2.5 dark:bg-amber-500/10">
              <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-amber-800
                dark:text-amber-200">
                <Icon name="alert" className="h-3.5 w-3.5 shrink-0" />
                {xem.conLay.length} việc con sẽ bị xoá LÂY, dù không khớp bộ lọc
              </p>
              <p className="mt-1 text-[12px] text-amber-700 dark:text-amber-300/90">
                Cơ sở dữ liệu xoá việc con theo việc cha. Những việc này nằm
                ngoài khoảng ngày bạn chọn:
              </p>
              <ul className="mt-1.5 space-y-0.5">
                {xem.conLay.map((v) => (
                  <li key={v.id} className="truncate text-[12px] text-amber-800 dark:text-amber-200">
                    • {v.ten} — hạn {ngay(v.han)}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {!!tong && (
            <button
              onClick={() => xoa([...xem.viec, ...xem.conLay].map((v) => v.id),
                'theo thời gian & dự án')}
              disabled={dangXoa}
              className="rounded-lg bg-rose-600 px-3.5 py-2 text-[13px] font-medium text-white
                transition hover:bg-rose-700 disabled:opacity-50">
              {dangXoa ? 'Đang xoá…' : `Xoá ${tong} việc này`}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
