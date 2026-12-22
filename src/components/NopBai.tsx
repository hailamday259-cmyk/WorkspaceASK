/**
 * Bàn làm việc của một việc: chọn bước chuẩn, lấy lời nhắc dán vào model, nộp
 * sản phẩm vào hàng chờ soi, xem điểm Kaizen chấm lại.
 *
 * Đây là mắt xích thật giữa lịch làm việc và vòng Kaizen. Trước khi có nó,
 * Kaizen chỉ chấm được thứ ai đó nhét tay vào bảng ket_qua_model.
 *
 * Phần "lời nhắc" có nút chép, vì phần lớn việc viết lách của anh em đang làm
 * trong ChatGPT hay Claude ở ngoài app. Chép rồi dán vào đó là dùng được ngay,
 * không phải chờ app tự gọi model.
 */

import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../lib/auth'
import * as Q from '../lib/queries'
import { aiLamDuoc, dungLoiNhacDayDu } from '../lib/loiNhac'
import type { ChuanSkill, BaiHoc, LoiKaizen } from '../lib/database.types'

const MUC: Record<LoiKaizen['muc'], string> = { nang: 'Nặng', vua: 'Vừa', nho: 'Nhỏ' }
const MAU_MUC: Record<LoiKaizen['muc'], string> = {
  nang: 'bg-ember-100 text-ember-800 dark:bg-ember-950 dark:text-ember-200',
  vua: 'bg-gold-100 text-gold-800 dark:bg-gold-950 dark:text-gold-200',
  nho: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
}

/**
 * Tên bên chạy, để màn hình gọi đúng cái vừa chạy. Trước đây chỗ này viết
 * `ben === 'claude' ? 'Claude' : 'OpenAI'`, nên khi công ty nối bộ chạy riêng
 * thì màn hình gọi nó là OpenAI — sai mà không ai biết.
 */
const NHAN_BEN: Record<string, string> = {
  claude: 'Claude', openai: 'OpenAI', bo_chay: 'Bộ chạy riêng',
  ask_chat: 'Dịch vụ chat công ty',
}

export function NopBai({
  viecId, tenViec, chuanBanDau, onDoiChuan,
}: {
  viecId: string
  tenViec: string
  chuanBanDau: string | null
  onDoiChuan?: (ma: string | null) => void
}) {
  const { toi } = useAuth()
  const [chuan, setChuan] = useState<ChuanSkill[]>([])
  const [ma, setMa] = useState<string | null>(chuanBanDau)
  const [chiTiet, setChiTiet] = useState<ChuanSkill | null>(null)
  const [baiHoc, setBaiHoc] = useState<BaiHoc[]>([])
  const [daNop, setDaNop] = useState<Q.KetQuaCoDiem[]>([])
  const [sanPham, setSanPham] = useState('')
  const [ben, setBen] = useState('openai')
  const [moHinh, setMoHinh] = useState('')
  const [dangLam, setDangLam] = useState(false)
  const [bao, setBao] = useState<string | null>(null)
  const [daChep, setDaChep] = useState(false)
  const [mien, setMien] = useState('')
  const [dangChay, setDangChay] = useState(false)

  useEffect(() => {
    Q.layChuan().then(setChuan).catch((e) => setBao(String(e?.message ?? e)))
  }, [])

  useEffect(() => {
    // Không nuốt lỗi ở đây: nếu truy vấn hỏng thì danh sách bài đã nộp rỗng, và
    // người dùng sẽ tưởng là mình chưa nộp gì rồi nộp lại lần nữa.
    Q.layKetQuaTheoViec(viecId)
      .then(setDaNop)
      .catch((e) =>
        setBao(
          'Không đọc được các bài đã nộp cho việc này: ' +
            (e instanceof Error ? e.message : String(e)),
        ),
      )
  }, [viecId])

  useEffect(() => {
    if (!ma) { setChiTiet(null); setBaiHoc([]); return }
    Promise.all([Q.layChuanTheoMa(ma), Q.layBaiHocDangDung(ma)])
      .then(([c, b]) => { setChiTiet(c); setBaiHoc(b) })
      .catch((e) => setBao(String(e?.message ?? e)))
  }, [ma])

  const aiChay = useMemo(() => (chiTiet ? aiLamDuoc(chiTiet.noi_dung) : false), [chiTiet])

  const loiNhac = useMemo(
    () => (chiTiet ? dungLoiNhacDayDu(chiTiet.ten, chiTiet.noi_dung, baiHoc) : ''),
    [chiTiet, baiHoc],
  )

  async function doiChuan(moi: string) {
    const giaTri = moi || null
    setBao(null)
    try {
      await Q.datChuanChoViec(viecId, giaTri)
      setMa(giaTri)
      onDoiChuan?.(giaTri)
    } catch (e) {
      setBao(e instanceof Error ? e.message : 'Không gắn được chuẩn.')
    }
  }

  async function chep() {
    try {
      await navigator.clipboard.writeText(loiNhac)
      setDaChep(true)
      setTimeout(() => setDaChep(false), 2000)
    } catch {
      // Trình duyệt chặn clipboard (http, hoặc chưa cấp quyền). Nói thật thay vì
      // giả vờ đã chép xong — người dùng sẽ dán ra rỗng mà không hiểu vì sao.
      setBao('Trình duyệt không cho chép tự động. Anh bôi đen khối chữ rồi Ctrl+C.')
    }
  }

  async function giaoAI() {
    if (!ma || !mien.trim()) return
    setDangChay(true)
    setBao(null)
    try {
      const r = await Q.giaoChoAI(viecId, mien.trim(), sanPham.trim() || undefined)
      setDaNop(await Q.layKetQuaTheoViec(viecId))
      setBao(
        `${NHAN_BEN[r.ben] ?? r.ben} (${r.mo_hinh}) đã làm xong: ` +
          `tải ${r.so_lan_tai} trang, sản phẩm ${r.dai} ký tự, ` +
          `tốn ${r.ton.vao + r.ton.ra} token. Sản phẩm nằm ngay dưới, ` +
          `chờ Kaizen chấm.`,
      )
      // KHÔNG gọi onDoiChuan ở đây: bước chuẩn không đổi, mà nó làm cha tải lại
      // danh sách việc, panel bị dựng lại và dòng báo "đã làm xong, tải N trang,
      // tốn X token" biến mất trước khi người ta kịp đọc. Danh sách bài đã nộp
      // đã được làm mới ngay trên kia bằng setDaNop.
    } catch (e) {
      setBao(e instanceof Error ? e.message : 'Không chạy được.')
    } finally {
      setDangChay(false)
    }
  }

  async function nop() {
    if (!ma || !sanPham.trim() || !toi) return
    setDangLam(true)
    setBao(null)
    try {
      await Q.nopKetQua({
        chuan_ma: ma,
        ben,
        mo_hinh: moHinh.trim() || null,
        dau_ra: sanPham,
        viec_id: viecId,
        nguoi_tao_id: toi.id,
      })
      setSanPham('')
      setDaNop(await Q.layKetQuaTheoViec(viecId))
      setBao('Đã nộp vào hàng chờ soi. Lần quét tới Kaizen sẽ chấm.')
    } catch (e) {
      setBao(e instanceof Error ? e.message : 'Không nộp được.')
    } finally {
      setDangLam(false)
    }
  }

  return (
    <div className="space-y-4 rounded-xl border border-zinc-200 bg-zinc-50/60 p-4 dark:border-zinc-700 dark:bg-zinc-800/40">
      <div>
        <label className="block text-[12px] font-medium text-zinc-500 dark:text-zinc-400">
          Việc này làm ra sản phẩm của bước nào
        </label>
        <select
          value={ma ?? ''}
          onChange={(e) => void doiChuan(e.target.value)}
          className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-[13px] dark:border-zinc-700 dark:bg-zinc-900"
        >
          <option value="">— chưa gắn bước nào —</option>
          {chuan.map((c) => (
            <option key={c.ma} value={c.ma}>{c.ten}</option>
          ))}
        </select>
        {!ma && (
          <p className="mt-1.5 text-[12px] text-zinc-500 dark:text-zinc-400">
            Chưa gắn bước thì không lấy được tiêu chí đạt, và Kaizen cũng không biết
            lấy chuẩn nào ra chấm.
          </p>
        )}
      </div>

      {ma && loiNhac && (
        <div>
          <div className="flex items-center justify-between">
            <label className="text-[12px] font-medium text-zinc-500 dark:text-zinc-400">
              Dán khối này vào model trước khi làm
            </label>
            <button
              onClick={() => void chep()}
              className="rounded-md border border-zinc-200 px-2 py-1 text-[11.5px] text-zinc-600 hover:bg-white dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-900"
            >
              {daChep ? 'Đã chép' : 'Chép'}
            </button>
          </div>
          <pre className="mt-1 max-h-56 overflow-auto whitespace-pre-wrap rounded-lg border border-zinc-200 bg-white p-3 text-[12px] leading-relaxed dark:border-zinc-700 dark:bg-zinc-900">
            {loiNhac}
          </pre>
          <p className="mt-1.5 text-[12px] text-zinc-500 dark:text-zinc-400">
            {baiHoc.length
              ? `Gồm tiêu chí đạt của bước và ${baiHoc.length} luật đã rút ra từ những lần làm sai trước.`
              : 'Mới có tiêu chí đạt của bước. Chưa luật nào được duyệt cho bước này.'}
          </p>
        </div>
      )}

      {ma && aiChay && (
        <div className="rounded-xl border border-ask-200 bg-ask-50/60 p-3.5 dark:border-ask-900 dark:bg-ask-950/30">
          <p className="text-[13px] font-medium text-ask-900 dark:text-ask-100">
            Để app tự chạy bước này
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-ask-800 dark:text-ask-200">
            Model sẽ tự tải trang thật trong tên miền anh khai, rồi nộp sản phẩm vào
            hàng chờ soi. Nó <span className="font-medium">không</span> có PageSpeed và
            Google Search Console, nên mọi hạng mục dựa vào hai thứ đó sẽ ra «Chưa kiểm
            được» — đó là đúng chuẩn, không phải lỗi.
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <input
              value={mien}
              onChange={(e) => setMien(e.target.value)}
              placeholder="tên miền dự án, ví dụ dugarco.com"
              className="min-w-0 flex-1 rounded-lg border border-ask-200 bg-white px-2.5 py-1.5 text-[12.5px] dark:border-ask-900 dark:bg-zinc-900"
            />
            <button
              onClick={() => void giaoAI()}
              disabled={dangChay || !mien.trim()}
              className="rounded-lg bg-ask-600 px-3 py-1.5 text-[12.5px] font-medium text-white hover:bg-ask-700 disabled:opacity-50"
            >
              {dangChay ? 'Đang chạy…' : 'Giao cho AI chạy'}
            </button>
          </div>
          <p className="mt-1.5 text-[11.5px] text-ask-700 dark:text-ask-300">
            Mỗi lần bấm là một lần tốn token thật. App không tự chạy lại.
          </p>
        </div>
      )}

      {ma && (
        <div>
          <label className="block text-[12px] font-medium text-zinc-500 dark:text-zinc-400">
            {aiChay ? 'Hoặc tự làm rồi nộp vào hàng chờ soi' : 'Nộp sản phẩm vào hàng chờ soi'}
          </label>
          <textarea
            value={sanPham}
            onChange={(e) => setSanPham(e.target.value)}
            rows={5}
            placeholder="Dán sản phẩm model làm ra vào đây (bảng audit, ticket, plan…)."
            className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-2 font-mono text-[12px] dark:border-zinc-700 dark:bg-zinc-900"
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <select
              value={ben}
              onChange={(e) => setBen(e.target.value)}
              className="rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-[12.5px] dark:border-zinc-700 dark:bg-zinc-900"
            >
              <option value="openai">OpenAI</option>
              <option value="claude">Claude</option>
              <option value="bo_chay">Bộ chạy riêng</option>
              <option value="ask_chat">Dịch vụ chat công ty</option>
              <option value="nguoi">Người tự làm</option>
            </select>
            <input
              value={moHinh}
              onChange={(e) => setMoHinh(e.target.value)}
              placeholder="model nào (không bắt buộc)"
              className="min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-[12.5px] dark:border-zinc-700 dark:bg-zinc-900"
            />
            <button
              onClick={() => void nop()}
              disabled={dangLam || !sanPham.trim()}
              className="rounded-lg bg-ask-600 px-3 py-1.5 text-[12.5px] font-medium text-white hover:bg-ask-700 disabled:opacity-50"
            >
              {dangLam ? 'Đang nộp…' : 'Nộp'}
            </button>
          </div>
        </div>
      )}

      {bao && (
        <p className="rounded-lg bg-white px-3 py-2 text-[12.5px] dark:bg-zinc-900">{bao}</p>
      )}

      {daNop.length > 0 && (
        <div>
          <h4 className="text-[12px] font-medium text-zinc-500 dark:text-zinc-400">
            Đã nộp cho việc «{tenViec}»
          </h4>
          <ul className="mt-2 space-y-2">
            {daNop.map((k) => {
              const dg = k.danh_gia_kaizen?.[0]
              return (
                <li key={k.id} className="rounded-lg border border-zinc-200 bg-white p-2.5 dark:border-zinc-700 dark:bg-zinc-900">
                  <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-zinc-400">
                    <span>{new Date(k.tao_luc).toLocaleString('vi-VN')}</span>
                    <span>· {k.ben}{k.mo_hinh ? ` (${k.mo_hinh})` : ''}</span>
                    {dg ? (
                      <span
                        className={`ml-auto rounded px-1.5 py-0.5 ${
                          dg.dat
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                            : 'bg-ember-100 text-ember-800 dark:bg-ember-950 dark:text-ember-200'
                        }`}
                      >
                        {dg.dat ? 'Đạt' : 'Chưa đạt'} · {dg.diem}/100
                      </span>
                    ) : (
                      <span className="ml-auto text-zinc-400">
                        {k.da_soi ? 'Đã soi, chưa có điểm' : 'Chờ soi'}
                      </span>
                    )}
                  </div>
                  {dg?.loi?.length ? (
                    <ul className="mt-2 space-y-1.5">
                      {dg.loi.map((l, i) => (
                        <li key={i} className="text-[12px]">
                          <span className={`mr-1.5 rounded px-1 py-0.5 text-[10.5px] ${MAU_MUC[l.muc]}`}>
                            {MUC[l.muc]}
                          </span>
                          <span className="text-zinc-500 dark:text-zinc-400">«{l.trich}»</span>
                          <span className="block pl-1 text-zinc-600 dark:text-zinc-300">{l.vi_sao}</span>
                          <span className="block pl-1 text-emerald-700 dark:text-emerald-300">
                            Sửa thành: {l.sua_thanh}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
