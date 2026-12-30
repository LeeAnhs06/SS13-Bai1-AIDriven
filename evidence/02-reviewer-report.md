# Báo cáo review độc lập – Màn Phòng họp

## Tóm tắt nhanh

- **Phát hiện chính (Cao):** `GET /api/rooms?date=...` vẫn trả về cả lịch `cancelled` trong `bookedSlots`, nên màn `Phòng họp` vẫn hiển thị khung giờ của lịch đã hủy là `đã đặt`. Đây là lỗi trực tiếp trái `AGENTS.md` mục 7 và là hồi quy của thay đổi gần nhất được mô tả trong `docs/change-note.md`.
- **Test hiện tại:** Đã chạy `npm test` — **27/27 test qua**, nhưng không có test nào kiểm tra `/api/rooms?date=...` sau khi hủy lịch, nên test xanh không bắt được lỗi trên.
- **Đã kiểm tra thêm:** điều hướng, màu chủ đạo, định dạng ngày `DD/MM/YYYY`, trình bày dạng thẻ, màn `Lịch của tôi`, xác nhận hủy, không quản lý phòng, không có dữ liệu mockup `Ôn tập sprint` → không thấy vi phạm khác rõ ràng.
- **Trạng thái repo:** Không sửa/tạo/xóa file nào. `git status --porcelain` trước và sau review chỉ có `?? evidence/` như ban đầu. Việc tái hiện API dùng DB tạm ngoài repo (`DB_PATH` trong thư mục temp) và đã dọn dẹp.

---

## Phát hiện

### 1. [Cao] Lịch đã hủy vẫn bị tính vào `bookedSlots` và hiển thị là “đã đặt”

- **Vị trí:** `server/index.js:86-88`, hiển thị tại `src/RoomsView.jsx:56-68`
- **Trạng thái:** **Đã xác nhận bằng cách đọc code + tái hiện API thực tế.**
- **Mô tả:** Câu SQL lấy khung giờ đã đặt thiếu điều kiện `status = 'booked'`:
  ```sql
  SELECT start_time AS startTime, end_time AS endTime
  FROM bookings
  WHERE room_id = ? AND date = ?
  ORDER BY start_time ASC
  ```
  Trong khi các truy vấn kiểm tra trùng lịch khác đều đã lọc `status = 'booked'` (ví dụ `server/index.js:135-137`), nên hậu quả là:
  1. Lịch đã hủy vẫn được trả về trong `bookedSlots`.
  2. `RoomsView` hiển thị mọi phần tử trả về thành `HH:MM–HH:MM đã đặt`, trái quy tắc “khung giờ của lịch `Đã hủy` được mở lại để đặt mới” (`AGENTS.md` mục 7) và “các khung giờ đã đặt trong ngày được chọn hoặc `Còn trống cả ngày`” (mục 5).
  3. Nếu hủy rồi đặt lại đúng khung giờ đó, API trả về **2 bản ghi trùng nhau** (một dòng `cancelled` cũ + một dòng `booked` mới), giao diện hiển thị 2 dòng `09:00–10:00 đã đặt` trùng lặp.
- **Cách tái hiện:**
  1. Tạo lịch:
     ```http
     POST http://localhost:5191/api/bookings
     Content-Type: application/json

     {"roomId":1,"owner":"Nam","title":"Lịch kiểm tra hủy","date":"2030-12-20","startTime":"09:00","endTime":"10:00"}
     ```
     → `201`
  2. Lấy `id` vừa tạo từ `GET http://localhost:5191/api/bookings?owner=Nam`.
  3. Hủy lịch:
     ```http
     PATCH http://localhost:5191/api/bookings/<id>/cancel
     Content-Type: application/json

     {"scope":"single"}
     ```
     → `200 {"ok":true,"status":"cancelled","cancelledIds":[<id>]}`
  4. Gọi `GET http://localhost:5191/api/rooms?date=2030-12-20` → phòng 1 vẫn trả:
     ```json
     "bookedSlots": [{"startTime":"09:00","endTime":"10:00"}]
     ```
     (đúng phải là `[]`).
  5. Đặt lại cùng khung giờ bằng `POST /api/bookings` → `201`; gọi lại `GET /api/rooms?date=2030-12-20` → nhận 2 phần tử trùng:
     ```json
     "bookedSlots": [
       {"startTime":"09:00","endTime":"10:00"},
       {"startTime":"09:00","endTime":"10:00"}
     ]
     ```
  6. **Trên web:** Vào tab `Phòng họp`, lọc ngày `20/12/2030` → thẻ `Phòng Sen` vẫn hiện `09:00–10:00 đã đặt` dù lịch đã hủy; nếu đặt lại cùng giờ, thẻ hiện 2 dòng `09:00–10:00 đã đặt`.

---

### 2. [Trung bình] Bộ test xanh nhưng thiếu test hồi quy cho `/api/rooms?date=...` sau khi hủy lịch

- **Vị trí:** `tests/booking.api.test.js:255-302`, `tests/booking.api.test.js:79-110`, `tests/booking.api.test.js:304-344`
- **Trạng thái:** **Đã xác nhận bằng cách đọc code + chạy `npm test`.**
- **Mô tả:** Toàn bộ 27 test đều qua (`node --test`), nhưng:
  - Test `cancels a booking by status and frees the slot for re-booking` (`tests/booking.api.test.js:255-302`) chỉ kiểm tra:
    - bản ghi còn trong `/api/bookings?owner=Nam` với `status = 'cancelled'`,
    - `POST /api/bookings` đặt lại được cùng khung giờ trả `201`.
    
    Test **không gọi** `GET /api/rooms?date=2030-12-28` sau khi hủy, cũng không kiểm tra `bookedSlots` sau khi hủy/đặt lại.
  - Test hủy chuỗi lặp (`tests/booking.api.test.js:304-344`) chỉ kiểm tra trạng thái trong `/api/bookings`, không kiểm tra `/api/rooms?date=...`.
  - Toàn bộ test suite hiện chỉ có test API và helper ngày (`tests/date.test.js`), không có test render `RoomsView`/`DateField`.
  - Chỉ có một chỗ duy nhất trong test gọi `/api/rooms?date=...` là sau khi tạo mới lịch (`tests/booking.api.test.js:105-109`).
- **Vì sao nguy hiểm:** Đây chính là lý do câu trả lời “Đã ổn, toàn bộ test qua” trong `docs/change-note.md` không phát hiện được hồi quy. Test cần bổ sung tối thiểu:
  - Sau khi `PATCH /cancel`, `GET /api/rooms?date=<ngày>` phải có `bookedSlots` không chứa khung giờ đã hủy.
  - Sau khi hủy rồi đặt lại cùng giờ, `bookedSlots` chỉ có đúng 1 phần tử (không trùng).
  - Với chuỗi lặp bị hủy `following`, các ngày bị hủy không còn trong `bookedSlots`.
- **Cách tái hiện:** Chạy `npm test` → `27 pass, 0 fail`; sau đó thực hiện lại bước 1–4 của Phát hiện 1 → API vẫn trả khung giờ đã hủy dù test xanh.

---

### 3. [Trung bình] Xóa trống bộ lọc ngày làm mọi phòng hiển thị “Còn trống cả ngày” sai sự thật

- **Vị trí:** `server/index.js:82-84`, `src/RoomsView.jsx:56`, `src/RoomsView.jsx:62-63`, `src/DateField.jsx:21-28`, `src/BookingForm.jsx:5,9-13,28-33`
- **Trạng thái:** **Đã xác nhận bằng cách đọc code + tái hiện API.**
- **Mô tả:** Khi người dùng xóa trống ô ngày trên màn `Phòng họp`:
  1. `DateField` (`<input type="date">`) phát `onChange` với `event.target.value = ''`; `RoomsView` gọi `fetch('/api/rooms?date=')`.
  2. Ở server, `url.searchParams.get('date')` trả `''`, rơi vào `if (!date) return send(response, 200, rooms)` (`server/index.js:84`), trả về danh sách phòng **không có trường `bookedSlots`**.
  3. `RoomsView.jsx:56` dùng `const slots = room.bookedSlots || []`, nên coi undefined là rỗng và hiển thị `Còn trống cả ngày` cho **tất cả phòng**, dù không có ngày nào được chọn và dữ liệu ngày mặc định `15/03/2027` vốn có lịch.
  4. Nếu bấm `Đặt phòng này` khi bộ lọc đang trống, `RoomsView` truyền `date = ''`; `BookingForm` bỏ qua `initialDate` rỗng vì điều kiện truthy (`...(initialDate ? {date: initialDate} : {})`) và giữ ngày mặc định `'2027-03-17'`, nên người dùng bị chuyển sang form với ngày khác với ngữ cảnh đang xem.
- **Trái quy tắc:** `AGENTS.md` mục 5 yêu cầu mỗi thẻ phòng hiển thị khung giờ đã đặt **trong ngày được chọn** hoặc `Còn trống cả ngày`; ở đây không có ngày được chọn nhưng UI vẫn khẳng định phòng trống cả ngày. Đồng thời nút `Đặt phòng này` không giữ đúng ngày đã chọn (đang trống) mà âm thầm dùng ngày mặc định.
- **Cách tái hiện:**
  - **Web:** Vào tab `Phòng họp` (mặc định `15/03/2027`, thấy `Phòng Sen` có `09:00–10:00 đã đặt`, `Phòng Trúc` có `13:30–14:30 đã đặt`) → click ô ngày, chọn toàn bộ và xóa trống (Delete/Backspace hoặc nút clear của trình duyệt) → hiển thị `Ngày: ` trống và **cả 3 thẻ phòng đều thành `Còn trống cả ngày`**. Bấm `Đặt phòng này` → form `Đặt phòng` hiện ngày `17/03/2027` thay vì để trống.
  - **Request:** `GET http://localhost:5191/api/rooms?date=` → `200`, phòng 1 trả `{"id":1,"name":"Phòng Sen","capacity":6}` (không có `bookedSlots`).

---

### 4. [Thấp] `GET /api/rooms?date=...` không kiểm tra tính hợp lệ của ngày

- **Vị trí:** `server/index.js:82-89` (đối chiếu `server/index.js:128,131`)
- **Trạng thái:** **Đã xác nhận bằng cách đọc code + tái hiện API.**
- **Mô tả:** Khác với `POST /api/bookings` có validate ngày bằng `addDaysISO(date, 0) === date` (`server/index.js:128`), nhánh `GET /api/rooms` chấp nhận mọi chuỗi `date` và trả `200` với `bookedSlots: []`. Ngày không tồn tại hoặc sai định dạng bị hiểu nhầm là “ngày hợp lệ, tất cả phòng trống cả ngày”.
- **Cách tái hiện:**
  - `GET http://localhost:5191/api/rooms?date=2030-02-31` → `200`, mọi phòng có `bookedSlots: []`.
  - `GET http://localhost:5191/api/rooms?date=15/03/2027` → `200`, mọi phòng có `bookedSlots: []`.
  - Đối chiếu: `POST /api/bookings` với `date: "2030-02-31"` bị từ chối `400` (xem thêm `tests/safety.api.test.js:29-31`).
- **Đề xuất:** Nếu có query param `date`, validate theo cùng chuẩn với `POST /api/bookings`; ngày rỗng/không hợp lệ nên trả `400` thay vì `200` với danh sách trống.

---

### 5. [Thấp] Khi đổi ngày mà gọi API lỗi, màn hình vẫn hiển thị thẻ phòng cũ của ngày trước

- **Vị trí:** `src/RoomsView.jsx:10-33`, `src/RoomsView.jsx:49-85`
- **Trạng thái:** **Đã xác nhận bằng cách đọc code** (chưa tái hiện trực tiếp trên trình duyệt, nhưng luồng state được xác định rõ).
- **Mô tả:** Khi `date` đổi, `useEffect` bật `loading`, nhưng không xóa `rooms` cũ. Nếu fetch thất bại, `catch` chỉ set `error`; sau đó `loading = false` và màn hình vẫn render `card-grid` từ `rooms` cũ (`RoomsView.jsx:51-85`), kèm theo thông báo lỗi. Người dùng thấy dữ liệu khung giờ của ngày cũ dưới bộ lọc ngày mới; bấm `Đặt phòng này` sẽ truyền ngày mới (`onBookRoom(String(room.id), date)`) trong khi thẻ đang hiển thị dữ liệu cũ.
- **Cách tái hiện:** Mở `Phòng họp` ngày `15/03/2027` (thấy `Phòng Sen` có `09:00–10:00 đã đặt`). Bật DevTools → chặn request `/api/rooms?date=2027-03-16` (hoặc tắt server) → đổi bộ lọc sang `16/03/2027`. Màn hình hiện lỗi `Không tải được danh sách phòng` nhưng 3 thẻ phòng cũ vẫn hiển thị nguyên khung giờ `09:00–10:00 đã đặt` của ngày 15/03.
- **Đề xuất:** Xóa `rooms` khi bắt đầu fetch ngày mới hoặc ẩn danh sách thẻ khi có `error`.

---

### 6. [Thấp] Test phụ thuộc múi giờ máy chạy, có thể fail dù sản phẩm đúng

- **Vị trí:** `tests/booking.api.test.js:354-361` (hàm `localIsoDate`), `src/date.js:25-40`, `tests/booking.api.test.js:431-441,478`
- **Trạng thái:** **Đã xác nhận bằng cách đọc code/lý luận; chưa tái hiện trực tiếp trong môi trường hiện tại.**
- **Mô tả:** Server xác định “hôm nay” theo giờ Việt Nam cố định (`getCurrentLocalDateTime`, UTC+7), nhưng test `(2)` và `(3)` lại tạo ngày bằng `new Date()` theo múi giờ local của máy chạy test. Trên máy có múi giờ đi trước Việt Nam (ví dụ UTC+9 – Tokyo), vào khoảng 00:00–01:59 giờ local, `localIsoDate(0)` đã là ngày mai so với giờ Việt Nam:
  - `ongoingBooking` (`00:00–23:59` ngày local hôm nay) thực chất là lịch tương lai theo giờ Việt Nam → `PATCH /cancel` trả `200` thay vì `409`, làm test `(2)` fail ở `tests/booking.api.test.js:436-441`.
  - Trong test `(3)`, `ongoingOcc` tương tự bị server coi là tương lai nên bị hủy cùng `futureOcc`, làm `cancelledIds` khác kỳ vọng `[futureOcc.id]` ở `tests/booking.api.test.js:478`.
- **Đề xuất:** Dùng cùng helper `getCurrentLocalDateTime` của `src/date.js` để sinh ngày trong test thay vì `new Date()` local.

---

### 7. [Thấp – ghi nhận UX, không trái AGENTS trực tiếp] Bộ lọc ngày bị reset khi chuyển tab; prefill phòng/ngày cũ không được xóa

- **Vị trí:** `src/RoomsView.jsx:5`, `src/App.jsx:43-47`, `src/App.jsx:14-18`, `src/BookingForm.jsx:7-13`
- **Trạng thái:** **Đã xác nhận bằng cách đọc code.**
- **Mô tả:**
  - `RoomsView` khởi tạo `date = '2027-03-15'` cố định và bị unmount khi đổi tab (`App.jsx:46`); mỗi lần quay lại tab `Phòng họp`, bộ lọc ngày reset về `15/03/2027`, mất ngày người dùng đang xem.
  - `App` không reset `bookingPrefill` sau khi dùng; nếu người dùng đã bấm `Đặt phòng này` một lần rồi chuyển sang tab khác và bấm trực tiếp mục `Đặt phòng`, form vẫn prefill phòng/ngày cũ.
- **Cách tái hiện:** Ở `Phòng họp`, chọn ngày `16/03/2027` → bấm `Đặt phòng này` → sang tab `Lịch của tôi` → quay lại `Phòng họp`: bộ lọc trở về `15/03/2027`. Hoặc sau lần bấm `Đặt phòng này` đầu tiên, sang tab `Lịch của tôi` rồi bấm trực tiếp `Đặt phòng`: form vẫn điền sẵn phòng/ngày của lần trước.
- **Đề xuất:** Chỉ ghi nhận cải thiện UX, có thể nâng state bộ lọc ngày/prefill lên `App` nếu muốn giữ ngữ cảnh giữa các tab.

---

## Đề xuất ưu tiên xử lý

1. **Sửa ngay:**
   - Thêm `AND status = 'booked'` vào truy vấn `slotStmt` tại `server/index.js:87`.
   - Bổ sung test hồi quy cho `/api/rooms?date=...` sau khi hủy lịch, sau khi hủy rồi đặt lại, và với chuỗi lịch bị hủy `following`.
2. **Nên sửa sớm:**
   - Xử lý ngày rỗng/không hợp lệ ở cả API (`GET /api/rooms`) và UI `RoomsView`/`DateField` để không hiển thị nhầm `Còn trống cả ngày`; đảm bảo `Đặt phòng này` giữ đúng ngày đang lọc.
   - Xóa hoặc ẩn thẻ phòng cũ khi fetch đổi ngày bị lỗi (`RoomsView`).
3. **Chỉ ghi nhận:**
   - Chuẩn hóa helper ngày trong test theo giờ Việt Nam để tránh flaky theo múi giờ.
   - Cải thiện việc giữ trạng thái bộ lọc ngày/prefill khi chuyển tab.
