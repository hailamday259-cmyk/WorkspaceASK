/**
 * Kiểm thanh tiến độ setup ở Trang chủ.
 *
 * Bản cũ ghi cứng "17% · còn 5 việc": một con số bịa, không đổi dù có bao
 * nhiêu dự án hay đã duyệt bao nhiêu mục.
 */
import { tienDoSetup } from '../khachHang'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}
const da = (id: string) => ({ id } as never)
const hs = (du_an_id: string, trang_thai: string) => ({ du_an_id, trang_thai } as never)

la('chưa có dự án thì trả null, KHÔNG ghi 0%', tienDoSetup([], [], 11) === null)
la('chưa có mục hồ sơ nào thì cũng null', tienDoSetup([da('a')], [], 0) === null)

const t1 = tienDoSetup([da('a')], [], 11)
la('một dự án chưa duyệt gì: 0%', t1?.phanTram === 0)
la('và còn đúng 11 mục', t1?.conLai === 11)

const t2 = tienDoSetup([da('a')], [hs('a', 'da_duyet'), hs('a', 'da_duyet')], 11)
la('duyệt 2/11 ra 18%', t2?.phanTram === 18, String(t2?.phanTram))
la('còn lại 9', t2?.conLai === 9)

const t3 = tienDoSetup([da('a'), da('b')], [hs('a', 'da_duyet')], 11)
la('HAI dự án thì tổng nhân đôi', t3?.tong === 22)
la('và phần trăm tụt xuống theo', t3?.phanTram === 5, String(t3?.phanTram))

la('mục CHỜ duyệt không tính là xong',
   tienDoSetup([da('a')], [hs('a', 'cho_duyet')], 11)?.phanTram === 0)
la('mục của dự án khác không ăn ké',
   tienDoSetup([da('a')], [hs('z', 'da_duyet')], 11)?.phanTram === 0)
la('duyệt hết thì 100% và còn 0',
   tienDoSetup([da('a')], Array.from({ length: 11 }, () => hs('a', 'da_duyet')), 11)
     ?.phanTram === 100)
la('duyệt hết thì không còn mục nào',
   tienDoSetup([da('a')], Array.from({ length: 11 }, () => hs('a', 'da_duyet')), 11)
     ?.conLai === 0)
la('KHÔNG bao giờ ra đúng 17% một cách vô cớ',
   tienDoSetup([da('a')], [], 11)?.phanTram !== 17)

console.log(`tiến độ setup: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
