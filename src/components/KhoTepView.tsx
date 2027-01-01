/**
 * Kho tệp theo phòng ban.
 *
 * Màn này chỉ hiện những gì RLS cho phép: nó KHÔNG tự lọc theo phòng của
 * người đăng nhập. Lọc ở giao diện là lớp giả — ai mở công cụ nhà phát triển
 * cũng gọi thẳng được. Chốt thật nằm ở chính sách tep_doc dưới CSDL, và ở
 * chính sách trên chính kho tệp, để người đoán đúng đường dẫn cũng không tải
 * được tệp phòng khác.
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../lib/auth'
import { loiDocDuoc } from '../lib/loiHam'
import * as Q from '../lib/queries'
import { docTep, quaModel } from '../lib/tepDinhKem'
import { Card } from './generated/seodoUi'
import { NhanPhong } from './PhongBanView'

function coChu(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

export function KhoTepView() {
  const { toi, demo } = useAuth()
  const laQuanTri = toi?.vai_tro === 'quan_tri'
  const coTheTai = toi?.vai_tro !== 'chi_xem'

  const [ds, setDs] = useState<Q.Tep[] | null>(null)
  const [phongs, setPhongs] = useState<Q.PhongBan[]>([])
  const [loc, setLoc] = useState('')
  const [phongTai, setPhongTai] = useState('')
  const [loi, setLoi] = useState('')
  const [bao, setBao] = useState('')
  const [dangTai, setDangTai] = useState(false)
  const oTep = useRef<HTMLInputElement>(null)

  const tai = () => {
    Q.layTep().then(setDs).catch((e) => setLoi(loiDocDuoc(e, 'đọc kho tệp')))
    Q.layPhongBan().then(setPhongs).catch(() => { /* lọc trống thì vẫn xem được */ })
  }
  useEffect(() => { if (!demo) tai() }, [demo])
  useEffect(() => {
    // Mặc định tải vào phòng của mình. Quản trị chưa xếp phòng thì phải chọn.
    if (toi?.phong_ban_ma) setPhongTai(toi.phong_ban_ma)
  }, [toi?.phong_ban_ma])

  const hien = useMemo(
    () => (ds ?? []).filter((t) => !loc || t.phong_ban_ma === loc), [ds, loc])

  if (demo) {
    return <Card><p className="text-[13px] text-zinc-600 dark:text-zinc-300">
      Chế độ demo chưa nối Supabase nên chưa có kho tệp.
    </p></Card>
  }

  const chuaXepPhong = !toi?.phong_ban_ma && !laQuanTri

  const chon = async (f: File | null) => {
    if (!f) return
    setLoi(''); setBao(''); setDangTai(true)
    try {
      const phong = phongTai || toi?.phong_ban_ma
      if (!phong) throw new Error('Chọn phòng trước khi tải lên.')

      // Rút nội dung thành chữ NGAY LÚC TẢI LÊN, không để lúc agent chạy.
      // Agent chạy trên máy chủ, không mở được tệp nhị phân; còn ở đây thì
      // đã có sẵn bộ đọc .xlsx/.csv của phần chat, và PDF/ảnh thì nhờ hàm
      // Edge doc-tep rút bằng Gemini.
      let chu: string | null = null
      let viSao = ''
      try { chu = (await docTep(f, Q.rutChuTep)).chu } catch (e) {
        chu = null
        // Nuốt lý do là tai hại với PDF: người ta sẽ tưởng app không biết
        // đọc PDF, trong khi thật ra chỉ là chưa đặt khoá Gemini.
        viSao = quaModel(f.name) ? ` Lý do: ${loiDocDuoc(e, 'rút chữ')}` : ''
      }

      const t = await Q.taiTepLen(f, phong, { chu })
      setBao(t.doc_duoc
        ? `Đã tải "${t.ten}". Agent đọc được nội dung tệp này.`
        : `Đã tải "${t.ten}". Agent KHÔNG đọc được nội dung, nên chỉ dùng `
          + `để lưu trữ.${viSao}`)
      tai()
    } catch (e) { setLoi(loiDocDuoc(e, 'tải tệp lên')) }
    finally { setDangTai(false); if (oTep.current) oTep.current.value = '' }
  }

  const taiVe = async (t: Q.Tep) => {
    setLoi('')
    try { window.open(await Q.linkTaiTep(t.duong_dan), '_blank', 'noopener') }
    catch (e) { setLoi(loiDocDuoc(e, 'lấy link tải tệp')) }
  }

  const xoa = async (t: Q.Tep) => {
    setLoi(''); setBao('')
    try { await Q.xoaTep(t); setBao(`Đã xoá "${t.ten}".`); tai() }
    catch (e) { setLoi(loiDocDuoc(e, 'xoá tệp')) }
  }

  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-[17px] font-semibold text-zinc-900 dark:text-zinc-50">
          Kho tệp
        </h2>
        <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
          Tệp phòng nào tải lên thì chỉ phòng đó thấy. Quản trị thấy hết.
        </p>
      </div>

      {chuaXepPhong && (
        <p role="alert" className="rounded-xl bg-amber-50 px-3 py-2 text-[12.5px] text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
          Tài khoản của bạn chưa được xếp vào phòng ban nào, nên chưa thấy tệp
          nào và chưa tải lên được. Nhờ quản trị xếp phòng ở màn Người dùng.
        </p>
      )}
      {loi && <p role="alert" className="rounded-xl bg-ember-50 px-3 py-2 text-[12.5px] text-ember-700 dark:bg-ember-500/10 dark:text-ember-300">{loi}</p>}
      {bao && <p role="status" className="rounded-xl bg-aqua-50 px-3 py-2 text-[12.5px] text-aqua-700 dark:bg-aqua-500/10 dark:text-aqua-300">{bao}</p>}

      <div className="flex flex-wrap items-end gap-2">
        {laQuanTri && (
          <label className="block">
            <span className="mb-1 block text-[12px] font-medium text-zinc-600 dark:text-zinc-300">Xem phòng</span>
            <select value={loc} onChange={(e) => setLoc(e.target.value)}
              aria-label="Lọc theo phòng"
              className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-[13px] dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100">
              <option value="">Mọi phòng</option>
              {phongs.map((p) => <option key={p.ma} value={p.ma}>{p.ten}</option>)}
            </select>
          </label>
        )}
        {coTheTai && !chuaXepPhong && (
          <>
            {laQuanTri && (
              <label className="block">
                <span className="mb-1 block text-[12px] font-medium text-zinc-600 dark:text-zinc-300">Tải vào phòng</span>
                <select value={phongTai} onChange={(e) => setPhongTai(e.target.value)}
                  aria-label="Tải vào phòng"
                  className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-[13px] dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100">
                  <option value="">— chọn phòng —</option>
                  {phongs.map((p) => <option key={p.ma} value={p.ma}>{p.ten}</option>)}
                </select>
              </label>
            )}
            <input ref={oTep} type="file" aria-label="Chọn tệp để tải lên"
              onChange={(e) => chon(e.target.files?.[0] ?? null)}
              disabled={dangTai}
              className="text-[12.5px] file:mr-2 file:rounded-lg file:border-0 file:bg-ask-600 file:px-3 file:py-1.5 file:text-[12.5px] file:font-medium file:text-white" />
            {dangTai && <span className="text-[12.5px] text-zinc-500">Đang tải…</span>}
          </>
        )}
      </div>

      <Card pad={false} className="overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-zinc-200 text-[12px] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
            <tr>
              <th className="px-3.5 py-2.5 font-medium">Tệp</th>
              <th className="px-3.5 py-2.5 font-medium">Phòng</th>
              <th className="px-3.5 py-2.5 font-medium">Cỡ</th>
              <th className="px-3.5 py-2.5 font-medium">AI đọc được</th>
              <th className="px-3.5 py-2.5 font-medium">Ngày</th>
              <th className="px-3.5 py-2.5" />
            </tr>
          </thead>
          <tbody data-o="ds-tep">
            {hien.map((t) => (
              <tr key={t.id} className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/60">
                <td className="px-3.5 py-2.5 text-zinc-800 dark:text-zinc-100">{t.ten}</td>
                <td className="px-3.5 py-2.5"><NhanPhong ten={phongs.find((p) => p.ma === t.phong_ban_ma)?.ten ?? t.phong_ban_ma}
                    mau={phongs.find((p) => p.ma === t.phong_ban_ma)?.mau ?? 'zinc'} /></td>
                <td className="px-3.5 py-2.5 text-zinc-500">{coChu(t.co_chu)}</td>
                <td className="px-3.5 py-2.5">
                  {t.doc_duoc
                    ? <span className="rounded-md bg-aqua-100 px-1.5 py-0.5 text-[11.5px] font-medium text-aqua-700 dark:bg-aqua-500/15 dark:text-aqua-300">Có</span>
                    : <span className="text-[11.5px] text-zinc-400">chỉ lưu trữ</span>}
                </td>
                <td className="px-3.5 py-2.5 text-[12px] text-zinc-500">
                  {new Date(t.tao_luc).toLocaleDateString('vi-VN')}
                </td>
                <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                  <button type="button" onClick={() => taiVe(t)}
                    aria-label={`Tải về ${t.ten}`}
                    className="rounded-md px-2 py-0.5 text-[12px] text-ask-600 transition hover:bg-ask-50 dark:text-ask-400 dark:hover:bg-ask-500/10">
                    Tải về
                  </button>
                  {coTheTai && (
                    <button type="button" onClick={() => xoa(t)}
                      aria-label={`Xoá ${t.ten}`}
                      className="ml-1 rounded-md px-2 py-0.5 text-[12px] text-ember-600 transition hover:bg-ember-50 dark:text-ember-400 dark:hover:bg-ember-500/10">
                      Xoá
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {hien.length === 0 && (
              <tr><td colSpan={6} className="px-3.5 py-6 text-center text-[13px] text-zinc-500">
                {ds === null ? 'Đang đọc…' : 'Chưa có tệp nào bạn xem được.'}
              </td></tr>
            )}
          </tbody>
        </table>
      </Card>
    </div>
  )
}
