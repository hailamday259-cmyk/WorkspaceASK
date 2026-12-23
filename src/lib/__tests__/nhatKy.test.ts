/**
 * Kiểm phần dịch nhật ký.
 *
 * Chỗ dễ sai mà hại: bảng hay hành động LẠ thì lặng lẽ bỏ dòng đó đi. Nhật ký
 * giấu một dòng là nhật ký nói dối — người đọc tưởng không có gì xảy ra.
 */
import { cauNhatKy, gomTheoNgay, nhanBang, nhanHanhDong, nhanNgayNhatKy } from '../nhatKy'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}

la('dịch tên bảng', nhanBang('viec') === 'việc')
la('dịch bảng khách hàng', nhanBang('khach_hang') === 'khách hàng')
la('bảng LẠ thì hiện nguyên văn, KHÔNG giấu', nhanBang('bang_moi_toanh') === 'bang_moi_toanh')
la('dịch INSERT', nhanHanhDong('INSERT') === 'Thêm')
la('dịch UPDATE', nhanHanhDong('UPDATE') === 'Sửa')
la('dịch DELETE', nhanHanhDong('DELETE') === 'Xoá')
la('chữ thường cũng dịch được', nhanHanhDong('insert') === 'Thêm')
la('hành động LẠ hiện nguyên văn', nhanHanhDong('TRUNCATE') === 'TRUNCATE')

la('câu đầy đủ', cauNhatKy('viec', 'INSERT', false) === 'Thêm việc')
la('AI làm thì nói rõ', cauNhatKy('viec', 'INSERT', true) === 'Thêm việc (AI làm)')
la('người làm thì KHÔNG gắn nhãn AI', !cauNhatKy('du_an', 'UPDATE', false).includes('AI'))
la('bảng lạ vẫn ra câu đọc được', cauNhatKy('xyz', 'DELETE', false) === 'Xoá xyz')

// ------------------------------------------------------------ gom ngày
{
  const ds = [
    { tao_luc: '2026-12-23T10:00:00Z', id: 1 },
    { tao_luc: '2026-12-23T08:00:00Z', id: 2 },
    { tao_luc: '2026-12-21T09:00:00Z', id: 3 },
    { tao_luc: '2026-12-22T09:00:00Z', id: 4 },
  ]
  const g = gomTheoNgay(ds)
  la('gom đúng ba ngày', g.length === 3, String(g.length))
  la('ngày mới nhất lên đầu', g[0].ngay === '2026-12-23')
  la('ngày cũ nhất xuống cuối', g[2].ngay === '2026-12-21')
  la('hai dòng cùng ngày nằm chung', g[0].dong.length === 2)
  la('KHÔNG mất dòng nào', g.reduce((t, x) => t + x.dong.length, 0) === 4)
  la('rỗng thì ra mảng rỗng', gomTheoNgay([]).length === 0)
}

// ------------------------------------------------------------ nhãn ngày
la('hôm nay', nhanNgayNhatKy('2026-12-23', '2026-12-23') === 'Hôm nay')
la('hôm qua', nhanNgayNhatKy('2026-12-22', '2026-12-23') === 'Hôm qua')
la('xa hơn thì ghi ngày/tháng/năm', nhanNgayNhatKy('2026-12-01', '2026-12-23') === '01/12/2026')
la('qua đầu tháng vẫn đúng', nhanNgayNhatKy('2026-11-30', '2026-12-01') === 'Hôm qua')
la('qua đầu năm vẫn đúng', nhanNgayNhatKy('2026-12-31', '2027-01-01') === 'Hôm qua')

console.log(`\nnhật ký: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)
