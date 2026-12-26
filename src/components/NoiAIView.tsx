/**
 * Màn "Máy agent": ô nhập nơi nối AI, và nút thử kết nối thật.
 *
 * KHÔNG lưu gì vào CSDL, cố ý. Hàm Edge đọc cấu hình từ Supabase secrets —
 * chỗ duy nhất trình duyệt không với tới. Lưu khoá vào một bảng thì AI CÓ
 * CHẠY, nên nhìn như làm đúng; nhưng bảng nào trình duyệt đọc được thì khoá
 * cũng theo về máy từng người. Mà lưu cả ĐỊA CHỈ vào bảng cũng vô ích: hàm
 * Edge không đọc bảng đó, nên lưu xong là tưởng đã nối mà thật ra chưa.
 *
 * Nên ô ở đây dựng sẵn lệnh để dán, và nút Thử kết nối gọi thật hàm agent rồi
 * nói đúng nó trả về gì.
 */

import { useState } from 'react'
import { quyen, useAuth } from '../lib/auth'
import { hieuCau } from '../lib/agent/chay'
import {
  cheKhoa, lenhDatSecret, maDuAn, NHAN_NHA, soatNoi, TRONG,
  type CauHinhNoi, type NhaCungCap,
} from '../lib/noiAI'
import { Card, Icon, PageHead } from './generated/seodoUi'

/** PHẢI khai ngoài thân component: khai trong thì gõ một ký tự là mất nét. */
function O({
  nhanO, gt, dat, loi, ...r
}: {
  nhanO: string
  gt: string
  dat: (v: string) => void
  loi?: string
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12.5px] font-medium text-zinc-600 dark:text-zinc-300">
        {nhanO}
      </span>
      <input
        {...r}
        value={gt}
        onChange={(e) => dat(e.target.value)}
        aria-label={nhanO}
        className={`w-full rounded-lg border px-3 py-2 text-[13.5px] outline-none transition
          focus:ring-2 focus:ring-ask-100 dark:bg-zinc-900
          ${loi ? 'border-rose-300 dark:border-rose-500/50'
                : 'border-zinc-200 focus:border-ask-400 dark:border-zinc-700'}`}
      />
      {loi && <span className="mt-1 block text-[12px] text-rose-600 dark:text-rose-400">{loi}</span>}
    </label>
  )
}

import { ghiNhanHong, ghiNhanNoi } from '../lib/trangThaiAgent'
import { KiemRobotDrive } from './KiemRobotDrive'

export function NoiAIView() {
  const { toi } = useAuth()
  const [c, setC] = useState<CauHinhNoi>(TRONG)
  const [daGui, setDaGui] = useState(false)
  const [dangThu, setDangThu] = useState(false)
  const [ketQua, setKetQua] = useState<{ xong: boolean; cau: string } | null>(null)
  const [daChep, setDaChep] = useState(false)

  const sua = (k: keyof CauHinhNoi) => (v: string) =>
    setC((x) => ({ ...x, [k]: v }))
  const loi = soatNoi(c)
  const loiCua = (t: string) => (daGui ? loi.find((l) => l.truong === t)?.cau : undefined)
  const laQuanTri = quyen(toi?.vai_tro).laQuanTri

  // App biết nó đang gọi dự án Supabase nào, nên ghim luôn mọi lệnh vào dự án
  // đó. Deploy nhầm dự án là lỗi im lặng nhất: lệnh báo thành công, mà app vẫn
  // không thấy hàm đâu.
  const ma = maDuAn(import.meta.env.VITE_SUPABASE_URL as string | undefined)
  const lenhHien = lenhDatSecret(c, false, ma).join('\n')
  const lenhThat = lenhDatSecret(c, true, ma).join('\n')

  async function chep() {
    if (loi.length) { setDaGui(true); return }
    try {
      await navigator.clipboard.writeText(lenhThat)
      setDaChep(true)
      setTimeout(() => setDaChep(false), 2500)
    } catch {
      setDaChep(false)
    }
  }

  /** Gọi THẬT hàm agent, rồi nói đúng nó trả về gì. */
  async function thu() {
    setDangThu(true)
    setKetQua(null)
    try {
      const r = await hieuCau('tạo 1 việc thử tên là kiểm tra kết nối')
      // Mốc là toiModel: hàm agent CÓ trả lời hay không. Model trả lời mà
      // không rút ra ý định nào thì nguon lui về 'luat', nhưng đường dây vẫn
      // thông — lấy nguon làm mốc là báo "chưa nối" trong khi đã nối.
      if (!r.toiModel) {
        const vi = r.canhBao ?? 'Câu không tới được hàm agent.'
        ghiNhanHong(vi)
        setKetQua({ xong: false, cau: vi })
      } else {
        ghiNhanNoi(r.moHinh ?? null)
        setKetQua({
          xong: true,
          cau: r.canhBao
            ? `Nối được, nhưng model chưa hiểu câu thử: ${r.canhBao}`
            : `Nối được. Model trả lời: “${r.tomTat}”`,
        })
      }
    } catch (e) {
      const chu = e instanceof Error ? e.message : String(e)
      ghiNhanHong(chu)
      setKetQua({ xong: false, cau: chu })
    } finally {
      setDangThu(false)
    }
  }

  return (
    <div>
      <PageHead
        title="Máy agent & tài khoản AI"
        sub="Khai nơi nối AI, dựng sẵn lệnh để dán, rồi bấm thử xem có thông không."
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="space-y-4">
          <div>
            <h3 className="text-[14px] font-semibold text-zinc-900 dark:text-zinc-50">
              Nối AI
            </h3>
            <p className="mt-1 text-[12.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
              Chọn bên chạy model, điền khoá hoặc địa chỉ. Phần mềm dựng sẵn lệnh
              bên dưới cho bạn dán vào cửa sổ dòng lệnh.
            </p>
          </div>

          <label className="block">
            <span className="mb-1 block text-[12.5px] font-medium text-zinc-600 dark:text-zinc-300">
              Bên chạy model
            </span>
            <select
              aria-label="Bên chạy model"
              value={c.nha}
              onChange={(e) => setC((x) => ({ ...x, nha: e.target.value as NhaCungCap }))}
              className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-[13.5px] outline-none focus:border-ask-400 dark:border-zinc-700 dark:bg-zinc-900"
            >
              {(Object.keys(NHAN_NHA) as NhaCungCap[]).map((n) => (
                <option key={n} value={n}>{NHAN_NHA[n]}</option>
              ))}
            </select>
          </label>

          {c.nha !== 'ask_chat' && (
            <O
              nhanO="Khoá API"
              type="password"
              autoComplete="off"
              placeholder={c.nha === 'claude' ? 'sk-ant-api03-…'
                : c.nha === 'gemini' ? 'AIza…' : 'sk-proj-…'}
              gt={c.khoa}
              dat={sua('khoa')}
              loi={loiCua('khoa')}
            />
          )}

          {c.nha === 'gemini' && (
            <>
              <O
                nhanO="Model — để trống thì dùng gemini-2.5-flash"
                placeholder="gemini-2.5-flash"
                gt={c.moHinh}
                dat={sua('moHinh')}
              />
              <p className="text-[12px] text-zinc-500 dark:text-zinc-400">
                Lấy khoá ở Google AI Studio. Khoá tạo từ Google Cloud Console thì
                dự án phải bật sẵn Generative Language API, không thì gọi vào báo 403.
              </p>
            </>
          )}

          {c.nha === 'openai' && (
            <>
              <O
                nhanO="Model — để trống thì dùng gpt-4o-mini"
                placeholder="gpt-4o-mini"
                gt={c.moHinh}
                dat={sua('moHinh')}
              />
              <O
                nhanO="Địa chỉ riêng (Azure OpenAI hoặc cổng công ty) — không bắt buộc"
                placeholder="https://…"
                gt={c.gocRieng}
                dat={sua('gocRieng')}
                loi={loiCua('gocRieng')}
              />
            </>
          )}

          {c.nha === 'ask_chat' && (
            <>
              <O
                nhanO="Địa chỉ dịch vụ chat"
                placeholder="https://…up.railway.app"
                gt={c.chatUrl}
                dat={sua('chatUrl')}
                loi={loiCua('chatUrl')}
              />
              <O
                nhanO="Mật khẩu ứng dụng"
                type="password"
                autoComplete="off"
                gt={c.chatMatKhau}
                dat={sua('chatMatKhau')}
                loi={loiCua('chatMatKhau')}
              />
            </>
          )}

          <O
            nhanO="Địa chỉ bộ chạy việc (webhook) — không bắt buộc"
            placeholder="https://…up.railway.app"
            gt={c.boChayUrl}
            dat={sua('boChayUrl')}
            loi={loiCua('boChayUrl')}
          />

          {/* Nói thẳng chỗ khoá đi về đâu. Người dùng có quyền biết trước khi gõ. */}
          <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-[12px] leading-relaxed text-amber-900 dark:bg-amber-500/10 dark:text-amber-300">
            <b>Khoá không được lưu ở đâu cả.</b> Nó chỉ nằm trong ô này cho tới khi
            bạn đóng tab, và đi vào lệnh bên cạnh để bạn dán. Lưu khoá vào cơ sở dữ
            liệu thì AI vẫn chạy, nên nhìn như làm đúng — nhưng bảng nào trình duyệt
            đọc được thì khoá cũng theo về máy từng người trong công ty.
          </p>
        </Card>

        <Card>
          <KiemRobotDrive />
        </Card>

        <Card className="space-y-4">
          <div>
            <h3 className="text-[14px] font-semibold text-zinc-900 dark:text-zinc-50">
              Lệnh để dán
            </h3>
            <p className="mt-1 text-[12.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
              Mở cửa sổ dòng lệnh <b>ở thư mục chứa repo</b> rồi dán. Khoá hiện dưới
              đây bị che — bấm Chép mới lấy bản thật.
            </p>
          </div>

          <pre className="overflow-x-auto rounded-lg bg-zinc-900 px-3 py-3 text-[12px] leading-relaxed text-zinc-100">
            {lenhHien}
          </pre>

          {ma ? (
            <p className="text-[12px] text-zinc-500 dark:text-zinc-400">
              Lệnh đã ghim vào dự án <code>{ma}</code> — đúng dự án app này đang
              gọi, nên không deploy nhầm sang dự án khác được.
            </p>
          ) : (
            /* Không moi được mã thì nói ra, chứ đừng im lặng bỏ cờ ghim: im
               lặng thì người dùng tưởng đã ghim rồi. */
            <p className="text-[12px] text-amber-700 dark:text-amber-400">
              Chưa đọc được mã dự án từ địa chỉ Supabase, nên lệnh không ghim dự
              án. Kiểm xem máy đang nối đúng dự án chưa:{" "}
              <code>npx supabase projects list</code>.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void chep()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-ask-600 px-3.5 py-2 text-[13px] font-medium text-white transition hover:bg-ask-700"
            >
              <Icon name="book" className="h-3.5 w-3.5" />
              {daChep ? 'Đã chép' : 'Chép lệnh thật'}
            </button>
            <button
              type="button"
              onClick={() => void thu()}
              disabled={dangThu}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3.5 py-2 text-[13px] font-medium text-zinc-700 transition enabled:hover:border-zinc-300 disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-200"
            >
              {dangThu ? 'Đang thử…' : 'Thử kết nối'}
            </button>
          </div>

          {daGui && loi.length > 0 && (
            <p className="text-[12.5px] text-rose-600 dark:text-rose-400">
              Còn {loi.length} ô chưa đúng, sửa xong mới chép được.
            </p>
          )}

          {/* Nút này gọi THẬT hàm agent chứ không kiểm hình thức chuỗi khoá.
              Kiểm hình thức thì khoá sai vẫn "đạt", đến lúc dùng mới hỏng. */}
          {ketQua && (
            <div
              role="status"
              className={`rounded-lg px-3 py-2.5 text-[12.5px] leading-relaxed ${
                ketQua.xong
                  ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300'
                  : 'bg-rose-50 text-rose-800 dark:bg-rose-500/10 dark:text-rose-300'
              }`}
            >
              {ketQua.cau}
            </div>
          )}

          {!laQuanTri && (
            <p className="text-[12px] text-zinc-500 dark:text-zinc-400">
              Chỉ quản trị mới chạy được các lệnh này trên Supabase của công ty.
            </p>
          )}
        </Card>
      </div>

      {c.khoa.trim() !== '' && (
        <p className="mt-4 text-[12px] text-zinc-500 dark:text-zinc-400">
          Khoá đang gõ: <code>{cheKhoa(c.khoa)}</code> — chưa gửi đi đâu.
        </p>
      )}
    </div>
  )
}
