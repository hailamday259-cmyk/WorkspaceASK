/**
 * Đọc câu tiếng Việt bằng luật, không gọi LLM.
 *
 * Vì sao có file này khi đã định dùng Claude: một bộ luật chạy ngay, không
 * tốn tiền, không cần mạng, và quan trọng hơn cả là KIỂM CHỨNG ĐƯỢC — chạy
 * cùng một câu mười lần cho ra cùng một kết quả. Nó lo những câu hay gặp
 * nhất trong ngày; LLM lo phần còn lại.
 *
 * Nó cố tình trả về khong_hieu thay vì đoán bừa. Đoán sai ở đây nghĩa là
 * việc sai ngày trong lịch của người khác.
 */

import { themNgay, thuTrongTuan, type Ngay } from '../ngay'
import { tenMien } from './yDinh'
import type { KetQuaHieu, YDinh } from './yDinh'

/* ----------------------------------------------------------- tiện ích */

const khongDau = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')

const chuan = (s: string) => khongDau(s.toLowerCase()).replace(/\s+/g, ' ').trim()

/** Số viết bằng chữ, tới mười — đủ cho câu giao việc đời thường. */
const SO_CHU: Record<string, number> = {
  mot: 1, hai: 2, ba: 3, bon: 4, nam: 5,
  sau: 6, bay: 7, tam: 8, chin: 9, muoi: 10,
}

/* -------------------------------------------------------------- ngày */

/**
 * Tìm một mốc ngày trong câu. Trả về null khi không chắc — chỗ này đoán sai
 * thì việc rơi nhầm ngày, nên thà không hiểu còn hơn.
 */
export function docNgay(cau: string, homNay: Ngay): Ngay | null {
  const c = chuan(cau)

  if (/\bhom nay\b/.test(c)) return homNay
  if (/\bngay mai\b|\bmai\b/.test(c)) return themNgay(homNay, 1)
  if (/\bngay kia\b|\bmot\b/.test(c) && /\bngay kia\b/.test(c)) return themNgay(homNay, 2)

  // 25/12 hoặc 25/12/2026 hoặc 25-12
  const dmy = c.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}))?\b/)
  if (dmy) {
    const d = Number(dmy[1]), m = Number(dmy[2])
    if (d >= 1 && d <= 31 && m >= 1 && m <= 12) {
      let y = dmy[3] ? Number(dmy[3]) : Number(homNay.slice(0, 4))
      const thu = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      // Không có năm và ngày đã qua → hiểu là năm sau.
      if (!dmy[3] && thu < homNay) {
        y += 1
        return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      }
      return thu
    }
  }

  // "thứ 2", "thứ hai", "chủ nhật" — có thể kèm "tuần sau"
  const tuanSau = /\btuan (sau|toi|ke)\b/.test(c)
  let thuMuon: number | null = null
  if (/\bchu nhat\b|\bcn\b/.test(c)) thuMuon = 0
  else {
    const t = c.match(/\bthu\s*(\d|hai|ba|tu|nam|sau|bay)\b/)
    if (t) {
      const map: Record<string, number> = {
        '2': 1, hai: 1, '3': 2, ba: 2, '4': 3, tu: 3,
        '5': 4, nam: 4, '6': 5, sau: 5, '7': 6, bay: 6,
      }
      thuMuon = map[t[1]] ?? null
    }
  }
  if (thuMuon !== null) {
    const nay = thuTrongTuan(homNay)
    // Trong tuần này: ngày gần nhất phía trước. Nếu đã qua thì sang tuần sau.
    let cach = (thuMuon - nay + 7) % 7
    if (cach === 0) cach = 7 // "thứ 2" khi hôm nay là thứ 2 = thứ 2 tới
    if (tuanSau) {
      // Đầu tuần sau = thứ Hai kế tiếp, rồi cộng tới đúng thứ.
      const toiThuHai = ((1 - nay + 7) % 7) || 7
      const thuHaiSau = themNgay(homNay, toiThuHai)
      const lech = (thuMuon - 1 + 7) % 7
      return themNgay(thuHaiSau, lech)
    }
    return themNgay(homNay, cach)
  }

  if (/\bcuoi tuan nay\b/.test(c)) {
    const nay = thuTrongTuan(homNay)
    return themNgay(homNay, ((5 - nay + 7) % 7)) // thứ Sáu
  }
  if (/\btuan (sau|toi|ke)\b/.test(c)) {
    const nay = thuTrongTuan(homNay)
    const toiThuHai = ((1 - nay + 7) % 7) || 7
    return themNgay(homNay, toiThuHai + 4) // hết thứ Sáu tuần sau
  }
  if (/\bcuoi thang\b/.test(c)) {
    const [y, m] = homNay.split('-').map(Number)
    const cuoi = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)
    return cuoi
  }
  return null
}

/* ------------------------------------------------------------- đọc câu */

/** Người dùng muốn xếp lại lịch, không tạo việc mới. */
function laXepLai(c: string): boolean {
  return /\bxep (lai )?lich\b|\blap lich\b|\blen lich\b|\bsap xep (lai )?(lich|cong viec)\b/.test(c)
}

/**
 * Câu bảo AI/model LÀM một việc đã có. Phải phân biệt với "tạo việc cho AI
 * làm" — câu sau là lên lịch, câu này là chạy ngay và tốn token.
 *
 * Cố ý đòi có cả từ chỉ AI lẫn động từ chạy: "viết bài bằng AI" không phải là
 * lệnh chạy, mà là mô tả cách làm một việc sắp tạo.
 */
function laGiaoAi(c: string): boolean {
  const coAi = /\b(ai|model|mo hinh|agent|bot|openai|claude|gpt)\b/.test(c)
  const coChay = /\b(chay|lam|thuc hien|xu ly|tu lam|lam luon|chay luon|giao)\b/.test(c)
  const coTao = /\b(tao|them moi|len \d+ viec|dat lich)\b/.test(c)
  return coAi && coChay && !coTao
}

/**
 * Nhặt tên miền trong câu: "trên vi-du.com", "https://vi-du.com/en/blog/".
 * Không có thì null — hệ thống hỏi lại, không đoán.
 */
function docTenMien(cau: string): string | null {
  const m = cau.match(/\b((?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s]*)?)/i)
  return m ? tenMien(m[1]) : null
}

/**
 * Nhặt tên việc sau các từ dẫn: "chạy việc audit technical trên vi-du.com"
 * → "audit technical".
 *
 * Làm theo TỪ chứ không theo biểu thức có \b: trong JavaScript, \b dựa trên
 * bảng chữ ASCII, nên "đi" hay "việc" không hề có ranh giới từ ở đầu và mọi
 * quy tắc viết bằng \b đều lặng lẽ trượt. Đã dính đúng lỗi đó một lần: câu
 * "cho AI chạy việc X trên vi-du.com" bị cắt ngay ở chữ "cho" đầu câu và ra
 * tên việc rỗng.
 */
const TU_CHAY = ['chay', 'lam', 'thuc', 'xu', 'giao', 'thuc hien', 'xu ly']
const TU_DUNG = [
  'tren', 'cho', 'voi', 'tai', 'bang', 'giup', 'gium', 'luon',
  'nhe', 'nha', 'di', 'o', 'cua',
]
const TU_BO_DAU = ['viec', 'task', 'buoc', 'cai']

function docTenViecGiao(cau: string): string | null {
  const goc = cau
    .replace(/(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s]*)?/gi, ' ')
    .replace(/[,.;:!?]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
  const chuanHoa = goc.map((t) => khongDauTu(t))

  // Thử từ MỌI động từ chạy, lấy kết quả không rỗng đầu tiên. Vì tên việc có
  // thể đứng trước động từ cuối ("giao việc viết brief cho model làm") hoặc
  // sau động từ đầu ("giao cho model chạy việc X") — chọn cứng một trong hai
  // là hỏng câu còn lại.
  for (let i = 0; i < chuanHoa.length; i++) {
    if (!TU_CHAY.includes(chuanHoa[i])) continue
    const ten = nhatTu(goc, chuanHoa, i + 1)
    if (ten) return ten
  }
  return null
}

/** Gom các từ từ vị trí i cho tới từ dừng đầu tiên. */
function nhatTu(goc: string[], chuanHoa: string[], i: number): string | null {
  const ra: string[] = []
  for (; i < goc.length; i++) {
    const t = chuanHoa[i]
    if (TU_DUNG.includes(t)) break
    // Bỏ "việc", "bước" khi nó đứng ngay đầu tên.
    if (!ra.length && TU_BO_DAU.includes(t)) continue
    ra.push(goc[i])
  }
  const ten = ra.join(' ').trim()
  return ten.length >= 2 ? ten : null
}

/** Bỏ dấu một từ, để so khớp với các danh sách trên. */
function khongDauTu(t: string): string {
  return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
}

function laBaoNghi(c: string): boolean {
  return /\b(toi |em |minh )?(xin )?nghi\b|\bnghi phep\b|\bban\b.*\bkhong lam\b/.test(c)
}

/** Số lượng việc: "viết 5 bài", "3 bài", "năm bài". */
function docSoLuong(c: string): number {
  const m = c.match(/\b(\d{1,3})\s*(bai|viec|task|cai|cv)\b/)
  if (m) {
    const n = Number(m[1])
    if (n >= 1 && n <= 50) return n
  }
  const mc = c.match(/\b(mot|hai|ba|bon|nam|sau|bay|tam|chin|muoi)\s*(bai|viec|task|cai)\b/)
  if (mc) return SO_CHU[mc[1]] ?? 1
  return 1
}

/** Giờ nói thẳng: "4 giờ", "4h", "mất 2 tiếng". */
function docGio(c: string): number | null {
  const m = c.match(/\b(\d{1,2}(?:[.,]\d)?)\s*(gio|h|tieng)\b/)
  if (!m) return null
  const g = Number(m[1].replace(',', '.'))
  return g > 0 && g <= 200 ? g : null
}

function docUuTien(c: string): number | null {
  // Xét phủ định TRƯỚC: "không gấp" có chứa "gấp", xét xuôi sẽ ra ưu tiên 1
  // — tức là việc thong thả bị đẩy lên gấp nhất.
  if (/\bkhong gap\b|\bchua gap\b|\bthong tha\b|\blam sau\b|\bkhi nao ranh\b/.test(c)) return 5
  if (/\bgap\b|\bkhan\b|\buu tien cao\b|\bngay lap tuc\b/.test(c)) return 1
  return null
}

/**
 * Tên dự án: lấy chữ sau "cho", "dự án", "project", "bên".
 * Chỉ nhận cụm ngắn — câu dài đằng sau thường không phải tên dự án.
 */
function docDuAn(cauGoc: string): string | null {
  const m = cauGoc.match(
    /(?:du an|dự án|project|cho|bên|ben)\s+([\p{L}\p{N}][\p{L}\p{N}\s.&_-]{0,28})/iu,
  )
  if (!m) return null
  let t = m[1].trim()
  // Cắt ở từ nối: phần sau không còn là tên dự án nữa.
  t = t.split(/\s+(?:trước|truoc|vào|vao|hạn|han|trong|với|voi|và|va|lúc|luc|xong|giao)\b/i)[0]
  t = t.replace(/[.,;:]+$/, '').trim()
  if (!t || t.length < 2) return null
  // Chặn những từ chỉ là giới từ bị bắt nhầm.
  if (/^(toi|tôi|minh|mình|em|anh|chi|chị|ban|bạn|no|nó|ai)$/i.test(t)) return null
  return t
}

/** Tên việc: bỏ các cụm thời gian, số lượng, dự án ra khỏi câu. */
function docTenViec(cauGoc: string): string | null {
  let t = cauGoc
    .replace(/(?:du an|dự án|project|cho|bên|ben)\s+[\p{L}\p{N}][\p{L}\p{N}\s.&_-]{0,28}/iu, ' ')
    .replace(/\b\d{1,2}[/-]\d{1,2}(?:[/-]\d{4})?\b/g, ' ')
    .replace(/\b(trước|truoc|trong|vào|vao|hạn|han|deadline)\b/gi, ' ')
    .replace(/\b(hôm nay|hom nay|ngày mai|ngay mai|mai|tuần sau|tuan sau|tuần tới|tuan toi|cuối tuần này|cuoi tuan nay|cuối tháng|cuoi thang)\b/gi, ' ')
    .replace(/\bthứ\s*\d\b|\bthu\s*\d\b|\bchủ nhật\b|\bchu nhat\b/gi, ' ')
    .replace(/\b\d{1,3}\s*(bài|bai|việc|viec|task|cái|cai)\b/gi, ' ')
    .replace(/\b\d{1,2}(?:[.,]\d)?\s*(giờ|gio|h|tiếng|tieng)\b/gi, ' ')
    .replace(/\b(gấp|gap|khẩn|khan|không gấp|khong gap|thong thả|thong tha)\b/gi, ' ')
    .replace(/\b(tôi|toi|em|mình|minh|anh|chị|chi)\s+(cần|can|muốn|muon|phải|phai)\b/gi, ' ')
    .replace(/\b(hãy|hay|giúp|giup|làm ơn|lam on|nhờ|nho)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  t = t.replace(/^[,.;:\-\s]+|[,.;:\-\s]+$/g, '')
  if (t.length < 2) return null
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/* --------------------------------------------------------------- vào */

export function docCau(cauGoc: string, homNay: Ngay, coTep = false): KetQuaHieu {
  const cau = cauGoc.trim()
  const c = chuan(cau)

  // BỘ LUẬT KHÔNG ĐỌC ĐƯỢC TỆP. Nó chỉ dò vài mẫu câu quen, không mở nổi file
  // đính kèm. Có tệp mà vẫn đoán bừa theo chữ trong câu thì ra thứ như lần
  // anh gặp: "lên lịch tháng 12 dựa theo file đính kèm" dính chữ "lên lịch",
  // bộ luật trả về "Xếp lại lịch TOÀN BỘ việc chưa xong" — một việc khác hẳn,
  // nói chắc nịch, mà cái tệp thì không ai đọc.
  if (coTep) {
    return {
      yDinh: [{
        loai: 'khong_hieu',
        ly_do:
          'Bộ luật không mở được tệp đính kèm — chỉ hàm agent (model) mới đọc ' +
          'được. Tệp này CHƯA ĐƯỢC ĐỌC, nên đừng tin kết quả nào ở đây.',
      }],
      tomTat: 'Chưa đọc được tệp đính kèm.',
      nguon: 'luat',
    }
  }

  if (!c) {
    return {
      yDinh: [{ loai: 'khong_hieu', ly_do: 'Câu rỗng.' }],
      tomTat: 'Không có gì để làm.',
      nguon: 'luat',
    }
  }

  // Xét trước xếp lại lịch: "cho AI chạy việc X" có chữ "lịch" đâu, nhưng
  // "giao cho model lên lịch lại" thì vừa khớp cả hai, và ý người dùng là xếp
  // lịch chứ không phải chạy một việc.
  if (laGiaoAi(c) && !laXepLai(c)) {
    const ten = docTenViecGiao(cau)
    const mien = docTenMien(cau)
    if (!ten) {
      return {
        yDinh: [{ loai: 'khong_hieu', ly_do: 'Bạn muốn AI làm việc nào? Nhắn rõ tên việc.' }],
        tomTat: 'Chưa rõ giao việc nào cho AI.',
        nguon: 'luat',
      }
    }
    return {
      yDinh: [{ loai: 'giao_ai', ten, ten_mien: mien }],
      tomTat: mien
        ? `Giao việc "${ten}" cho AI chạy trên ${mien}.`
        : `Giao việc "${ten}" cho AI, nhưng chưa biết tên miền.`,
      nguon: 'luat',
    }
  }

  if (laXepLai(c)) {
    const duAn = docDuAn(cau)
    return {
      yDinh: [{ loai: 'xep_lai_lich', du_an: duAn }],
      tomTat: duAn ? `Xếp lại lịch cho ${duAn}.` : 'Xếp lại lịch toàn bộ việc chưa xong.',
      nguon: 'luat',
    }
  }

  if (laBaoNghi(c)) {
    const ngay = docNgay(cau, homNay)
    if (!ngay) {
      return {
        yDinh: [{ loai: 'khong_hieu', ly_do: 'Có vẻ bạn báo nghỉ nhưng chưa rõ ngày nào.' }],
        tomTat: 'Chưa rõ nghỉ ngày nào.',
        nguon: 'luat',
      }
    }
    return {
      yDinh: [{ loai: 'bao_nghi', tu_ngay: ngay, den_ngay: ngay, ly_do: null, nguoi: null }],
      tomTat: `Báo nghỉ ngày ${ngay}.`,
      nguon: 'luat',
    }
  }

  // Còn lại coi là giao việc — nhưng chỉ khi câu có động từ làm việc.
  const coViec = /\b(viet|lam|tao|chay|audit|dang|len|toi uu|toi-uu|bao cao|check|kiem tra|sua|thiet ke|quay|dung)\b/.test(c)
  if (!coViec) {
    return {
      yDinh: [{
        loai: 'khong_hieu',
        ly_do: 'Chưa rõ bạn muốn tạo việc gì. Thử nói rõ việc và dự án, ví dụ "viết 3 bài cho dự án A trước thứ 6".',
      }],
      tomTat: 'Chưa hiểu yêu cầu.',
      nguon: 'luat',
    }
  }

  const ten = docTenViec(cau)
  if (!ten) {
    return {
      yDinh: [{ loai: 'khong_hieu', ly_do: 'Không tách được tên việc ra khỏi câu.' }],
      tomTat: 'Chưa hiểu tên việc.',
      nguon: 'luat',
    }
  }

  const soLuong = docSoLuong(c)
  const han = docNgay(cau, homNay)
  const yd: YDinh = {
    loai: 'tao_viec',
    ten,
    so_luong: soLuong,
    du_an: docDuAn(cau),
    nguoi: null,
    han,
    som_nhat: null,
    gio_uoc: docGio(c),
    uu_tien: docUuTien(c),
  }

  const phan = [`Tạo ${soLuong} việc «${ten}»`]
  if (yd.du_an) phan.push(`cho ${yd.du_an}`)
  if (han) phan.push(`hạn ${han}`)
  return { yDinh: [yd], tomTat: phan.join(' ') + '.', nguon: 'luat' }
}
