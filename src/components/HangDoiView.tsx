/**
 * Hàng đợi tự giao việc: xem, duyệt, và bật tắt cửa an toàn.
 *
 * Màn này là chỗ DUY NHẤT trong app mở được cửa cho AI tự tiêu token. Nên nó
 * cố ý không có nút "duyệt tất cả" cho phần bật cờ: bật cờ cho một bước chuẩn
 * nghĩa là mọi việc gắn bước đó từ nay về sau đều tự chạy, không hỏi ai nữa.
 * Duyệt từng việc thì gom được, vì phạm vi chỉ là những việc đang thấy.
 */

import { useEffect, useMemo, useState } from 'react'
import { quyen, useAuth } from '../lib/auth'
import { loiDocDuoc } from '../lib/loiHam'
import * as Q from '../lib/queries'
import { Card, Stat } from './generated/seodoUi'

const NHAN: Record<Q.DongHangDoi['trang_thai'], string> = {
  cho: 'Chờ tới lượt', can_duyet: 'Cần duyệt', dang_chay: 'Đang chạy',
  xong: 'Xong', hong: 'Hỏng',
}
const LOP: Record<Q.DongHangDoi['trang_thai'], string> = {
  cho: 'bg-ask-100 text-ask-700 dark:bg-ask-500/15 dark:text-ask-300',
  can_duyet: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  dang_chay: 'bg-aqua-100 text-aqua-700 dark:bg-aqua-500/15 dark:text-aqua-300',
  xong: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
  hong: 'bg-ember-100 text-ember-700 dark:bg-ember-500/15 dark:text-ember-300',
}

export function HangDoiView() {
  const { toi, demo } = useAuth()
  const q = quyen(toi?.vai_tro)
  const duocDuyet = toi?.vai_tro === 'quan_tri' || toi?.vai_tro === 'quan_ly'

  const [ds, setDs] = useState<Q.DongHangDoi[] | null>(null)
  const [chuan, setChuan] = useState<Awaited<ReturnType<typeof Q.layChuanTuChay>>>([])
  const [chon, setChon] = useState<Set<string>>(new Set())
  const [loi, setLoi] = useState('')
  const [bao, setBao] = useState('')
  const [dangChay, setDangChay] = useState(false)

  const tai = () => {
    Q.layHangDoi().then(setDs).catch((e) => setLoi(loiDocDuoc(e, 'đọc hàng đợi')))
    Q.layChuanTuChay().then(setChuan).catch(() => { /* không đọc được thì phần
      bật cờ trống, phần hàng đợi vẫn xem được */ })
  }
  useEffect(() => { if (!demo) tai() }, [demo])

  const dem = useMemo(() => {
    const d = { cho: 0, can_duyet: 0, dang_chay: 0, xong: 0, hong: 0 }
    for (const x of ds ?? []) d[x.trang_thai]++
    return d
  }, [ds])

  if (demo) {
    return <Card><p className="text-[13px] text-zinc-600 dark:text-zinc-300">
      Chế độ demo chưa nối Supabase nên chưa có hàng đợi.
    </p></Card>
  }

  const lam = async (viec: () => Promise<string>) => {
    setLoi(''); setBao('')
    try { setBao(await viec()); setChon(new Set()); tai() }
    catch (e) { setLoi(loiDocDuoc(e, 'thao tác trên hàng đợi')) }
  }

  const chayTay = async () => {
    setDangChay(true); setLoi(''); setBao('')
    try {
      const r = await Q.chayHangDoi()
      setBao(
        r.dung_vi
          ? `Dừng: ${r.loi ?? r.dung_vi}`
          : `Xếp thêm ${r.da_xep} việc, chạy ${r.da_chay} việc`
            + (r.hong ? `, hỏng ${r.hong}` : '') + '.')
      tai()
    } catch (e) { setLoi(loiDocDuoc(e, 'chạy hàng đợi')) }
    finally { setDangChay(false) }
  }

  const doiCo = async (ma: string, bat: boolean) => {
    setLoi(''); setBao('')
    try {
      await Q.datTuChay(ma, bat)
      setBao(bat
        ? `Đã BẬT tự chạy cho "${ma}". Từ giờ mọi việc gắn bước này tự chạy, không hỏi ai.`
        : `Đã tắt tự chạy cho "${ma}".`)
      tai()
    } catch (e) { setLoi(loiDocDuoc(e, 'đổi cờ tự chạy')) }
  }

  const tick = (id: string) => setChon((s) => {
    const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n
  })

  const soBat = chuan.filter((c) => c.tu_chay_duoc).length

  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-[17px] font-semibold text-zinc-900 dark:text-zinc-50">
          Hàng đợi agent
        </h2>
        <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
          Việc tự tìm agent qua bước chuẩn của nó. Chỉ bước đã bật cờ mới tự
          chạy; còn lại nằm chờ người duyệt.
        </p>
      </div>

      {loi && <p role="alert" className="rounded-xl bg-ember-50 px-3 py-2 text-[12.5px] text-ember-700 dark:bg-ember-500/10 dark:text-ember-300">{loi}</p>}
      {bao && <p role="status" className="rounded-xl bg-aqua-50 px-3 py-2 text-[12.5px] text-aqua-700 dark:bg-aqua-500/10 dark:text-aqua-300">{bao}</p>}

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Stat label="Cần duyệt" value={dem.can_duyet} hint="chờ người cho phép" />
        <Stat label="Chờ tới lượt" value={dem.cho} hint="đã được phép, sắp chạy" />
        <Stat label="Hỏng" value={dem.hong} hint="thử 3 lần không được"
              tone={dem.hong > 0 ? 'ember' : undefined} />
        <Stat label="Xong" value={dem.xong} />
      </div>

      {duocDuyet && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={chayTay} disabled={dangChay}
            className="rounded-lg bg-ask-600 px-3 py-1.5 text-[12.5px] font-medium text-white transition hover:bg-ask-700 disabled:opacity-50">
            {dangChay ? 'Đang chạy…' : 'Chạy một lượt ngay'}
          </button>
          <button type="button" disabled={chon.size === 0}
            onClick={() => lam(async () =>
              `Đã duyệt ${await Q.duyetChoChay([...chon])} việc cho chạy.`)}
            className="rounded-lg border border-zinc-300 px-3 py-1.5 text-[12.5px] font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-600 dark:text-zinc-200 dark:hover:bg-zinc-800">
            Duyệt {chon.size > 0 ? `${chon.size} việc` : 'việc đã chọn'}
          </button>
          <button type="button" disabled={chon.size === 0}
            onClick={() => lam(async () =>
              `Đã bỏ ${await Q.boKhoiHangDoi([...chon])} việc khỏi hàng đợi. Việc vẫn còn.`)}
            className="rounded-lg border border-zinc-300 px-3 py-1.5 text-[12.5px] text-zinc-600 transition hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-800">
            Bỏ khỏi hàng đợi
          </button>
        </div>
      )}

      <Card pad={false} className="overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-zinc-200 text-[12px] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
            <tr>
              {duocDuyet && <th className="w-8 px-3.5 py-2.5" />}
              <th className="px-3.5 py-2.5 font-medium">Việc</th>
              <th className="px-3.5 py-2.5 font-medium">Agent</th>
              <th className="px-3.5 py-2.5 font-medium">Trạng thái</th>
              <th className="px-3.5 py-2.5 font-medium">Ghi chú</th>
            </tr>
          </thead>
          <tbody data-o="ds-hang-doi">
            {(ds ?? []).map((d) => (
              <tr key={d.id} className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/60">
                {duocDuyet && (
                  <td className="px-3.5 py-2.5">
                    <input type="checkbox" checked={chon.has(d.id)}
                      onChange={() => tick(d.id)}
                      aria-label={`Chọn ${d.viec?.ten ?? d.viec_id}`}
                      className="h-3.5 w-3.5 rounded border-zinc-300 dark:border-zinc-600" />
                  </td>
                )}
                <td className="px-3.5 py-2.5 text-zinc-800 dark:text-zinc-100">
                  {d.viec?.ten ?? <span className="text-zinc-400">việc đã xoá</span>}
                </td>
                <td className="px-3.5 py-2.5">
                  <code className="font-mono text-[11.5px] text-zinc-500">{d.agent_ma}</code>
                </td>
                <td className="px-3.5 py-2.5">
                  <span className={`rounded-md px-1.5 py-0.5 text-[11.5px] font-medium ${LOP[d.trang_thai]}`}>
                    {NHAN[d.trang_thai]}
                  </span>
                  {d.lan_thu > 0 && (
                    <span className="ml-1.5 text-[11.5px] text-zinc-400">thử {d.lan_thu} lần</span>
                  )}
                </td>
                <td className="max-w-[340px] px-3.5 py-2.5 text-[12px] text-zinc-500 dark:text-zinc-400">
                  {d.loi ?? '—'}
                </td>
              </tr>
            ))}
            {ds?.length === 0 && (
              <tr><td colSpan={duocDuyet ? 5 : 4} className="px-3.5 py-6 text-center text-[13px] text-zinc-500">
                Hàng đợi đang trống. Bấm “Chạy một lượt ngay” để xếp việc vào.
              </td></tr>
            )}
          </tbody>
        </table>
      </Card>

      {q.laQuanTri && (
        <Card>
          <div className="text-[13px] font-semibold text-zinc-800 dark:text-zinc-100">
            Cửa an toàn: bước nào được tự chạy
          </div>
          <p className="mt-1 text-[12px] text-amber-700 dark:text-amber-400">
            Bật một bước ở đây nghĩa là <b>mọi việc gắn bước đó từ nay về sau</b> sẽ
            tự chạy, không hỏi ai nữa. Đang bật {soBat} / {chuan.length} bước.
          </p>
          <ul className="mt-2.5 divide-y divide-zinc-100 dark:divide-zinc-800/60">
            {chuan.map((c) => (
              <li key={c.ma} className="flex items-center justify-between gap-3 py-1.5">
                <div className="min-w-0">
                  <div className="truncate text-[12.5px] text-zinc-700 dark:text-zinc-200">{c.ten}</div>
                  <code className="font-mono text-[11px] text-zinc-400">
                    {c.ma}{c.agent_ma ? ` → ${c.agent_ma}` : ' → chưa gắn agent'}
                  </code>
                </div>
                <button type="button"
                  onClick={() => doiCo(c.ma, !c.tu_chay_duoc)}
                  aria-label={`Bật tắt tự chạy cho ${c.ma}`}
                  className={`shrink-0 rounded-md px-2 py-0.5 text-[12px] font-medium transition ${
                    c.tu_chay_duoc
                      ? 'bg-ask-100 text-ask-700 dark:bg-ask-500/15 dark:text-ask-300'
                      : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
                  }`}>
                  {c.tu_chay_duoc ? 'Tự chạy' : 'Chờ duyệt'}
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {!duocDuyet && (
        <p className="text-[12px] text-zinc-400 dark:text-zinc-500">
          Chỉ quản trị hoặc quản lý mới duyệt được hàng đợi.
        </p>
      )}
    </div>
  )
}
