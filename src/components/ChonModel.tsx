/**
 * Nút chọn model, đặt cạnh "+ Google Drive" trong ô chat.
 *
 * Danh sách lấy THẬT từ nhà cung cấp, qua hàm agent — vì khoá API nằm trong
 * secret của Supabase, trình duyệt không giữ khoá nên tự hỏi không được.
 *
 * Không tự tải lúc mở trang: mỗi lần hỏi là một lần gọi mạng, mà phần lớn
 * lượt chat không ai đổi model. Bấm nút mới tải, và tải xong thì giữ lại
 * trong phiên.
 *
 * Model KHÔNG hợp để trò chuyện (nhúng văn bản, vẽ ảnh, chép lời nói…) vẫn
 * được liệt kê, chỉ xếp xuống dưới và ghi rõ nó làm việc gì. Giấu đi là tự
 * quyết thay người dùng, mà danh sách model thì đổi liên tục.
 */

import { useState } from 'react'
import * as Q from '../lib/queries'
import { docDanhSachModel, timModel, type ModelThay } from '../lib/agent/locModel'

export function ChonModel({
  chon, doiChon,
}: { chon: string; doiChon: (ma: string) => void }) {
  const [mo, setMo] = useState(false)
  const [ds, setDs] = useState<ModelThay[] | null>(null)
  const [macDinh, setMacDinh] = useState<string | null>(null)
  const [ben, setBen] = useState('')
  const [loi, setLoi] = useState<string | null>(null)
  const [dangTai, setDangTai] = useState(false)
  const [tim, setTim] = useState('')
  const [hienHet, setHienHet] = useState(false)

  async function tai() {
    setDangTai(true); setLoi(null)
    try {
      const r = await Q.layDanhSachModel()
      setBen(r.ben); setMacDinh(r.macDinh)
      const d = docDanhSachModel(r.tho)
      setDs(d)
      if (r.khongLietKeDuoc) setLoi(r.lyDo ?? 'Bên này không liệt kê model được.')
      else if (!d.length) setLoi('Nhà cung cấp trả về danh sách rỗng.')
    } catch (e) {
      setLoi(e instanceof Error ? e.message : String(e))
      setDs(null)
    } finally {
      setDangTai(false)
    }
  }

  function bam() {
    const sapMo = !mo
    setMo(sapMo)
    if (sapMo && ds === null && !dangTai) void tai()
  }

  const loc = ds ? timModel(ds, tim) : []
  const hienThi = hienHet ? loc : loc.filter((m) => m.hopChat)
  const soAn = loc.length - loc.filter((m) => m.hopChat).length

  return (
    <>
      <button
        type="button"
        onClick={bam}
        aria-expanded={mo}
        title={chon ? `Đang ép dùng model ${chon}` : 'Đang dùng model mặc định của hàm agent'}
        className={`rounded-lg border px-2.5 py-1.5 text-[12.5px] transition ${
          chon
            ? 'border-ask-300 bg-ask-50 text-ask-700 dark:border-ask-500/40 dark:bg-ask-950 dark:text-ask-200'
            : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800'
        }`}
      >
        {chon || '+ Model'}
      </button>

      {mo && (
        <div className="mt-2 w-full rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[12.5px] text-zinc-500 dark:text-zinc-400">
              Model mà khoá API đang gán vào app nhìn thấy
              {ben && <> · bên <b>{ben}</b></>}
            </p>
            <button type="button" onClick={() => void tai()} disabled={dangTai}
              className="ml-auto text-[12px] text-zinc-500 underline hover:text-zinc-700 disabled:opacity-40 dark:text-zinc-400">
              {dangTai ? 'Đang hỏi…' : 'Hỏi lại'}
            </button>
          </div>

          {dangTai && <p className="mt-2 text-[13px] text-zinc-400">Đang hỏi nhà cung cấp…</p>}

          {loi && (
            <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-[12.5px] text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
              {loi}
            </p>
          )}

          {ds && ds.length > 0 && (
            <>
              <input
                value={tim}
                onChange={(e) => setTim(e.target.value)}
                placeholder="Tìm model…"
                className="mt-2 w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[13px] dark:border-zinc-700 dark:bg-zinc-900"
              />
              <div className="mt-2 max-h-56 space-y-0.5 overflow-y-auto">
                <button type="button" onClick={() => { doiChon(''); setMo(false) }}
                  className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] hover:bg-zinc-50 dark:hover:bg-zinc-800 ${
                    chon ? '' : 'bg-zinc-50 dark:bg-zinc-800'}`}>
                  <span className="text-zinc-800 dark:text-zinc-100">Mặc định của hàm agent</span>
                  {macDinh && <span className="text-[11.5px] text-zinc-400">{macDinh}</span>}
                </button>
                {hienThi.map((m) => (
                  <button key={m.ma} type="button"
                    onClick={() => { doiChon(m.ma); setMo(false) }}
                    className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] hover:bg-zinc-50 dark:hover:bg-zinc-800 ${
                      chon === m.ma ? 'bg-ask-50 dark:bg-ask-950' : ''}`}>
                    <span className="min-w-0 truncate text-zinc-800 dark:text-zinc-100">{m.ma}</span>
                    {!m.hopChat && (
                      <span className="ml-auto shrink-0 text-[11px] text-amber-700 dark:text-amber-400">
                        {m.viec}
                      </span>
                    )}
                  </button>
                ))}
                {!hienThi.length && (
                  <p className="px-2 py-1.5 text-[13px] text-zinc-500">Không có model nào khớp.</p>
                )}
              </div>
              {soAn > 0 && (
                <button type="button" onClick={() => setHienHet((v) => !v)}
                  className="mt-2 text-[12px] text-zinc-500 underline hover:text-zinc-700 dark:text-zinc-400">
                  {hienHet
                    ? 'Chỉ hiện model trò chuyện'
                    : `Hiện cả ${soAn} model làm việc khác (nhúng, vẽ ảnh, chép lời…)`}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </>
  )
}
