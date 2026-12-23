/**
 * Kiểm cái loa báo "bảng vừa đổi".
 *
 * Chỗ dễ sai mà hại: một màn ném lỗi trong lúc nghe thì các màn SAU nó mất
 * tin, và lặng lẽ hiện số cũ. Không ai thấy lỗi, chỉ thấy số sai.
 */
import { _xoaHetNghe, baoDoi, coTrung, nghoDoi } from '../duLieuDoi'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}

la('mốc trùng thì nhận', coTrung(['viec', 'du_an'], ['viec']))
la('mốc không trùng thì bỏ qua', !coTrung(['kpi'], ['viec', 'du_an']))
la('mốc rỗng thì không bao giờ trùng', !coTrung([], ['viec']))

_xoaHetNghe()
{
  const nhan: string[][] = []
  const huy = nghoDoi((b) => nhan.push([...b]))
  baoDoi('viec', 'du_an')
  la('người nghe nhận đúng danh sách bảng',
     JSON.stringify(nhan) === '[["viec","du_an"]]', JSON.stringify(nhan))
  huy()
  baoDoi('viec')
  la('huỷ đăng ký rồi thì KHÔNG nhận nữa', nhan.length === 1, String(nhan.length))
}

_xoaHetNghe()
{
  let a = 0, c = 0
  nghoDoi(() => { a++ })
  nghoDoi(() => { throw new Error('màn này hỏng') })
  nghoDoi(() => { c++ })
  baoDoi('viec')
  la('một màn ném lỗi KHÔNG làm màn sau mất tin', c === 1, 'c=' + c)
  la('màn trước đó vẫn nhận bình thường', a === 1, 'a=' + a)
}

_xoaHetNghe()
{
  let d = 0
  // Màn tự huỷ đăng ký ngay trong lúc đang chạy — hay gặp khi dữ liệu mới
  // làm component đóng đi.
  const huy = nghoDoi(() => { huy() })
  nghoDoi(() => { d++ })
  baoDoi('viec')
  la('huỷ đăng ký giữa chừng không làm sót người nghe sau', d === 1, 'd=' + d)
}

_xoaHetNghe()
{
  let e = 0
  nghoDoi(() => { e++ })
  baoDoi()
  la('báo mà không nêu bảng nào thì không làm phiền ai', e === 0, 'e=' + e)
}

_xoaHetNghe()
{
  let f = 0
  nghoDoi(() => { f++ })
  nghoDoi(() => { f++ })
  baoDoi('viec')
  la('mọi người nghe đều nhận', f === 2, 'f=' + f)
}

console.log(`\nloa báo đổi: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
