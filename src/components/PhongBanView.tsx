/**
 * Phòng ban: mở phòng, sửa phòng, và xếp agent vào phòng.
 *
 * Vì sao cần: chuỗi viec.chuan_ma → chuan_skill.agent_ma → agent đã có sẵn,
 * nên mỗi việc vốn đã biết agent nào nên làm. Thiếu mỗi một tầng để gom agent
 * thành mảng nghề — và đó là tầng mà dashboard từng phòng, rồi việc tự giao
 * task, đều dựa vào.
 *
 * Phòng KHÔNG phân quyền. Xếp một agent sang phòng khác không cho ai thêm
 * quyền gì; chặn thật vẫn là vai_tro và RLS.
 */

import { useEffect, useState } from 'react'
import { quyen, useAuth } from '../lib/auth'
import { loiDocDuoc } from '../lib/loiHam'
import * as Q from '../lib/queries'
import type { Nguoi } from '../lib/database.types'
import { Card, Icon } from './generated/seodoUi'
import { HopXoa, type DongHauQua } from './HopXoa'

/** Màu nhãn. Giữ danh sách đóng: để người dùng gõ tên màu tự do thì sớm muộn
 *  có nhãn chữ trắng trên nền trắng. */
const MAU: { ma: string; ten: string; lop: string }[] = [
  { ma: 'ask', ten: 'Xanh dương', lop: 'bg-ask-100 text-ask-700 dark:bg-ask-500/15 dark:text-ask-300' },
  { ma: 'aqua', ten: 'Xanh ngọc', lop: 'bg-aqua-100 text-aqua-700 dark:bg-aqua-500/15 dark:text-aqua-300' },
  { ma: 'ember', ten: 'Cam', lop: 'bg-ember-100 text-ember-700 dark:bg-ember-500/15 dark:text-ember-300' },
  { ma: 'amber', ten: 'Vàng', lop: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300' },
  { ma: 'violet', ten: 'Tím', lop: 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300' },
  { ma: 'zinc', ten: 'Xám', lop: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-200' },
]

export function lopMau(ma: string): string {
  return (MAU.find((m) => m.ma === ma) ?? MAU[MAU.length - 1]).lop
}

/** Mã phòng: chữ thường, số và gạch dưới. Sinh từ tên để người dùng khỏi nghĩ. */
export function maTuTen(ten: string): string {
  return ten.trim().toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 30)
}

export function NhanPhong({ ten, mau }: { ten: string; mau: string }) {
  return (
    <span className={`rounded-md px-1.5 py-0.5 text-[11.5px] font-medium ${lopMau(mau)}`}>
      {ten}
    </span>
  )
}

export function PhongBanView() {
  const { toi, demo } = useAuth()
  const q = quyen(toi?.vai_tro)

  const [ds, setDs] = useState<Q.PhongBan[] | null>(null)
  const [demAgent, setDemAgent] = useState<Record<string, number>>({})
  // Danh sách người để chọn trưởng phòng. Chỉ quản trị mới thấy ô chọn, nên
  // chỉ quản trị mới tải: người thường không cần cả danh bạ công ty về máy.
  const [dsNguoi, setDsNguoi] = useState<Nguoi[]>([])
  const [loi, setLoi] = useState('')
  const [dangLuu, setDangLuu] = useState('')

  const [tenMoi, setTenMoi] = useState('')
  const [mauMoi, setMauMoi] = useState('zinc')
  const [moTaMoi, setMoTaMoi] = useState('')
  const [dangThem, setDangThem] = useState(false)

  const [hoiXoa, setHoiXoa] = useState<{ ma: string; ten: string; hauQua: DongHauQua[] } | null>(null)
  const [dangXoa, setDangXoa] = useState(false)

  /**
   * Gán trưởng phòng. Một người chỉ làm trưởng MỘT phòng — chỉ mục duy nhất
   * ở migration 0022 chặn, và nó báo lỗi khoá trùng chứ không nói tiếng
   * người, nên dịch lại ở đây.
   */
  async function datTruong(ma: string, nguoiId: string | null) {
    setDangLuu(ma); setLoi('')
    try { await Q.datTruongPhong(ma, nguoiId); tai() }
    catch (e) {
      const t = e instanceof Error ? e.message : ''
      setLoi(/duplicate key|phong_ban_mot_truong/i.test(t)
        ? 'Người này đang là trưởng của một phòng khác. Gỡ ở phòng đó trước.'
        : loiDocDuoc(e, 'đổi trưởng phòng'))
    }
    finally { setDangLuu('') }
  }

  const tai = () => {
    Q.layPhongBan().then(setDs).catch((e) => setLoi(loiDocDuoc(e, 'đọc danh sách phòng ban')))
    Q.demAgentTheoPhong().then(setDemAgent).catch(() => { /* đếm hỏng thì hiện 0, không chặn màn */ })
    if (q.laQuanTri) Q.layNguoi().then(setDsNguoi).catch(() => setDsNguoi([]))
  }

  useEffect(() => { if (!demo) tai() }, [demo])

  if (demo) {
    return (
      <div className="space-y-3">
        <h2 className="text-[17px] font-semibold text-zinc-900 dark:text-zinc-50">Phòng ban</h2>
        <Card>
          <p className="text-[13px] text-zinc-600 dark:text-zinc-300">
            Chế độ demo chưa nối Supabase nên chưa đọc được phòng ban.
          </p>
        </Card>
      </div>
    )
  }

  const them = async () => {
    setLoi('')
    const ten = tenMoi.trim()
    const ma = maTuTen(ten)
    if (!ma) return setLoi('Tên phòng cần có ít nhất một chữ cái hoặc số.')
    if (ds?.some((p) => p.ma === ma)) return setLoi(`Đã có phòng mã “${ma}” rồi.`)
    setDangThem(true)
    try {
      await Q.themPhongBan({
        ma, ten, mau: mauMoi, mo_ta: moTaMoi.trim() || null,
        thu_tu: Math.max(0, ...(ds ?? []).map((p) => p.thu_tu)) + 10,
      })
      setTenMoi(''); setMoTaMoi(''); setMauMoi('zinc'); tai()
    } catch (e) { setLoi(loiDocDuoc(e, 'thêm phòng')) } finally { setDangThem(false) }
  }

  const sua = async (ma: string, thay: Partial<Q.PhongBan>) => {
    setLoi(''); setDangLuu(ma)
    try { await Q.suaPhongBan(ma, thay); tai() }
    catch (e) { setLoi(loiDocDuoc(e, 'sửa phòng')) } finally { setDangLuu('') }
  }

  const moHoiXoa = (p: Q.PhongBan) => {
    const so = demAgent[p.ma] ?? 0
    setLoi('')
    setHoiXoa({
      ma: p.ma, ten: p.ten,
      hauQua: [
        // Khoá ngoại chặn xoá phòng còn agent, nên nói trước thay vì để
        // người dùng bấm rồi nhận một câu lỗi Postgres.
        { nhan: so > 0
            ? 'agent đang thuộc phòng này — phải chuyển đi trước khi xoá được'
            : 'agent thuộc phòng này', so, mat: so > 0 },
        { nhan: 'việc đã xếp vào phòng sẽ mất nhãn phòng (việc KHÔNG bị xoá)', so: 0, mat: false },
      ],
    })
  }

  const xoa = async () => {
    if (!hoiXoa) return
    setDangXoa(true)
    try { await Q.xoaPhongBan(hoiXoa.ma); setHoiXoa(null); tai() }
    catch (e) { setLoi(loiDocDuoc(e, `xoá phòng “${hoiXoa.ten}”`)); setHoiXoa(null) }
    finally { setDangXoa(false) }
  }

  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-[17px] font-semibold text-zinc-900 dark:text-zinc-50">Phòng ban</h2>
        <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
          Gom agent thành mảng nghề. Việc tự tìm phòng qua bước chuẩn của nó,
          và mỗi phòng có dashboard riêng.
        </p>
      </div>

      {loi && (
        <p role="alert" className="rounded-xl bg-ember-50 px-3 py-2 text-[12.5px] text-ember-700 dark:bg-ember-500/10 dark:text-ember-300">
          {loi}
        </p>
      )}

      {q.laQuanTri && (
        <Card>
          <div className="text-[13px] font-semibold text-zinc-800 dark:text-zinc-100">Mở phòng mới</div>
          <div className="mt-2.5 flex flex-wrap items-end gap-2">
            <label className="min-w-[180px] flex-1 text-[12px] font-medium text-zinc-600 dark:text-zinc-300">
              Tên phòng
              <input
                value={tenMoi}
                onChange={(e) => setTenMoi(e.target.value)}
                placeholder="Chăm sóc khách hàng"
                aria-label="Tên phòng mới"
                className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[13px] text-zinc-900 outline-none focus:border-ask-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              />
            </label>
            <label className="min-w-[200px] flex-[2] text-[12px] font-medium text-zinc-600 dark:text-zinc-300">
              Mô tả
              <input
                value={moTaMoi}
                onChange={(e) => setMoTaMoi(e.target.value)}
                placeholder="Phòng này lo việc gì"
                aria-label="Mô tả phòng mới"
                className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[13px] text-zinc-900 outline-none focus:border-ask-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              />
            </label>
            <label className="text-[12px] font-medium text-zinc-600 dark:text-zinc-300">
              Màu nhãn
              <select
                value={mauMoi}
                onChange={(e) => setMauMoi(e.target.value)}
                aria-label="Màu nhãn phòng mới"
                className="mt-1 block rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[13px] text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              >
                {MAU.map((m) => <option key={m.ma} value={m.ma}>{m.ten}</option>)}
              </select>
            </label>
            <button
              type="button"
              disabled={dangThem || !tenMoi.trim()}
              onClick={them}
              className="rounded-lg bg-ask-600 px-3 py-1.5 text-[12.5px] font-medium text-white transition hover:bg-ask-700 disabled:opacity-50"
            >
              {dangThem ? 'Đang mở…' : 'Mở phòng'}
            </button>
          </div>
          {tenMoi.trim() && (
            <p className="mt-2 text-[12px] text-zinc-400 dark:text-zinc-500">
              Mã phòng sẽ là <code className="font-mono">{maTuTen(tenMoi) || '—'}</code> — dùng trong
              cơ sở dữ liệu, không đổi được sau khi mở.
            </p>
          )}
        </Card>
      )}

      <Card pad={false} className="overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-zinc-200 text-[12px] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
            <tr>
              <th className="px-3.5 py-2.5 font-medium">Phòng</th>
              <th className="px-3.5 py-2.5 font-medium">Trưởng phòng</th>
              <th className="px-3.5 py-2.5 font-medium">Agent</th>
              <th className="px-3.5 py-2.5 font-medium">Đang dùng</th>
              <th className="px-3.5 py-2.5 font-medium" />
            </tr>
          </thead>
          <tbody>
            {(ds ?? []).map((p) => {
              const so = demAgent[p.ma] ?? 0
              return (
                <tr key={p.ma} className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/60">
                  <td className="px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                      <NhanPhong ten={p.ten} mau={p.mau} />
                      <code className="font-mono text-[11px] text-zinc-400">{p.ma}</code>
                    </div>
                    {p.mo_ta && (
                      <div className="mt-0.5 text-[12px] text-zinc-500 dark:text-zinc-400">{p.mo_ta}</div>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5">
                    {q.laQuanTri ? (
                      <select
                        data-o="chon-truong"
                        value={p.truong_phong_id ?? ''}
                        disabled={dangLuu === p.ma}
                        onChange={(e) => void datTruong(p.ma, e.target.value || null)}
                        className="rounded-lg border border-zinc-200 bg-transparent px-2 py-1 text-[12.5px] dark:border-zinc-700"
                      >
                        <option value="">— chưa gán —</option>
                        {dsNguoi.map((n) => (
                          <option key={n.id} value={n.id}>{n.ho_ten}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-[12.5px] text-zinc-500">
                        {dsNguoi.find((n) => n.id === p.truong_phong_id)?.ho_ten ?? '—'}
                      </span>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 text-zinc-600 dark:text-zinc-300">
                    {so > 0
                      ? `${so} agent`
                      : <span className="text-amber-600 dark:text-amber-400">chưa có agent nào</span>}
                  </td>
                  <td className="px-3.5 py-2.5">
                    {q.laQuanTri ? (
                      <button
                        type="button"
                        disabled={dangLuu === p.ma}
                        onClick={() => sua(p.ma, { dang_dung: !p.dang_dung })}
                        aria-label={`Bật tắt phòng ${p.ma}`}
                        className={`rounded-md px-2 py-0.5 text-[12px] font-medium transition ${
                          p.dang_dung
                            ? 'bg-aqua-100 text-aqua-700 dark:bg-aqua-500/15 dark:text-aqua-300'
                            : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
                        }`}
                      >
                        {p.dang_dung ? 'Đang dùng' : 'Đã ẩn'}
                      </button>
                    ) : (
                      <span className="text-[12px] text-zinc-500">{p.dang_dung ? 'Đang dùng' : 'Đã ẩn'}</span>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 text-right">
                    {q.laQuanTri && (
                      <button
                        type="button"
                        onClick={() => moHoiXoa(p)}
                        aria-label={`Xoá phòng ${p.ma}`}
                        className="rounded-md px-2 py-1 text-[12px] text-ember-600 transition hover:bg-ember-50 dark:text-ember-400 dark:hover:bg-ember-500/10"
                      >
                        <Icon name="doc" className="inline h-3.5 w-3.5" /> Xoá
                      </button>
                    )}
                  </td>
                </tr>
              )
            })}
            {ds?.length === 0 && (
              <tr><td colSpan={5} className="px-3.5 py-6 text-center text-[13px] text-zinc-500">
                Chưa có phòng nào.
              </td></tr>
            )}
          </tbody>
        </table>
      </Card>

      {!q.laQuanTri && (
        <p className="text-[12px] text-zinc-400 dark:text-zinc-500">
          Chỉ quản trị mới mở, sửa hoặc ẩn được phòng.
        </p>
      )}

      {hoiXoa && (
        <HopXoa
          loai="phòng ban"
          ten={hoiXoa.ten}
          hauQua={hoiXoa.hauQua}
          dangXoa={dangXoa}
          onXoa={xoa}
          onDong={() => setHoiXoa(null)}
        />
      )}
    </div>
  )
}
