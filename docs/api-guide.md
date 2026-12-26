# Tài liệu API

Chạy backend bằng `npm run dev` và mở `http://localhost:4000/api-docs/`.
Nếu đặt PORT khác, thay 4000 bằng cổng tương ứng. Bản JSON nằm tại
`/api-docs/openapi.json`.

Trong Swagger UI, mở một endpoint, chọn **Try it out**, nhập tham số rồi
chọn **Execute**. Các API cần đăng nhập sử dụng cookie `token`. Gọi API
đăng nhập cùng nguồn để trình duyệt nhận cookie trước khi thử API được bảo vệ.
Các thao tác tạo, sửa và xóa có thể thay đổi dữ liệu thật. Nên dùng cơ sở dữ
liệu thử nghiệm.

Khi thay đổi router, cập nhật `docs/openapi.json` và chạy
`node --test tests/openapi.test.cjs` để kiểm tra đường dẫn, tham chiếu và
việc phục vụ Swagger UI. Một số API trả HTTP 200 ngay cả khi xử lý thất bại,
vì vậy hãy kiểm tra thêm trường `code` trong phản hồi.
