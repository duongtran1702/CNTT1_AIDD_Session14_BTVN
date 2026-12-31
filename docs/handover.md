# Tài liệu bàn giao: Giặt Là Cô Ba

Người bàn giao: Trần Trí Dương (CNTT1)                     Ngày: 31/12/2026

## App làm gì

Ứng dụng web nội bộ cho tiệm Giặt Là Cô Ba giúp nhân viên:
- Ghi phiếu giặt mới (tên khách, SĐT 10 số bắt đầu bằng `0`, dịch vụ `Giặt` / `Giặt sấy` / `Giặt ủi`, số kg, tuỳ chọn **Giặt gấp**).
- Tự động tính tạm tính trên giao diện khớp với công thức lưu ở máy chủ: giảm `10%` từ `5 kg` trở lên (`weight >= 5`), sau đó cộng `+30%` nếu chọn `Giặt gấp` (hẹn trả trong ngày; phiếu thường hẹn sau 2 ngày).
- Tìm theo tên/SĐT, lọc theo trạng thái, cập nhật vòng đời phiếu và xem số phiếu đã trả cùng doanh thu trong ngày.

## Cách chạy và kiểm

- Yêu cầu: Node.js `>= 22.13.0` (dùng sẵn `node:sqlite` và `node:test`).
- Chạy bản sản xuất:
  ```bash
  npm install
  npm run build
  npm start
  ```
  Mở `http://localhost:4310`.
- Biến môi trường cần giữ nguyên:
  - `PORT`: cổng lắng nghe của máy chủ HTTP (mặc định `4310`).
  - `DB_PATH`: đường dẫn tệp SQLite (mặc định `shop.db` trong thư mục dự án).
- Chế độ dev UI: `npm run dev` (cổng `4311`, proxy `/api` về `4310`).
- Chạy kiểm thử tự động: `npm test` (chạy toàn bộ file test trong `tests/` bằng `node --test`, tạo DB tạm cô lập cho mỗi bài test).

## Sơ đồ

### Kiến trúc giao diện, máy chủ và cơ sở dữ liệu

```mermaid
flowchart LR
    U["Nhân viên tiệm"] --> UI["React UI (src/App.jsx -> dist/)"]
    UI -->|"dùng chung"| P["Hàm tính tiền (src/pricing.js)"]
    UI -->|"HTTP JSON /api/*"| S["Node HTTP Server (server.js :4310)"]
    S -->|"dùng chung"| P
    S -->|"node:sqlite"| DB[("SQLite DB (shop.db / DB_PATH)")]
```

### Vòng đời của một phiếu giặt

```mermaid
stateDiagram-v2
    [*] --> received: "POST /api/orders (Mới nhận)"
    received --> washing: "Chuyển: Đang giặt"
    received --> cancelled: "Huỷ"
    washing --> ready: "Chuyển: Chờ trả"
    ready --> delivered: "Chuyển: Đã trả (ghi deliveredDate)"
    cancelled --> [*]
    delivered --> [*]
```

Ba điều agent giải thích mà tôi đã tự đối chiếu:

| Điều agent nói | Tôi kiểm bằng cách | Đúng hay sai |
|---|---|---|
| Máy chủ chạy ở cổng `4310` và phục vụ giao diện từ `dist/` (`server.js:9, 122-131`) | Chạy `npm run build` rồi `npm start`, thấy log `Dang chay o http://localhost:4310` và mở trình duyệt thấy đầy đủ giao diện `Giặt Là Cô Ba` | Đúng |
| Dữ liệu lưu trong `shop.db` bằng `node:sqlite`, lúc khởi tạo có sẵn 4 phiếu mẫu (`#1`–`#4`), trong đó `#4 Chị Hạnh` (5 kg Giặt sấy) lưu `100.000 đ` | Mở web `http://localhost:4310/` kiểm danh sách ban đầu, thấy đúng `#1 Anh Dũng` đến `#4 Chị Hạnh`, thẻ `#4` hiển thị `Giặt sấy 5 kg · 100.000 đ` | Đúng |
| Công thức tạm tính ở `src/App.jsx` dùng `w >= 5` nhưng `server.js` dùng `weight > 5` nên đơn đúng `5 kg` tạm tính `90.000 đ` nhưng lưu thành `100.000 đ` | Mở web nhập phiếu `Chị Thảo` (`0901222333`, `Giặt sấy`, `5 kg`), chụp `docs/evidence/01-bug-preview-90k.png` (`Tạm tính: 90.000 đ`) và `02-bug-saved-100k.png` (`#5` lưu `100.000 đ`) | Đúng |

## README cũ sai ở đâu

Đối chiếu `README.md` gốc ở commit `e4b4927` với mã nguồn thực tế:

1. **Lệnh chạy**: README cũ ghi `npm run server`, thực tế không có script `server` trong `package.json` — phải chạy `npm run build` rồi `npm start` (hoặc `npm run dev` khi phát triển).
2. **Cổng chạy**: README cũ ghi `http://localhost:3000`, thực tế `server.js` chạy cổng `4310` (`PORT || 4310`, Vite dev cổng `4311`).
3. **Ngưỡng giảm giá**: README cũ ghi `Giam 10% cho don tu 10 kg`, thực tế logic UI/nghiệp vụ là giảm 10% từ `5 kg`.
4. **Trạng thái phiếu**: README cũ ghi chỉ có 3 trạng thái (`dang nhan -> dang giat -> da tra`), thực tế có 5 trạng thái (`received`, `washing`, `ready`, `delivered`, `cancelled`).
5. **Xuất CSV**: README cũ ghi `Xuat file CSV doanh thu cuoi thang`, thực tế chức năng export CSV đã bị xoá và thay bằng báo cáo doanh thu ngày `GET /api/report`.
6. **Nơi lưu dữ liệu**: README cũ ghi `Luu trong file data.json`, thực tế dùng SQLite (`node:sqlite`, tệp `shop.db` hoặc `DB_PATH`).
7. **Thiếu thông tin mới**: chưa mô tả tính năng `Giặt gấp` (`express`) và lệnh `npm test`.

## Phiếu lỗi #7

- **Cách tái hiện**: Mở web ở bản gốc `e4b4927`, nhập `Chị Thảo`, SĐT `0901222333`, dịch vụ `Giặt sấy`, số kg `5`. Trên form hiện `Tạm tính: 90.000 đ` (`docs/evidence/01-bug-preview-90k.png`), nhưng khi bấm `Lưu phiếu`, máy chủ trả về và hiển thị `#5 Chị Thảo` thành tiền `100.000 đ` (`docs/evidence/02-bug-saved-100k.png`).
- **Nguyên nhân (lời của tôi)**: Bên giao diện (`src/App.jsx`) kiểm `w >= 5` để giảm 10%, còn bên máy chủ (`server.js`) kiểm `weight > 5` nên đơn đúng `5 kg` không được giảm khi lưu vào SQLite.
- **Đã sửa gì**:
  - Thêm script `"test": "node --test"` vào `package.json`, viết bộ test `tests/orders.test.js` tái hiện lỗi `5 kg` (`wash_dry` -> `90000`).
  - Sửa `server.js` từ `weight > 5` thành `weight >= 5` (commit `2b26b77`).
- **Test đỏ trước, xanh sau (dán kết quả)**:
  - Lúc chưa sửa (`docs/evidence/03-bug7-red-test.txt`):
    ```text
    ▶ Laundry shop API - existing behavior & bug #7
      ✖ reproduces bug #7: applies 10% discount when weight is exactly 5 kg (21.8032ms)
      ✔ does not apply discount below 5 kg and applies 10% above 5 kg (17.2167ms)
      ✔ validates fields and handles status lifecycle & daily report (39.0321ms)
    ✖ Laundry shop API - existing behavior & bug #7 (325.076ms)
    ℹ tests 3
    ℹ pass 2
    ℹ fail 1
    AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
    100000 !== 90000
    ```
  - Sau khi sửa `server.js` (`docs/evidence/04-bug7-green-test.txt`):
    ```text
    ▶ Laundry shop API - existing behavior & bug #7
      ✔ reproduces bug #7: applies 10% discount when weight is exactly 5 kg (37.1043ms)
      ✔ does not apply discount below 5 kg and applies 10% above 5 kg (16.7332ms)
      ✔ validates fields and handles status lifecycle & daily report (37.3575ms)
    ✔ Laundry shop API - existing behavior & bug #7 (320.2576ms)
    ℹ tests 3
    ℹ pass 3
    ℹ fail 0
    ```
- **Phiếu đã lưu sai trước đó: xử lý thế nào, ai quyết**: Trong `shop.db` hiện có 2 phiếu cũ lưu ở mức `100.000 đ` là `#4 Chị Hạnh` (dữ liệu gốc) và `#5 Chị Thảo` (lưu lúc tái hiện lỗi). Hai bản ghi này **được giữ nguyên** để không tự ý thay đổi số liệu lịch sử khi chưa có xác nhận thu/hoàn tiền của **chủ tiệm Cô Ba**; cô Ba sẽ là người quyết định giữ nguyên hay hoàn lại `10.000 đ/phiếu` khi khách đến nhận đồ.

## Yêu cầu đổi: giặt gấp

- **Đã đổi gì**:
  - Tách công thức tính giá dùng chung vào `src/pricing.js` (`SERVICE_PRICES`, `calculateOrderTotal(service, weight, express = false)`): giảm `10%` nếu `weight >= 5`, sau đó cộng `30%` nếu `express === true`, làm tròn bằng `Math.round`, và trả `0` với đầu vào không hợp lệ/không hữu hạn (`!Number.isFinite`).
  - Cập nhật `server.js`: thêm cột `express INTEGER NOT NULL DEFAULT 0` (tự migrate nếu DB cũ chưa có), kiểm tra kiểu boolean cho `b.express` (trả `400` nếu sai kiểu, mặc định `false`), trả trường `express` kiểu boolean qua `toJson`, hẹn trả trong ngày (`pickupDate === receivedDate`) khi `express = true` (dùng cùng mốc thời gian để tránh lệch qua nửa đêm) và `day(2)` khi thường.
  - Cập nhật `src/App.jsx` & `src/style.css`: thêm checkbox `Giặt gấp`, nối `Tạm tính` trực tiếp với `calculateOrderTotal` để luôn khớp máy chủ, reset `express: false` sau khi lưu và gắn nhãn `GẤP` màu đỏ trên thẻ phiếu gấp.
  - Commit `9954e88` (tính năng chính) và `dfc3a12` (các điểm siết lại sau review).
- **Dữ liệu cũ được giữ bằng cách nào, tôi đã thử ra sao**:
  - Trước khi chạy bản mới trên dữ liệu cũ, đã sao lưu `shop.db` ra bản dự phòng (`../shop.db.backup`) trước khi migrate.
  - `server.js` kiểm tra `PRAGMA table_info(orders)` và chỉ chạy `ALTER TABLE orders ADD COLUMN express INTEGER NOT NULL DEFAULT 0` khi thiếu cột, không sửa `total` hay `pickup_date` của bất kỳ dòng cũ nào.
  - Đã kiểm chứng cả bằng test tự động (`migrates legacy shop.db without express column and preserves old orders untouched` trong `tests/orders.test.js`) và chạy trực tiếp trên `shop.db` cũ ở `http://localhost:4310/`: các phiếu `#1`–`#5` còn nguyên dữ liệu (`#4 Chị Hạnh` và `#5 Chị Thảo` vẫn `100.000 đ`, không có nhãn `GẤP`), tạo phiếu mới `#6 Anh Minh` 5 kg Giặt sấy Giặt gấp tạm tính và lưu đúng `117.000 đ`, `Nhận 31/12/2026 · Hẹn trả 31/12/2026` kèm nhãn `GẤP` (`docs/evidence/07-express-web.png`).
- **Cách quay lại bản trước**:
  1. Dừng server đang chạy (`Ctrl + C`).
  2. Khôi phục mã nguồn về commit trước tính năng giặt gấp: `git checkout 2b26b77`.
  3. Phục hồi tệp cơ sở dữ liệu dự phòng `shop.db.backup` đè lại thành `shop.db`.
  4. Chạy `npm run build && npm start`.

## Rủi ro và nợ kỹ thuật (chưa làm)

Từ kết quả review độc lập trên toàn bộ diff từ `e4b4927`, đã xử lý ngay các lỗi nhỏ an toàn ở commit `dfc3a12` (chặn `Infinity` trong `calculateOrderTotal`, thống nhất mốc `Date` khi tạo phiếu qua nửa đêm, bổ sung test `express: false`, `express` sai kiểu `400` và kiểm tra `+2` ngày), còn các điểm sau được giữ lại làm rủi ro/nợ kỹ thuật để tránh đổi quá phạm vi:

1. **Bản ghi seed `#4 Chị Hạnh` trong `server.js` và phiếu `#4`, `#5` trong `shop.db`**: vẫn mang giá cũ `100.000 đ` (chỉ sửa hoặc hoàn tiền khi cô Ba quyết định).
2. **Sắp xếp và lọc ưu tiên đơn `GẤP`**: danh sách hiện chỉ gắn nhãn `GẤP` nổi bật và vẫn sắp xếp `ORDER BY id DESC`; chưa đẩy đơn gấp lên đầu danh sách hoặc thêm bộ lọc riêng cho đơn gấp.
3. **Kiểm thử tự động cho giao diện React (`src/App.jsx`)**: hiện mới có unit/integration test cho `src/pricing.js` và API `server.js` (`8/8` xanh), giao diện web mới được kiểm thủ công qua trình duyệt chứ chưa có component/E2E test tự động.
4. **Rủi ro lệch `dist/` khi chạy `npm start`**: `dist/` không đưa vào Git nên sau khi `git pull` bắt buộc chạy `npm run build` trước `npm start` (không gắn `prestart` để tránh làm chậm `npm start` và quy trình kiểm tự động).
5. **Nợ kỹ thuật tồn đọng ở UI & API cũ**:
   - Thông báo thành công (`Đã lưu phiếu #...`) dùng chung class `.msg` màu đỏ lỗi (`src/App.jsx`, `src/style.css`).
   - Ô nhập số kg trên form chưa đặt `min`/`max` (`<= 100`) ở phía HTML, và nút `Lưu phiếu` chưa khoá tạm để chống bấm đúp khi mạng chậm.
   - Tìm kiếm `?q=` trên `server.js` gọi `.toLowerCase()` trực tiếp trên `customer`/`phone` (nếu sau này có giá trị `NULL` sẽ lỗi).
   - `weight` trên server ép kiểu `Number(b.weight)` nên giá trị boolean hoặc số lẻ nhỏ (`0.001`) vẫn lọt qua.
