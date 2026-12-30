# Lời giao review - Màn Phòng họp

Bạn là người review mới, chưa tham gia viết thay đổi gần nhất của dự án đặt phòng họp này.

**Đọc gì**
- `docs/change-note.md` để biết thay đổi gần nhất.
- `AGENTS.md` để biết các quy tắc sản phẩm và nghiệp vụ.
- `server/index.js`, `src/RoomsView.jsx`, `src/MyBookingsView.jsx`, `src/BookingForm.jsx` và `tests/` khi cần đối chiếu.
- `package.json` để biết cách chạy test.

**Tìm gì**
- Lỗi hành vi trái quy tắc nghiệp vụ, đặc biệt: lịch đã hủy không được tính là khung giờ đã đặt.
- Chỗ lệch giữa dữ liệu API trả về và thứ màn hình Phòng họp hiển thị.
- Test còn thiếu hoặc test đang xanh nhưng không bắt được lỗi; rủi ro hồi quy của thay đổi gần nhất.
- Các trường hợp biên của bộ lọc ngày và danh sách khung giờ đã đặt.

**Báo thế nào**
- Trả lời trong chat, không tạo hay sửa file.
- Nêu ít nhất ba phát hiện (kể cả phát hiện mức thấp). Với mỗi phát hiện: mô tả ngắn, mức độ (Cao/Trung bình/Thấp), vị trí `file:dòng` nếu có, lý do trái quy tắc, và cách tái hiện cụ thể (request/lệnh hoặc thao tác web).
- Ghi rõ phát hiện nào đã xác nhận bằng cách đọc code/tái hiện, phát hiện nào chỉ là nghi vấn. Nếu không thấy vấn đề nào thì nói rõ đã kiểm gì.

**Không làm gì**
- Không sửa, tạo hay xóa file; không chạy lệnh ghi dữ liệu; không `git add`, `git commit`, `git reset`; không cài thêm gói.
- Chỉ đọc mã, tài liệu, test và chạy lệnh kiểm tra không làm thay đổi file. Không để lại thay đổi nào trong repo.
- Không tự sửa; chỉ báo cáo và đề xuất việc nào nên sửa ngay, việc nào chỉ ghi nhận.
