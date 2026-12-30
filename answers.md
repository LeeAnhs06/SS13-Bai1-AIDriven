# Bài 03 - Review độc lập và sửa riêng lỗi lịch đã hủy

## 1. Giao review cho hội thoại mới

- Lời giao đầy đủ ở `docs/reviews/review-handoff.md`, đủ 4 ý:
  - **Đọc gì:** `docs/change-note.md`, `AGENTS.md`, `server/index.js`, `src/RoomsView.jsx`, `src/MyBookingsView.jsx`, `src/BookingForm.jsx`, `tests/`, `package.json`.
  - **Tìm gì:** lỗi trái quy tắc nghiệp vụ (đặc biệt lịch đã hủy không được tính là khung giờ đã đặt), lệch dữ liệu API và màn Phòng họp, test thiếu/rủi ro hồi quy, trường hợp biên bộ lọc ngày và khung giờ đã đặt.
  - **Báo thế nào:** trả lời trong chat, ít nhất 3 phát hiện kể cả mức thấp, mỗi phát hiện có mô tả, mức độ, `file:dòng`, lý do, cách tái hiện, ghi rõ đã xác nhận hay nghi vấn.
  - **Không làm gì:** không sửa/tạo/xóa file, không ghi dữ liệu, không git add/commit/reset, không cài thêm gói, không tự sửa.
- Lời giao **không nêu vị trí lỗi**; reviewer là subagent mới, chỉ đọc, nhận đúng nội dung trên.
- Reviewer không sửa file: `git status --short` trước review chỉ có `?? evidence/`; sau review cũng không có file được theo dõi nào bị sửa (`git diff --stat` rỗng) — `evidence/01-git-status-before-review.txt`, `evidence/03-git-status-sau-review.txt`. Báo cáo gốc lưu ở `evidence/02-reviewer-report.md`.

## 2. Kết quả review

Biên bản đầy đủ theo mẫu ở `docs/reviews/review-report.md` (7 phát hiện, có cột phân loại và quyết định). Tóm tắt:

| # | Phát hiện | Mức | Phân loại | Quyết định |
|---|---|---|---|---|
| 1 | `GET /api/rooms?date=...` vẫn trả lịch `cancelled` trong `bookedSlots` (`server/index.js:86-88`), màn Phòng họp vẫn ghi `đã đặt`; hủy rồi đặt lại cùng giờ bị lặp 2 dòng | Cao | đã xác nhận | Sửa ngay trong lượt này |
| 2 | Bộ test 27/27 xanh nhưng thiếu test `/api/rooms?date=...` sau hủy / hủy rồi đặt lại / hủy chuỗi lặp | Trung bình | đã xác nhận | Thêm 3 test hồi quy trước khi sửa |
| 3 | Xóa trống bộ lọc ngày làm mọi phòng hiện `Còn trống cả ngày`; nút Đặt phòng này dùng ngày mặc định 17/03/2027 | Trung bình | đã xác nhận | Ghi nhận, làm việc riêng |
| 4 | `GET /api/rooms` không validate `date` (`2030-02-31`, `15/03/2027` vẫn 200) | Thấp | đã xác nhận | Ghi nhận, làm việc riêng |
| 5 | Fetch lỗi khi đổi ngày vẫn hiển thị thẻ phòng cũ của ngày trước | Thấp | chưa kiểm | Ghi nhận, cần tái hiện khi xử lý |
| 6 | Test phụ thuộc múi giờ máy chạy so với giờ Việt Nam cố định | Thấp | tùy bối cảnh | Chỉ ghi nhận |
| 7 | Bộ lọc ngày reset khi chuyển tab; prefill cũ không xóa | Thấp (UX) | tùy bối cảnh | Chỉ ghi nhận |

## 3. Tự tái hiện ít nhất một phát hiện

Chạy script `ex03-repro.mjs` (DB tạm) trên **bản gốc** và **bản đã sửa**:

| Bước | Bản gốc | Bản đã sửa |
|---|---|---|
| Tạo lịch 20/12/2030 09:00–10:00 phòng Sen | 201 | 201 |
| Hủy lịch (`PATCH /cancel`, `scope: single`) | 200, `status: cancelled` | 200, `status: cancelled` |
| `GET /api/rooms?date=2030-12-20` sau hủy | `bookedSlots: [{"startTime":"09:00","endTime":"10:00"}]` **(lỗi)** | `bookedSlots: []` |
| Đặt lại cùng khung giờ | 201 | 201 |
| `GET /api/rooms?date=2030-12-20` sau đặt lại | 2 phần tử trùng `09:00–10:00` **(lỗi)** | 1 phần tử `09:00–10:00` |
| `GET /api/rooms?date=` | 200, thiếu `bookedSlots` | 200, thiếu `bookedSlots` (chưa sửa, việc riêng) |
| `GET /api/rooms?date=2030-02-31` | 200, `bookedSlots: []` | 200, `bookedSlots: []` (chưa sửa, việc riêng) |

Evidence: `evidence/05-self-repro-truoc-sua.txt`, `evidence/06-self-repro-sau-sua.txt`.

## 4. Sửa riêng lỗi lịch đã hủy (test trượt trước)

- **Test trượt trước:** thêm `tests/rooms-booked-slots.test.js` gồm 3 test:
  1. lịch đã hủy không còn trong `bookedSlots`;
  2. hủy rồi đặt lại cùng giờ chỉ còn 1 slot;
  3. hủy chuỗi lặp từ tuần 2: các tuần bị hủy không còn trong `bookedSlots`, tuần đầu vẫn còn.
  
  Chạy `npm test` trước khi sửa: **3 test mới đỏ đúng lỗi** (`actual` còn slot đã hủy / 2 slot trùng), `evidence/04-test-do-truoc-khi-sua.txt`. Commit test riêng: `d584a16 test: cover bookedSlots after cancelling bookings`.
- **Sửa:** thêm `AND status = 'booked'` vào câu SQL `slotStmt` tại `server/index.js:87`, chỉ 1 dòng. Commit fix riêng: `37662e2 fix: exclude cancelled bookings from room booked slots`.
- **Kiểm lại:** `npm test` **30/30 pass** (`evidence/07-test-xanh-sau-khi-sua.txt`); tái hiện lại sau sửa hết lỗi (`evidence/06`); `git show --stat` của commit fix chỉ có `server/index.js` (`evidence/09-fix-commit-stat.txt`).

## 5. Commit

- `0aefdf4 chore: starting point`
- `b9c2b28 docs: add review handoff for rooms screen`
- `d584a16 test: cover bookedSlots after cancelling bookings`
- `37662e2 fix: exclude cancelled bookings from room booked slots`
- `Submit homework` (tài liệu, ai-log, answers, evidence)
