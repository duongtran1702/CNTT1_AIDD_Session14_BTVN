# Quản lý tiệm Giặt Là Cô Ba

Ứng dụng web ghi phiếu nhận đồ, tính tiền, theo dõi trạng thái xử lý và xem báo cáo doanh thu trong ngày cho tiệm Giặt Là Cô Ba.

## Yêu cầu môi trường

- Node.js `>= 22.13.0` (sử dụng `node:sqlite` và `node:test` tích hợp sẵn)

## Cài đặt, build và chạy

```bash
npm install
npm run build
npm start
```

Mở trình duyệt tại `http://localhost:4310` (mặc định `PORT=4310`, cơ sở dữ liệu `DB_PATH=./shop.db`).

Các lệnh khác:

- Chế độ phát triển giao diện (Vite dev server ở cổng `4311`, proxy `/api` về `http://localhost:4310`):

  ```bash
  npm run dev
  ```

- Chạy kiểm thử tự động:

  ```bash
  npm test
  ```

## Chức năng hiện có

- **Tạo phiếu giặt**: nhập tên khách, số điện thoại (`0xxxxxxxxx`, 10 số), chọn dịch vụ, nhập số kg (`0 < kg <= 100`), tuỳ chọn **Giặt gấp**:
  - `wash` (**Giặt**): `15.000 đ/kg`
  - `wash_dry` (**Giặt sấy**): `20.000 đ/kg`
  - `wash_iron` (**Giặt ủi**): `30.000 đ/kg`
  - **Giảm giá**: giảm `10%` cho đơn từ `5 kg` trở lên (`weight >= 5`), tính trước khi cộng phụ phí gấp.
  - **Giặt gấp (`express`)**: phụ phí `+30%` trên giá sau giảm (làm tròn `Math.round`), hẹn trả trong ngày (`pickupDate === receivedDate`), hiển thị nhãn `GẤP` trên thẻ phiếu. Phiếu thường hẹn trả sau `2` ngày.
  - Tạm tính trên giao diện và thành tiền lưu ở máy chủ dùng chung hàm `calculateOrderTotal` trong `src/pricing.js`.
- **Tìm kiếm & lọc**: tìm theo tên khách hoặc số điện thoại (`?q=...`), lọc theo trạng thái (`?status=...`).
- **Vòng đời trạng thái phiếu**:
  - `received` (Mới nhận) -> `washing` (Đang giặt) hoặc `cancelled` (Đã huỷ)
  - `washing` (Đang giặt) -> `ready` (Chờ trả)
  - `ready` (Chờ trả) -> `delivered` (Đã trả, ghi nhận `deliveredDate`)
- **Báo cáo trong ngày**: hiển thị số phiếu đã trả và tổng doanh thu theo ngày (`GET /api/report?date=YYYY-MM-DD`).

## API & Lưu trữ

- **Cơ sở dữ liệu SQLite**: bảng `orders` trong `shop.db` (hoặc tệp chỉ định qua biến môi trường `DB_PATH`). Khi chạy với `shop.db` cũ chưa có cột `express`, `server.js` tự kiểm tra `PRAGMA table_info(orders)` và bổ sung cột `express INTEGER NOT NULL DEFAULT 0`, giữ nguyên dữ liệu cũ.
- **API chính**:
  - `GET /api/orders?q=&status=`: danh sách phiếu (mới nhất trước).
  - `POST /api/orders`: tạo phiếu mới (nhận thêm trường tuỳ chọn `express` kiểu boolean, mặc định `false`; trả về đầy đủ thông tin gồm `express`).
  - `POST /api/orders/:id/status`: chuyển trạng thái hợp lệ.
  - `GET /api/report?date=`: báo cáo số phiếu đã giao và doanh thu theo ngày.
