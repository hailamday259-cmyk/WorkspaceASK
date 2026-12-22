/**
 * Chat với agent, nối dữ liệu thật.
 *
 * Luồng một lượt: gõ câu → hiểu → dựng việc và chạy thử lịch → NGƯỜI XÁC
 * NHẬN → ghi việc và gửi đề xuất → quản lý duyệt thì lịch mới đổi.
 *
 * Hai chốt chặn, cố ý: agent không tự ghi khi chưa ai gật, và việc có ghi rồi
 * thì lịch vẫn phải qua người duyệt.
 */

import { useEffect, useRef, useState } from 'react'
import { quyen, useAuth } from '../lib/auth'
import {
  chayYDinh, ganVaoLich, hieuCau,
  type GiaoAiCanChay, type KetQuaChay,
} from '../lib/agent/chay'
import * as Q from '../lib/queries'
import type { KetQuaChayViec } from '../lib/queries'
import { NHAN_CANH_BAO } from '../lib/lapLich'
import { nhanNgay } from '../lib/ngay'
import { Icon } from './generated/seodoUi'

type Luot =
  | { ai: 'nguoi'; chu: string }
  | {
      ai: 'agent'
      chu: string
      kq?: KetQuaChay
      xong?: string
      loi?: boolean
      /** Kết quả model chạy, kèm tiến trình từng bước. */
      chay?: Record<string, KetQuaChayViec>
      /** Việc nào đang chạy, để khoá nút và hiện dòng đang chạy. */
      dangChayViec?: string | null
      /** Lỗi khi chạy từng việc, hiện tại chỗ việc đó chứ không nhảy xuống cuối. */
      loiChay?: Record<string, string>
    }

const NHAN_BEN: Record<string, string> = {
  claude: 'Claude', openai: 'OpenAI', bo_chay: 'Bộ chạy riêng',
  ask_chat: 'Dịch vụ chat công ty',
}

const GOI_Y = [
  'viết 3 bài cho dự án A trước thứ 6',
  'audit technical cho dự án B, 8 giờ',
  'cho AI chạy việc audit technical trên vi-du.com',
  'xếp lại lịch tuần này',
  'tôi xin nghỉ thứ 5',
]

export function ChatAgentView() {
  const { toi } = useAuth()
  const { chiXem } = quyen(toi?.vai_tro)
  const [luot, setLuot] = useState<Luot[]>([])
  const [nhap, setNhap] = useState('')
  const [dangChay, setDangChay] = useState(false)
  const [dangGhi, setDangGhi] = useState<number | null>(null)
  const cuoi = useRef<HTMLDivElement>(null)

  useEffect(() => {
    cuoi.current?.scrollIntoView({ behavior: 'smooth' })
  }, [luot, dangChay])

  async function gui(cauVao?: string) {
    const cau = (cauVao ?? nhap).trim()
    if (!cau || !toi || dangChay) return
    setNhap('')
    setLuot((x) => [...x, { ai: 'nguoi', chu: cau }])
    setDangChay(true)
    try {
      const hieu = await hieuCau(cau)
      const kq = await chayYDinh(hieu, toi.id)
      setLuot((x) => [...x, { ai: 'agent', chu: kq.tomTat, kq }])
    } catch (e) {
      setLuot((x) => [
        ...x,
        { ai: 'agent', chu: e instanceof Error ? e.message : 'Có lỗi xảy ra.', loi: true },
      ])
    } finally {
      setDangChay(false)
    }
  }

  /**
   * Giao một việc cho model chạy thật. Tốn token và mở mạng ra ngoài, nên chỉ
   * chạy khi người dùng bấm — câu chat không bao giờ tự kích hoạt.
   */
  async function giaoAI(i: number, g: GiaoAiCanChay) {
    if (!g.canChay || !g.tenMien) return
    setLuot((x) =>
      x.map((y, j) =>
        j === i && y.ai === 'agent' ? { ...y, dangChayViec: g.viecId } : y,
      ),
    )
    try {
      const kq = await Q.giaoChoAI(g.viecId, g.tenMien)
      setLuot((x) =>
        x.map((y, j) =>
          j === i && y.ai === 'agent'
            ? { ...y, dangChayViec: null, chay: { ...(y.chay ?? {}), [g.viecId]: kq } }
            : y,
        ),
      )
    } catch (e) {
      const m = e instanceof Error ? e.message : 'Model chạy không thành công.'
      setLuot((x) =>
        x.map((y, j) =>
          j === i && y.ai === 'agent'
            ? { ...y, dangChayViec: null, loiChay: { ...(y.loiChay ?? {}), [g.viecId]: m } }
            : y,
        ),
      )
    }
  }

  async function xacNhan(i: number) {
    const l = luot[i]
    if (l.ai !== 'agent' || !l.kq || !toi) return
    setDangGhi(i)
    try {
      const bao = await ganVaoLich(l.kq, toi.id)
      setLuot((x) => x.map((y, j) => (j === i ? { ...y, xong: bao } : y)))
    } catch (e) {
      setLuot((x) => [
        ...x,
        { ai: 'agent', chu: e instanceof Error ? e.message : 'Ghi không thành công.', loi: true },
      ])
    } finally {
      setDangGhi(null)
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pb-4">
        {luot.length === 0 && (
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="text-[15px] font-semibold">Nói việc cần làm, bằng tiếng Việt bình thường</h2>
            <p className="mt-1.5 text-[13px] text-zinc-600 dark:text-zinc-300">
              Agent hiểu câu, dựng việc, chạy thử lịch rồi đưa bạn xem. Không có gì
              được ghi khi bạn chưa bấm xác nhận, và lịch chỉ đổi sau khi quản lý duyệt.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {GOI_Y.map((g) => (
                <button
                  key={g}
                  onClick={() => void gui(g)}
                  className="rounded-full border border-zinc-200 px-3 py-1.5 text-[12.5px] text-zinc-600 transition hover:border-ask-400 hover:text-ask-700 dark:border-zinc-700 dark:text-zinc-300"
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        )}

        {luot.map((l, i) =>
          l.ai === 'nguoi' ? (
            <div key={i} className="flex justify-end">
              <div className="max-w-[80%] rounded-2xl rounded-br-sm bg-ask-600 px-4 py-2.5 text-[13.5px] text-white">
                {l.chu}
              </div>
            </div>
          ) : (
            <TraLoi
              key={i}
              luot={l}
              dangGhi={dangGhi === i}
              xacNhan={() => void xacNhan(i)}
              giaoAI={(g) => void giaoAI(i, g)}
              chiXem={chiXem}
            />
          ),
        )}

        {dangChay && (
          <div className="flex items-center gap-2 text-[13px] text-zinc-500">
            <span className="h-2 w-2 animate-pulse rounded-full bg-ask-500" />
            Đang đọc câu và chạy thử lịch…
          </div>
        )}
        <div ref={cuoi} />
      </div>

      <footer className="border-t border-zinc-200 pt-3 dark:border-zinc-800">
        <textarea
          value={nhap}
          onChange={(e) => setNhap(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              void gui()
            }
          }}
          rows={2}
          placeholder="Ví dụ: viết 3 bài cho dự án A trước thứ 6"
          className="w-full resize-none rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-[13.5px] outline-none transition focus:border-ask-400 focus:ring-2 focus:ring-ask-100 dark:border-zinc-700 dark:bg-zinc-900"
        />
        <div className="mt-2 flex items-center">
          <p className="text-[11.5px] text-zinc-400">
            Agent không tự ghi gì. Bạn xác nhận, rồi quản lý duyệt.
          </p>
          <button
            onClick={() => void gui()}
            disabled={!nhap.trim() || dangChay}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-ask-600 px-3.5 py-2 text-[13px] font-medium text-white transition enabled:hover:bg-ask-700 disabled:opacity-40"
          >
            <Icon name="send" className="h-3.5 w-3.5" /> Gửi
          </button>
        </div>
      </footer>
    </div>
  )
}

function TraLoi({
  luot,
  dangGhi,
  xacNhan,
  giaoAI,
  chiXem,
}: {
  luot: Extract<Luot, { ai: 'agent' }>
  dangGhi: boolean
  xacNhan: () => void
  giaoAI: (g: GiaoAiCanChay) => void
  chiXem: boolean
}) {
  const kq = luot.kq
  return (
    <div className="max-w-[90%] space-y-3">
      <div
        className={`rounded-2xl rounded-bl-sm border px-4 py-3 text-[13.5px] ${
          luot.loi
            ? 'border-ember-200 bg-ember-50 text-ember-900 dark:border-ember-900 dark:bg-ember-950/40 dark:text-ember-200'
            : 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900'
        }`}
      >
        <p>{luot.chu}</p>

        {kq && (
          <p className="mt-1.5 text-[11.5px] text-zinc-400">
            {kq.nguon === 'llm'
              ? `Hiểu bằng ${NHAN_BEN[kq.ben ?? ''] ?? 'mô hình'}`
              : 'Hiểu bằng bộ luật'}
          </p>
        )}

        {kq?.canhBao && (
          <p className="mt-2 rounded-lg bg-gold-50 px-3 py-2 text-[12px] text-gold-900 dark:bg-gold-950/30 dark:text-gold-200">
            {kq.canhBao}
          </p>
        )}

        {kq?.hoiLai.map((h, i) => (
          <p
            key={i}
            className="mt-2 rounded-lg bg-zinc-50 px-3 py-2 text-[12.5px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
          >
            {h}
          </p>
        ))}
      </div>

      {kq?.giaoAi.map((g) => (
        <GiaoViecChoAI
          key={g.viecId}
          g={g}
          kq={luot.chay?.[g.viecId]}
          loi={luot.loiChay?.[g.viecId]}
          dangChay={luot.dangChayViec === g.viecId}
          chiXem={chiXem}
          chay={() => giaoAI(g)}
        />
      ))}

      {kq && (kq.viecMoi.length > 0 || kq.baoNghi.length > 0 || kq.lichThu) && (
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          {kq.viecMoi.length > 0 && (
            <>
              <h3 className="text-[12.5px] font-semibold text-zinc-700 dark:text-zinc-200">
                Việc sẽ tạo ({kq.viecMoi.length})
              </h3>
              <ul className="mt-2 space-y-1">
                {kq.viecMoi.map((v, i) => (
                  <li key={i} className="flex items-baseline gap-2 text-[12.5px]">
                    <span>{v.ten}</span>
                    <span className="text-zinc-400">{v.gio_uoc}h</span>
                    {v.han && <span className="text-zinc-400">hạn {nhanNgay(v.han)}</span>}
                  </li>
                ))}
              </ul>
            </>
          )}

          {kq.baoNghi.map((n, i) => (
            <p key={i} className="text-[12.5px]">
              Ghi nghỉ {nhanNgay(n.tu_ngay)}
              {n.den_ngay !== n.tu_ngay && ` → ${nhanNgay(n.den_ngay)}`}
            </p>
          ))}

          {kq.lichThu && kq.lichThu.canhBao.length > 0 && (
            <ul className="mt-3 space-y-1 rounded-xl bg-gold-50 p-3 dark:bg-gold-950/30">
              {kq.lichThu.canhBao.slice(0, 5).map((c, i) => (
                <li key={i} className="text-[12px] text-gold-900 dark:text-gold-200">
                  <span className="font-medium">{NHAN_CANH_BAO[c.loai] ?? c.loai}:</span>{' '}
                  {c.thong_diep}
                </li>
              ))}
            </ul>
          )}

          {luot.xong ? (
            <p className="mt-3 rounded-lg bg-ask-50 px-3 py-2 text-[12.5px] text-ask-800 dark:bg-ask-950 dark:text-ask-200">
              {luot.xong}
            </p>
          ) : (
            <button
              onClick={xacNhan}
              disabled={dangGhi}
              className="mt-3 rounded-lg bg-ask-600 px-3.5 py-2 text-[13px] font-medium text-white transition hover:bg-ask-700 disabled:opacity-50"
            >
              {dangGhi ? 'Đang ghi…' : 'Xác nhận và gửi duyệt'}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * Tên công cụ cho người đọc. Có cả tên kiểu Anh vì bộ chạy riêng không do app
 * này viết và thường đặt tên theo tiếng Anh; tên lạ thì hiện nguyên, đừng đoán.
 */
const NHAN_CONG_CU: Record<string, string> = {
  tai_trang: 'Mở trang',
  bon_bien_the: 'Thử 4 biến thể địa chỉ',
  robots_sitemap: 'Đọc robots.txt và sitemap.xml',
  fetch_page: 'Mở trang',
  fetch: 'Mở trang',
  get_page: 'Mở trang',
  robots_txt: 'Đọc robots.txt',
  sitemap: 'Đọc sitemap.xml',
  web_search: 'Tìm trên web',
  search: 'Tìm kiếm',
  // Không phải công cụ: là trạng thái của model. Gọi đúng tên để không ai
  // đọc nhầm thành đã kiểm website.
  trang_thai_model: 'Trạng thái model',
}

/**
 * Khối giao một việc cho model, và hiện lại tiến trình nó đã chạy.
 *
 * Vì sao phải hiện tiến trình: model viết ra một bản audit nhìn rất chắc chắn,
 * nhưng nếu nó không mở được trang nào thì bản đó là suy đoán. Người đọc phải
 * thấy được nó đã tra những gì mới biết có tin được hay không.
 */
function GiaoViecChoAI({
  g,
  kq,
  loi,
  dangChay,
  chiXem,
  chay,
}: {
  g: GiaoAiCanChay
  kq?: KetQuaChayViec
  loi?: string
  dangChay: boolean
  chiXem: boolean
  chay: () => void
}) {
  const buoc = kq?.tien_trinh ?? []
  const soHong = buoc.filter((b) => b.hong).length
  // Bước nào là tra cứu thật (mở trang, tìm kiếm), bước nào chỉ là trạng thái của
  // model. Chỉ bước tra cứu mới là bằng chứng.
  const soBuocTra = buoc.filter((b) => b.cong_cu !== 'trang_thai_model').length

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <h3 className="text-[12.5px] font-semibold text-zinc-700 dark:text-zinc-200">
        Giao cho AI làm
      </h3>
      <p className="mt-1 text-[13px] text-zinc-800 dark:text-zinc-100">{g.tenViec}</p>
      <p className="text-[12px] text-zinc-400">
        {g.chuanMa ? `bước ${g.chuanMa}` : 'chưa gắn bước'}
        {g.tenMien && ` · ${g.tenMien}`}
      </p>

      {g.vuong && (
        <p className="mt-2 rounded-lg bg-gold-50 px-3 py-2 text-[12.5px] text-gold-900 dark:bg-gold-950/30 dark:text-gold-200">
          {g.vuong}
        </p>
      )}

      {!kq && g.canChay && chiXem && (
        // Chặn thật nằm ở hàm lam-viec, chỗ này chỉ để khỏi hiện một cái nút
        // bấm vào là báo lỗi.
        <p className="mt-2 rounded-lg bg-zinc-50 px-3 py-2 text-[12.5px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
          Tài khoản chỉ xem không giao việc cho AI được. Nhờ quản lý hoặc người
          được giao việc này bấm chạy.
        </p>
      )}

      {!kq && g.canChay && !chiXem && (
        <>
          <p className="mt-2 text-[11.5px] text-zinc-400">
            Model sẽ mở trang thật trên {g.tenMien} và tốn token. Sản phẩm nộp vào
            việc, chờ Kaizen chấm — không tự đổi trạng thái việc.
          </p>
          <button
            onClick={chay}
            disabled={dangChay}
            className="mt-2.5 rounded-lg bg-ask-600 px-3.5 py-2 text-[13px] font-medium text-white transition hover:bg-ask-700 disabled:opacity-50"
          >
            {dangChay ? 'Model đang chạy…' : 'Cho AI làm'}
          </button>
        </>
      )}

      {dangChay && (
        <p className="mt-2 flex items-center gap-2 text-[12.5px] text-zinc-500">
          <span className="h-2 w-2 animate-pulse rounded-full bg-ask-500" />
          Đang mở trang và đối chiếu chuẩn. Việc này có thể mất một phút.
        </p>
      )}

      {loi && (
        <p className="mt-2 rounded-lg bg-ember-50 px-3 py-2 text-[12.5px] text-ember-900 dark:bg-ember-950/40 dark:text-ember-200">
          {loi}
        </p>
      )}

      {kq && (
        <div className="mt-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
          <p className="text-[12.5px] text-zinc-700 dark:text-zinc-200">
            {NHAN_BEN[kq.ben] ?? kq.ben} ({kq.mo_hinh}) đã làm xong: tải{' '}
            {kq.so_lan_tai} trang, sản phẩm {kq.dai.toLocaleString('vi-VN')} ký tự,
            tốn {(kq.ton.vao + kq.ton.ra).toLocaleString('vi-VN')} token.
          </p>

          {soBuocTra === 0 && (
            // Đây là đúng trường hợp trong ảnh chụp người dùng gửi: model trả lời
            // mà không tra gì. Nói thẳng ra, đừng để nó trông như đã kiểm.
            //
            // Đếm bước TRA CỨU, không đếm tổng số bước: dịch vụ chat công ty luôn
            // trả về vài bước "trạng thái model" (đã nhận / đang nghĩ / xong), nên
            // nếu đếm tổng thì đúng ca cần cảnh báo nhất lại không cảnh báo.
            <p className="mt-2 rounded-lg bg-gold-50 px-3 py-2 text-[12.5px] text-gold-900 dark:bg-gold-950/30 dark:text-gold-200">
              Model không mở trang nào. Sản phẩm dưới đây là suy đoán, chưa có bằng
              chứng từ website.
            </p>
          )}
          {buoc.length > 0 && (
            <>
              <p className="mt-2.5 text-[12px] font-semibold text-zinc-600 dark:text-zinc-300">
                Tiến trình · {buoc.length} bước
                {soHong > 0 && <span className="text-ember-600"> · {soHong} bước hỏng</span>}
              </p>
              <ol className="mt-1.5 space-y-1">
                {buoc.map((b, i) => (
                  <li key={i} className="flex gap-2 text-[12px]">
                    <span className="w-4 shrink-0 tabular-nums text-zinc-400">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={
                          b.hong
                            ? 'font-medium text-ember-700 dark:text-ember-300'
                            : 'font-medium text-zinc-700 dark:text-zinc-200'
                        }
                      >
                        {NHAN_CONG_CU[b.cong_cu] ?? b.cong_cu}
                      </span>
                      {typeof b.tham_so.url === 'string' && (
                        <span className="ml-1.5 break-all text-zinc-400">{b.tham_so.url}</span>
                      )}
                      <span className="ml-1.5 text-zinc-500 dark:text-zinc-400">
                        — {b.tom_tat}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums text-zinc-400">{b.giay}s</span>
                  </li>
                ))}
              </ol>
            </>
          )}

          {kq.san_pham && (
            <details className="mt-3">
              <summary className="cursor-pointer text-[12.5px] font-medium text-ask-700 dark:text-ask-300">
                Xem sản phẩm model nộp
              </summary>
              <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap rounded-xl bg-zinc-50 p-3 text-[12px] leading-relaxed text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                {kq.san_pham}
              </pre>
            </details>
          )}
        </div>
      )}
    </div>
  )
}
