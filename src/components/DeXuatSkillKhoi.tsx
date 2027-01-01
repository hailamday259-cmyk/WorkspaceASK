/**
 * Duyệt đề xuất sửa văn skill.
 *
 * Màn này là chỗ DUY NHẤT văn skill đổi được vì Kaizen. Hàm kaizen chỉ ghi đề
 * xuất; không có đường nào cho AI tự áp, và cố ý không có ô "tự duyệt" như
 * bài học — văn skill quyết định mọi lần chạy về sau.
 *
 * Hiện khác biệt theo DÒNG chứ không đưa hai khối chữ cạnh nhau: một bước
 * chuẩn dài vài trăm dòng mà bắt người ta tự dò thì họ sẽ bấm duyệt cho xong.
 */

import { useEffect, useState } from 'react'
import { quyen, useAuth } from '../lib/auth'
import { loiDocDuoc } from '../lib/loiHam'
import * as Q from '../lib/queries'
import { demSo, soVan } from '../lib/soVan'

const NHAN: Record<Q.DeXuatSkill['trang_thai'], string> = {
  cho_duyet: 'Chờ duyệt', da_ap: 'Đã áp', tu_choi: 'Đã từ chối',
}
const LOP: Record<Q.DeXuatSkill['trang_thai'], string> = {
  cho_duyet: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  da_ap: 'bg-aqua-100 text-aqua-700 dark:bg-aqua-500/15 dark:text-aqua-300',
  tu_choi: 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400',
}

function BangSo({ cu, moi }: { cu: string; moi: string }) {
  const ds = soVan(cu, moi)
  const d = demSo(ds)
  return (
    <div>
      <div className="mb-1.5 text-[11.5px] text-zinc-500">
        <span className="text-aqua-700 dark:text-aqua-400">+{d.them} dòng</span>
        {' · '}
        <span className="text-ember-700 dark:text-ember-400">−{d.bo} dòng</span>
        {' · '}{d.giu} dòng giữ nguyên
      </div>
      <pre data-o="bang-so" className="max-h-[420px] overflow-auto rounded-xl border border-zinc-200 bg-zinc-50 p-2.5 text-[11.5px] leading-[1.55] dark:border-zinc-800 dark:bg-zinc-950">
        {ds.map((x, i) => (
          <div key={i} className={
            x.loai === 'them'
              ? 'bg-aqua-100/70 text-aqua-900 dark:bg-aqua-500/15 dark:text-aqua-200'
              : x.loai === 'bo'
                ? 'bg-ember-100/70 text-ember-900 line-through dark:bg-ember-500/15 dark:text-ember-200'
                : 'text-zinc-500 dark:text-zinc-400'
          }>
            <span className="select-none pr-1.5 opacity-50">
              {x.loai === 'them' ? '+' : x.loai === 'bo' ? '−' : ' '}
            </span>
            {x.chu || '\u00a0'}
          </div>
        ))}
      </pre>
    </div>
  )
}

export function DeXuatSkillKhoi({ demo }: { demo: boolean }) {
  const { toi } = useAuth()
  const q = quyen(toi?.vai_tro)
  const [ds, setDs] = useState<Q.DeXuatSkill[] | null>(null)
  const [mo, setMo] = useState<string | null>(null)
  const [hoc, setHoc] = useState<Record<string, string[]>>({})
  const [coTuChoi, setCoTuChoi] = useState<string | null>(null)
  const [lyDo, setLyDo] = useState('')
  const [loi, setLoi] = useState('')
  const [bao, setBao] = useState('')
  const [dangLam, setDangLam] = useState(false)

  const tai = () => {
    Q.layDeXuatSkill().then(setDs)
      .catch((e) => setLoi(loiDocDuoc(e, 'đọc đề xuất sửa skill')))
  }
  useEffect(() => { if (!demo) tai() }, [demo])

  const xem = async (d: Q.DeXuatSkill) => {
    setMo(mo === d.id ? null : d.id)
    if (hoc[d.id] || d.bai_hoc_ids.length === 0) return
    try {
      const bh = await Q.layBaiHocTheoId(d.bai_hoc_ids)
      setHoc((c) => ({ ...c, [d.id]: bh.map((b) => b.noi_dung) }))
    } catch { /* không đọc được bài học thì vẫn duyệt được phần văn */ }
  }

  const ap = async (d: Q.DeXuatSkill) => {
    setLoi(''); setBao(''); setDangLam(true)
    try {
      const pb = await Q.apDeXuatSkill(d.id)
      setBao(`Đã áp vào "${d.chuan?.ten ?? d.chuan_ma}", giờ là phiên bản ${pb}.`)
      setMo(null); tai()
    } catch (e) { setLoi(loiDocDuoc(e, 'áp đề xuất')) }
    finally { setDangLam(false) }
  }

  const tuChoi = async (d: Q.DeXuatSkill) => {
    setLoi(''); setBao(''); setDangLam(true)
    try {
      await Q.tuChoiDeXuatSkill(d.id, lyDo.trim() || 'Không ghi lý do.')
      setBao('Đã từ chối. Lý do sẽ được đưa vào lượt quét sau để AI không đề xuất lại.')
      setCoTuChoi(null); setLyDo(''); setMo(null); tai()
    } catch (e) { setLoi(loiDocDuoc(e, 'từ chối đề xuất')) }
    finally { setDangLam(false) }
  }

  if (demo) return null

  const cho = (ds ?? []).filter((d) => d.trang_thai === 'cho_duyet')

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <h3 className="text-[13.5px] font-semibold">
        Đề xuất sửa văn skill
        {cho.length > 0 && (
          <span className="ml-2 rounded-md bg-amber-100 px-1.5 py-0.5 text-[11.5px] font-medium text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
            {cho.length} chờ duyệt
          </span>
        )}
      </h3>
      <p className="mt-1 text-[12px] text-zinc-500 dark:text-zinc-400">
        AI chỉ đề xuất, không bao giờ tự sửa. Áp hay không là quyết định của
        quản trị — và không có ô “tự duyệt” cho mục này.
      </p>

      {loi && <p role="alert" className="mt-2 rounded-xl bg-ember-50 px-3 py-2 text-[12.5px] text-ember-700 dark:bg-ember-500/10 dark:text-ember-300">{loi}</p>}
      {bao && <p role="status" className="mt-2 rounded-xl bg-aqua-50 px-3 py-2 text-[12.5px] text-aqua-700 dark:bg-aqua-500/10 dark:text-aqua-300">{bao}</p>}

      {ds?.length === 0 && (
        <p className="mt-2 text-[12.5px] text-zinc-400">
          Chưa có đề xuất nào. Kaizen chỉ đề xuất khi một bước chuẩn đã tích đủ
          bài học đang dùng.
        </p>
      )}

      <ul className="mt-2.5 space-y-2" data-o="ds-de-xuat">
        {(ds ?? []).map((d) => (
          <li key={d.id} className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${LOP[d.trang_thai]}`}>
                {NHAN[d.trang_thai]}
              </span>
              <span className="text-[13px] font-medium text-zinc-800 dark:text-zinc-100">
                {d.chuan?.ten ?? d.chuan_ma}
              </span>
              <code className="font-mono text-[11px] text-zinc-400">{d.chuan_ma}</code>
              <span className="ml-auto text-[11.5px] text-zinc-400">
                {new Date(d.tao_luc).toLocaleDateString('vi-VN')}
              </span>
              <button type="button" onClick={() => void xem(d)}
                aria-label={`Xem khác biệt của ${d.chuan_ma}`}
                className="rounded-md px-2 py-0.5 text-[12px] text-ask-600 transition hover:bg-ask-50 dark:text-ask-400 dark:hover:bg-ask-500/10">
                {mo === d.id ? 'Thu lại' : 'Xem khác biệt'}
              </button>
            </div>

            <p className="mt-1.5 text-[12.5px] text-zinc-600 dark:text-zinc-300">{d.ly_do}</p>
            {d.ly_do_tu_choi && (
              <p className="mt-1 text-[12px] text-zinc-500">
                Lý do từ chối: {d.ly_do_tu_choi}
              </p>
            )}

            {mo === d.id && (
              <div className="mt-2.5 space-y-2.5">
                {(hoc[d.id] ?? []).length > 0 && (
                  <div>
                    <div className="mb-1 text-[11.5px] font-medium text-zinc-500">
                      Bài học dẫn tới đề xuất này
                    </div>
                    <ul className="list-disc space-y-0.5 pl-4 text-[12px] text-zinc-600 dark:text-zinc-300">
                      {hoc[d.id].map((h, i) => <li key={i}>{h}</li>)}
                    </ul>
                  </div>
                )}
                <BangSo cu={d.van_cu} moi={d.van_moi} />

                {d.trang_thai === 'cho_duyet' && q.laQuanTri && (
                  coTuChoi === d.id ? (
                    <div className="flex flex-wrap items-end gap-2">
                      <label className="block grow">
                        <span className="mb-1 block text-[11.5px] text-zinc-500">
                          Vì sao không áp? Lượt quét sau sẽ đọc câu này.
                        </span>
                        <input value={lyDo} onChange={(e) => setLyDo(e.target.value)}
                          aria-label={`Lý do từ chối ${d.chuan_ma}`}
                          placeholder="Bản mới bỏ mất luật cấm bịa số liệu."
                          className="w-full rounded-lg border border-zinc-300 px-3 py-1.5 text-[12.5px] dark:border-zinc-600 dark:bg-zinc-800" />
                      </label>
                      <button type="button" onClick={() => void tuChoi(d)} disabled={dangLam}
                        className="rounded-lg bg-ember-600 px-3 py-1.5 text-[12.5px] font-medium text-white disabled:opacity-50">
                        Xác nhận từ chối
                      </button>
                      <button type="button" onClick={() => setCoTuChoi(null)}
                        className="rounded-lg px-2 py-1.5 text-[12.5px] text-zinc-500">
                        Thôi
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <button type="button" onClick={() => void ap(d)} disabled={dangLam}
                        aria-label={`Áp đề xuất ${d.chuan_ma}`}
                        className="rounded-lg bg-ask-600 px-3 py-1.5 text-[12.5px] font-medium text-white transition hover:bg-ask-700 disabled:opacity-50">
                        Áp vào bước chuẩn
                      </button>
                      <button type="button" onClick={() => { setCoTuChoi(d.id); setLyDo('') }}
                        aria-label={`Từ chối đề xuất ${d.chuan_ma}`}
                        className="rounded-lg border border-zinc-300 px-3 py-1.5 text-[12.5px] text-zinc-600 transition hover:bg-zinc-50 dark:border-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-800">
                        Từ chối
                      </button>
                    </div>
                  )
                )}
                {d.trang_thai === 'cho_duyet' && !q.laQuanTri && (
                  <p className="text-[12px] text-zinc-400">
                    Chỉ quản trị mới duyệt được đề xuất sửa skill.
                  </p>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
