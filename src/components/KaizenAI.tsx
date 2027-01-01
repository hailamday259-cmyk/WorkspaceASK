/**
 * Kaizen AI: xem Claude soi sản phẩm model, duyệt bài học, bật tắt vòng lặp.
 *
 * Nói thẳng ngay trên màn hình, vì rất dễ hiểu nhầm: KHÔNG có trọng số mô
 * hình nào bị đổi ở đây. Bài học là CHỮ, được dán vào prompt mọi lần sau.
 * Nhờ thế mới nhìn thấy được, sửa được, bỏ được — và dùng được cho cả OpenAI
 * lẫn Claude.
 */

import { useMemo, useState } from 'react'
import { useAuth, quyen } from '../lib/auth'
import { useQuery } from '../hooks/useQuery'
import * as Q from '../lib/queries'
import type { BaiHoc } from '../lib/database.types'
import { DeXuatSkillKhoi } from './DeXuatSkillKhoi'
import { DangTai, Loi } from './TrangThai'

const NHAN_QUET: Record<string, string> = {
  dang_chay: 'Đang chạy', xong: 'Xong', loi: 'Hỏng', bo_qua: 'Bỏ qua',
}
const MAU_QUET: Record<string, string> = {
  dang_chay: 'bg-ask-100 text-ask-800 dark:bg-ask-950 dark:text-ask-200',
  xong: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
  loi: 'bg-ember-100 text-ember-800 dark:bg-ember-950 dark:text-ember-200',
  bo_qua: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
}

export function KaizenAIView() {
  const { demo, toi } = useAuth()
  const q = quyen(toi?.vai_tro)
  const [lan, setLan] = useState(0)
  const [dangChay, setDangChay] = useState(false)
  const [bao, setBao] = useState<string | null>(null)

  const rCaiDat = useQuery(() => Q.layCaiDat(), [lan], !demo)
  const rBaiHoc = useQuery(() => Q.layBaiHoc(), [lan], !demo)
  const rQuet = useQuery(() => Q.layLanQuet(10), [lan], !demo)
  const rChuan = useQuery(() => Q.layChuan(), [lan], !demo)

  const cd = rCaiDat.duLieu
  const baiHoc = useMemo(() => rBaiHoc.duLieu ?? [], [rBaiHoc.duLieu])
  const cho = baiHoc.filter((b) => b.trang_thai === 'cho_duyet')
  const dung = baiHoc.filter((b) => b.trang_thai === 'dang_dung')
  const bo = baiHoc.filter((b) => b.trang_thai === 'bo')

  async function doi(va: Record<string, unknown>) {
    if (!cd) return
    setBao(null)
    try {
      await Q.datCaiDat(cd.id, va)
      setLan((x) => x + 1)
    } catch (e) {
      setBao(e instanceof Error ? e.message : 'Không đổi được cài đặt.')
    }
  }

  async function duyet(b: BaiHoc, tt: BaiHoc['trang_thai']) {
    if (!toi) return
    setBao(null)
    try {
      await Q.datTrangThaiBaiHoc(b.id, tt, toi.id)
      setLan((x) => x + 1)
    } catch (e) {
      setBao(e instanceof Error ? e.message : 'Không đổi được bài học.')
    }
  }

  async function quet() {
    setDangChay(true); setBao(null)
    try {
      const r = await Q.quetNgay()
      setBao(
        r.bo_qua
          ? `Bỏ qua: ${r.ly_do}`
          : `Xong: soi ${r.so_ket_qua ?? 0} bài, ${r.so_dat ?? 0} đạt, ` +
            `${r.so_bai_hoc_moi ?? 0} bài học mới.`,
      )
      setLan((x) => x + 1)
    } catch (e) {
      setBao(e instanceof Error ? e.message : 'Quét hỏng.')
    } finally {
      setDangChay(false)
    }
  }

  if (demo) {
    return (
      <div>
        <p className="text-[13px] text-zinc-600 dark:text-zinc-300">
          Kaizen AI cần dữ liệu thật từ Supabase.
        </p>
      </div>
    )
  }
  const loi = rCaiDat.loi || rBaiHoc.loi || rQuet.loi || rChuan.loi
  if (loi) return <Loi loi={loi} />
  // Chỉ hiện spinner ở LẦN TẢI ĐẦU. Mỗi lần tick ô hay duyệt bài học đều nạp
  // lại dữ liệu; nếu thay cả màn bằng spinner thì giao diện nháy một cái và
  // nuốt luôn thông báo kết quả vừa hiện ra.
  if (!cd && (rCaiDat.dangTai || rBaiHoc.dangTai)) return <DangTai />

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-[15px] font-semibold">Vòng lặp Kaizen</h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-300">
          Claude đọc sản phẩm do model viết ra, so với chuẩn của công ty, rút ra luật
          ngắn. Người duyệt. Luật được dán vào prompt mọi lần sau, cho{' '}
          <span className="font-medium">bất kỳ model nào</span>.
        </p>
        <p className="mt-2 rounded-lg bg-zinc-50 px-3 py-2 text-[12.5px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
          <span className="font-medium">Không phải train lại mô hình.</span> Không ai
          đụng được vào trọng số của OpenAI hay Anthropic. Bài học chỉ là chữ thêm vào
          prompt — nhờ thế mới nhìn thấy được, sửa được và bỏ được bất cứ lúc nào.
        </p>

        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-zinc-200 p-3.5 dark:border-zinc-700">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4"
            checked={cd?.cho_phep_train ?? false}
            disabled={!q.laQuanTri}
            onChange={(e) => void doi({ cho_phep_train: e.target.checked })}
          />
          <span>
            <span className="block text-[13.5px] font-medium">Cho phép AI training Model</span>
            <span className="mt-0.5 block text-[12px] text-zinc-500 dark:text-zinc-400">
              Tắt thì lần quét theo lịch vẫn chạy nhưng không làm gì, và ghi lại là đã
              bỏ qua. Luật đang dùng vẫn giữ nguyên.
            </span>
          </span>
        </label>

        <label className="mt-2 flex cursor-pointer items-start gap-3 rounded-xl border border-gold-200 bg-gold-50 p-3.5 dark:border-gold-900 dark:bg-gold-950/30">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4"
            checked={cd?.tu_duyet_bai_hoc ?? false}
            disabled={!q.laQuanTri}
            onChange={(e) => void doi({ tu_duyet_bai_hoc: e.target.checked })}
          />
          <span>
            <span className="block text-[13.5px] font-medium text-gold-900 dark:text-gold-200">
              Tự duyệt bài học, không cần người xem
            </span>
            <span className="mt-0.5 block text-[12px] text-gold-800 dark:text-gold-300">
              Nên để tắt. Bật lên là AI tự viết luật cho chính nó rồi dùng ngay — một
              luật rút sai sẽ lái toàn bộ bài viết đi sai mà không ai kịp thấy.
            </span>
          </span>
        </label>

        {!q.laQuanTri && (
          <p className="mt-2 text-[12px] text-zinc-400">
            Chỉ quản trị đổi được hai ô này.
          </p>
        )}

        {q.laQuanTri && (
          <button
            onClick={() => void quet()}
            disabled={dangChay}
            className="mt-4 rounded-lg bg-ask-600 px-3.5 py-2 text-[13px] font-medium text-white transition hover:bg-ask-700 disabled:opacity-50"
          >
            {dangChay ? 'Đang quét…' : 'Quét ngay'}
          </button>
        )}
        {bao && (
          <p className="mt-3 rounded-lg bg-zinc-50 px-3 py-2 text-[12.5px] dark:bg-zinc-800">
            {bao}
          </p>
        )}
      </div>

      {(rChuan.duLieu ?? []).length === 0 && (
        <div className="rounded-xl border border-gold-200 bg-gold-50 p-4 text-[13px] text-gold-900 dark:border-gold-900 dark:bg-gold-950/30 dark:text-gold-200">
          <p className="font-medium">Chưa có chuẩn nào.</p>
          <p className="mt-1">
            Claude chấm theo chuẩn anh đưa vào bảng <code>chuan_skill</code>. Chưa có
            chuẩn thì không soi được gì — và chuẩn viết chung chung thì Claude cũng chỉ
            chấm chung chung.
          </p>
        </div>
      )}

      <Khoi ten={`Chờ duyệt (${cho.length})`} rong={!cho.length} trong="Không có bài học nào chờ.">
        {cho.map((b) => (
          <Dong key={b.id} b={b} duyetDuoc={q.duyetDuoc} duyet={duyet} />
        ))}
      </Khoi>

      <Khoi
        ten={`Đang áp dụng (${dung.length})`}
        rong={!dung.length}
        trong="Chưa luật nào được duyệt, nên prompt chưa được bổ sung gì."
      >
        {dung.map((b) => (
          <Dong key={b.id} b={b} duyetDuoc={q.duyetDuoc} duyet={duyet} />
        ))}
      </Khoi>

      {bo.length > 0 && (
        <Khoi ten={`Đã bỏ (${bo.length})`} rong={false} trong="">
          {bo.map((b) => (
            <Dong key={b.id} b={b} duyetDuoc={q.duyetDuoc} duyet={duyet} />
          ))}
        </Khoi>
      )}

      <DeXuatSkillKhoi demo={demo} />

      <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <h3 className="text-[13.5px] font-semibold">Các lần quét gần đây</h3>
        {(rQuet.duLieu ?? []).length === 0 ? (
          <p className="mt-2 text-[12.5px] text-zinc-400">Chưa chạy lần nào.</p>
        ) : (
          <ul className="mt-2.5 space-y-1.5">
            {(rQuet.duLieu ?? []).map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-2 text-[12.5px]">
                <span className={`rounded px-1.5 py-0.5 text-[11px] ${MAU_QUET[l.trang_thai]}`}>
                  {NHAN_QUET[l.trang_thai] ?? l.trang_thai}
                </span>
                <span className="text-zinc-400">
                  {new Date(l.bat_dau_luc).toLocaleString('vi-VN')}
                </span>
                {l.trang_thai === 'xong' && (
                  <span>
                    {l.so_ket_qua} bài · {l.so_dat} đạt · {l.so_bai_hoc_moi} bài học mới
                  </span>
                )}
                {l.ly_do_bo_qua && <span className="text-zinc-500">{l.ly_do_bo_qua}</span>}
                {l.loi && <span className="text-ember-600 dark:text-ember-400">{l.loi}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function Khoi({
  ten, rong, trong, children,
}: {
  ten: string; rong: boolean; trong: string; children: React.ReactNode
}) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <h3 className="text-[13.5px] font-semibold">{ten}</h3>
      {rong ? (
        <p className="mt-2 text-[12.5px] text-zinc-400">{trong}</p>
      ) : (
        <ul className="mt-3 space-y-2.5">{children}</ul>
      )}
    </div>
  )
}

function Dong({
  b, duyetDuoc, duyet,
}: {
  b: BaiHoc
  duyetDuoc: boolean
  duyet: (b: BaiHoc, tt: BaiHoc['trang_thai']) => void
}) {
  return (
    <li className="rounded-xl border border-zinc-100 p-3 dark:border-zinc-800">
      <p className="text-[13px]">{b.noi_dung}</p>
      {(b.vi_du_sai || b.vi_du_dung) && (
        <div className="mt-2 space-y-1 text-[12px]">
          {b.vi_du_sai && (
            <p className="text-ember-700 dark:text-ember-300">Sai: {b.vi_du_sai}</p>
          )}
          {b.vi_du_dung && (
            <p className="text-emerald-700 dark:text-emerald-300">Đúng: {b.vi_du_dung}</p>
          )}
        </div>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11.5px] text-zinc-400">
        <span>{b.chuan_ma}</span>
        <span>· gặp {b.so_lan_gap} lần</span>
        {duyetDuoc && (
          <span className="ml-auto flex gap-1.5">
            {b.trang_thai !== 'dang_dung' && (
              <button
                onClick={() => duyet(b, 'dang_dung')}
                className="rounded bg-ask-600 px-2 py-1 text-[11.5px] font-medium text-white hover:bg-ask-700"
              >
                Áp dụng
              </button>
            )}
            {b.trang_thai !== 'bo' && (
              <button
                onClick={() => duyet(b, 'bo')}
                className="rounded border border-zinc-200 px-2 py-1 text-[11.5px] text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Bỏ
              </button>
            )}
          </span>
        )}
      </div>
    </li>
  )
}
