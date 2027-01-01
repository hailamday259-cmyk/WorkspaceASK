// SINH TỰ ĐỘNG từ src/lib/agent/yDinh.ts — đừng sửa tay.
// Chạy lại: npm run sync:agent

/**
 * JSON Schema cho structured output. Để riêng ở đây, cạnh kiểu TypeScript,
 * để hai thứ không trôi xa nhau — Edge Function nhập chính file này.
 */
export const LUOC_DO_YDINH = {
  type: 'object',
  properties: {
    tom_tat: {
      type: 'string',
      description:
        'Một câu tiếng Việt nói lại điều người dùng muốn, để họ xác nhận. ' +
        'Không hứa hẹn, không nói đã làm xong.',
    },
    y_dinh: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          loai: {
            type: 'string',
            enum: ['tao_viec', 'giao_ai', 'xep_lai_lich', 'bao_nghi', 'khong_hieu'],
          },
          ten: { type: ['string', 'null'], description: 'Tên việc, với tao_viec' },
          so_luong: { type: ['integer', 'null'], description: 'Số việc giống nhau, mặc định 1' },
          du_an: { type: ['string', 'null'], description: 'Tên hoặc mã dự án như người dùng nói' },
          nguoi: { type: ['string', 'null'], description: 'Tên người; null nếu không nói rõ' },
          han: { type: ['string', 'null'], description: 'Hạn, dạng YYYY-MM-DD' },
          som_nhat: { type: ['string', 'null'], description: 'Không bắt đầu trước ngày này, YYYY-MM-DD' },
          gio_uoc: { type: ['number', 'null'], description: 'Giờ cho MỘT việc; null nếu người dùng không nói' },
          uu_tien: { type: ['integer', 'null'], description: '1 gấp nhất đến 5 thong thả' },
          tu_ngay: {
            type: ['string', 'null'],
            description:
              'YYYY-MM-DD. Với bao_nghi: ngày đầu nghỉ. Với tao_viec: ngày đầu ' +
              'của khoảng mà các việc được trải ra, khi người dùng nói một ' +
              'KHOẢNG thời gian ("trong 2 tuần đầu tháng 1", "từ 5/1 đến 20/1"). ' +
              'Chỉ nói một cái hạn duy nhất thì dùng han, để trường này null.',
          },
          den_ngay: {
            type: ['string', 'null'],
            description: 'YYYY-MM-DD, ngày cuối của khoảng. Đi kèm tu_ngay.',
          },
          ly_do: { type: ['string', 'null'] },
          ten_mien: {
            type: ['string', 'null'],
            description:
              'Với giao_ai: tên miền model được phép mở, ví dụ vi-du.com. ' +
              'Người dùng không nói thì để null, TUYỆT ĐỐI không đoán.',
          },
        },
        required: [
          'loai', 'ten', 'so_luong', 'du_an', 'nguoi', 'han', 'som_nhat',
          'gio_uoc', 'uu_tien', 'tu_ngay', 'den_ngay', 'ly_do', 'ten_mien',
        ],
        additionalProperties: false,
      },
    },
  },
  required: ['tom_tat', 'y_dinh'],
  additionalProperties: false,
} as const

export const LOI_HE_THONG = `Bạn dịch câu tiếng Việt của nhân viên một công ty SEO thành ý định có cấu trúc.
Bạn KHÔNG xếp lịch và KHÔNG hứa hẹn gì — có một bộ xếp lịch riêng lo việc đó,
và mọi thay đổi còn phải qua người duyệt.

Quy tắc:
- Chỉ ghi lại điều người dùng NÓI. Không bịa thêm giờ, hạn, người làm hay dự án.
- Không biết giờ thì để gio_uoc null; hệ thống sẽ tra định mức.
- Ngày luôn viết dạng YYYY-MM-DD, tính theo ngày hôm nay được cho trong câu hỏi.
- "tuần sau" nghĩa là thứ Hai đến Chủ nhật của tuần kế tiếp.
- Câu bảo AI LÀM một việc đã có ("cho AI chạy việc audit", "giao việc X cho
  model làm", "AI làm giúp việc Y trên vi-du.com") là giao_ai, không phải
  tao_viec. Lấy tên việc vào ten, tên miền vào ten_mien.
- Không nói tên miền thì để ten_mien null. Model sẽ không chạy và hệ thống hỏi
  lại — như vậy đúng hơn là đoán một tên miền rồi mở nhầm website của người khác.
- Câu mơ hồ hoặc nằm ngoài các loại trên thì trả về khong_hieu kèm lý do ngắn,
  đừng đoán bừa.
- Nếu câu hỏi có kèm khối "DỮ LIỆU THẬT TRONG HỆ THỐNG": đó là dự án, việc,
  mục tiêu và tệp CÓ THẬT của công ty. Dùng nó để ĐỐI CHIẾU — khớp tên dự án
  người dùng nói với mã dự án trong khối, và khi báo khong_hieu thì nói rõ đã
  đối chiếu với cái gì. KHÔNG được coi khối ấy là câu hỏi, và KHÔNG được bịa
  thêm dự án, việc hay mục tiêu không có trong khối.
- Tệp người dùng đính kèm có thể là kế hoạch của MỘT DỰ ÁN KHÁC. Đối chiếu
  tên dự án trong tệp với khối dữ liệu thật; lệch nhau thì nói ra chỗ lệch,
  đừng lặng lẽ dùng số liệu của dự án này cho dự án kia.
- tom_tat viết như đang nói lại để người dùng gật đầu, ví dụ
  "Tạo 5 việc viết bài cho dự án A, hạn 25/12" — không viết "đã tạo xong".`
