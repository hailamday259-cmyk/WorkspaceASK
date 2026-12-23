/**
 * Nhập skill vào kho: thả tệp .md, hoặc dán thẳng nội dung.
 *
 * Trước đây kho skill chỉ nạp được bằng `npm run nap-chuan` dưới máy lập
 * trình. Người làm nghề viết skill thì không có chỗ nào để đưa nó vào app.
 *
 * Nhập lại cùng một mã là CẬP NHẬT bản cũ, không đẻ bản thứ hai — sửa tệp
 * skill rồi nhập lại là chuyện thường, mà hai bản cùng mã thì không ai biết
 * bản nào đang có hiệu lực. Màn hình nói rõ điều đó TRƯỚC khi bấm lưu.
 */

import { useRef, useState } from 'react'
import { docSkillMd, type SkillDoc } from '../lib/docSkillMd'
import * as Q from '../lib/queries'
import { quyen, useAuth } from '../lib/auth'

export function NhapSkill({ daCo }: { daCo: string[] }) {
  const { toi } = useAuth()
  const oTep = useRef<HTMLInputElement>(null)
  const [mo, setMo] = useState(false)
  const [tho, setTho] = useState('')
  const [tenTep, setTenTep] = useState('')
  const [xem, setXem] = useState<SkillDoc | null>(null)
  const [loi, setLoi] = useState<string | null>(null)
  const [xong, setXong] = useState<string | null>(null)
  const [dangLuu, setDangLuu] = useState(false)

  // quyen() chỉ để ẩn nút cho đỡ rối. Thứ CHẶN thật là RLS trên chuan_skill:
  // chỉ quản trị và quản lý ghi được. Ẩn nút không phải là bảo vệ.
  const duocNhap = quyen(toi?.vai_tro).duyetDuoc

  function doc(ten: string, chu: string) {
    setTenTep(ten); setTho(chu); setXong(null)
    const kq = docSkillMd(ten, chu)
    if ('loi' in kq) { setLoi(kq.loi); setXem(null); return }
    setLoi(null); setXem(kq)
  }

  async function nhanTep(ds: FileList | null) {
    const f = ds?.[0]
    if (!f) return
    if (f.size > 2 * 1024 * 1024) { setLoi('Tệp quá 2 MB.'); return }
    doc(f.name, await f.text())
  }

  async function luu() {
    if (!xem) return
    setDangLuu(true); setLoi(null)
    try {
      await Q.luuChuan(xem)
      setXong(`Đã lưu skill «${xem.ten}».`)
      setXem(null); setTho(''); setTenTep('')
    } catch (e) {
      setLoi(e instanceof Error ? e.message : 'Không lưu được skill.')
    } finally {
      setDangLuu(false)
    }
  }

  if (!duocNhap) return null

  return (
    <section aria-label="Nhập skill" className="mb-4">
      <button
        type="button"
        onClick={() => setMo((v) => !v)}
        aria-expanded={mo}
        className="rounded-lg bg-ask-600 px-3.5 py-2 text-[13px] font-medium text-white transition hover:bg-ask-700"
      >
        {mo ? 'Đóng' : '+ Nhập skill'}
      </button>

      {mo && (
        <div className="mt-3 rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800">
          <p className="text-[13px] text-zinc-600 dark:text-zinc-300">
            Thả tệp <code>.md</code> hoặc dán nội dung skill. Nhập lại cùng một mã
            là <b>cập nhật</b> skill cũ, không tạo thêm bản mới.
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input ref={oTep} type="file" accept=".md,.markdown,.txt" hidden
              onChange={(e) => { void nhanTep(e.target.files); e.target.value = '' }} />
            <button type="button" onClick={() => oTep.current?.click()}
              className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[12.5px] text-zinc-600 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800">
              Chọn tệp .md
            </button>
            {tenTep && <span className="text-[12.5px] text-zinc-500">{tenTep}</span>}
          </div>

          <textarea
            value={tho}
            onChange={(e) => doc(tenTep || 'skill.md', e.target.value)}
            rows={8}
            placeholder={'---\nten: Tên skill\nma: ma-skill\nagent: technical-seo\n---\n\n## Bước 1\n…'}
            className="mt-3 w-full rounded-xl border border-zinc-200 px-3 py-2 font-mono text-[12.5px] dark:border-zinc-700 dark:bg-zinc-900"
          />

          {loi && (
            <p className="mt-2 rounded-xl bg-rose-50 px-3 py-2 text-[13px] text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              {loi}
            </p>
          )}
          {xong && (
            <p className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-[13px] text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
              {xong}
            </p>
          )}

          {xem && (
            <div className="mt-3 rounded-xl bg-zinc-50 p-3 text-[13px] dark:bg-zinc-800/60">
              <p><b>Tên:</b> {xem.ten}</p>
              <p><b>Mã:</b> <code>{xem.ma}</code>{' '}
                {daCo.includes(xem.ma) && (
                  <span className="text-amber-700 dark:text-amber-400">
                    — mã này đã có, lưu là GHI ĐÈ bản cũ
                  </span>
                )}
              </p>
              <p><b>Agent:</b> {xem.agent_ma ?? 'chưa gán'}</p>
              <p><b>Nội dung:</b> {xem.noi_dung.length.toLocaleString('vi-VN')} ký tự</p>
              <button type="button" onClick={() => void luu()} disabled={dangLuu}
                className="mt-2 rounded-lg bg-ask-600 px-3.5 py-2 text-[13px] font-medium text-white transition enabled:hover:bg-ask-700 disabled:opacity-40">
                {dangLuu ? 'Đang lưu…' : daCo.includes(xem.ma) ? 'Ghi đè skill' : 'Lưu skill'}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
