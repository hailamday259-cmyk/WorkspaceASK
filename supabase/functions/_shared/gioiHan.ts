/**
 * Giới hạn độ dài câu gửi lên model.
 *
 * BẢN CŨ ĐẶT 2000 KÝ TỰ, VÀ NÓ MÂU THUẪN VỚI CHÍNH PHẦN ĐÍNH KÈM TỆP.
 * src/lib/tepDinhKem.ts cắt nội dung tệp ở 60.000 ký tự rồi ghép vào câu —
 * nghĩa là đính kèm bất kỳ tệp thật nào cũng vượt 2000 và bị hàm agent trả
 * 400. Hai con số ở hai tệp khác nhau, không ai đặt cạnh nhau để so.
 *
 * Nay để 80.000: đủ chỗ cho 60.000 ký tự tệp, phần bối cảnh, và một câu dài
 * người ta dán cả bảng kế hoạch vào.
 *
 * Vì sao vẫn phải có trần: dán nhầm cả tệp 5 MB vào ô chat thì mỗi lần gửi
 * tốn tiền thật, và quá cửa sổ ngữ cảnh thì OpenAI trả lỗi khó đọc hơn nhiều
 * so với câu báo của mình.
 *
 * Số này phải LỚN HƠN GIOI_HAN_CHU trong src/lib/tepDinhKem.ts. Có bộ kiểm
 * đọc cả hai tệp và so, để lần sau sửa một bên mà quên bên kia thì kiểm hỏng
 * ngay, chứ không đợi người dùng phát hiện.
 */
export const GIOI_HAN_CAU = 80_000
