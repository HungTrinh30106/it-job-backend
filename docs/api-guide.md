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

## Chỉ mục đơn ứng tuyển

Trước khi chạy bản backend có UP15, tạm dừng các bản cũ đang ghi đơn ứng tuyển.
Chạy `yarn applications:check` để kiểm tra dữ liệu. Lệnh chỉ đọc.
Nếu báo ID, trạng thái không hợp lệ hoặc đơn trùng, kiểm tra và xử lý dữ liệu
với chủ dự án trước khi tiếp tục. Công cụ không tự xóa đơn.

Chạy `yarn applications:prepare` để bổ sung cờ hiệu lực cho đơn có đủ ID
và tạo chỉ mục duy nhất. Sau đó chạy `yarn build` rồi khởi động backend mới.
Đơn cũ thiếu ID ứng viên được giữ nguyên. Khi đổi môi trường hoặc cơ sở dữ liệu,
chạy lại bước kiểm tra và chuẩn bị. API sẽ tạm từ chối ứng tuyển nếu chưa có
chỉ mục hoặc phát hiện đơn của cặp ID chưa được chuẩn bị.

## Rút đơn ứng tuyển

Ứng viên đăng nhập gọi `PATCH /user/cv/withdraw/{id}` để rút đơn đang chờ xét.
Đơn được giữ với trạng thái `withdrawn` và thời điểm rút. Chỉ đơn có ID
ứng viên đã xác thực mới được rút. Sau khi rút, ứng viên có thể nộp lại nếu
tin vẫn nhận đơn. Đường dẫn DELETE cũ của ứng viên cũng thực hiện thao tác rút.
Doanh nghiệp không thể xóa hoặc đổi trạng thái đơn đã rút.

## Danh sách việc đã lưu

`GET /user/saved-jobs` chỉ đếm và trả các tin còn xuất bản. Bản ghi lưu
của tin đã xóa hoặc ngừng xuất bản được giữ lại, nhưng không xuất hiện trong
danh sách. Nếu trang yêu cầu vượt quá trang cuối, API trả trang cuối hiện có.

## Thư ứng tuyển

Khi gọi `POST /job/apply` bằng multipart, có thể gửi thêm `coverLetter`
dạng văn bản tối đa 2.000 ký tự. Khoảng trắng ở hai đầu được bỏ khi lưu.
Thư được trả về trong chi tiết đơn của ứng viên và doanh nghiệp có quyền xem.
Đơn cũ chưa có thư trả chuỗi rỗng.

## Thông báo ứng tuyển

Thông báo được lưu trong đơn ứng tuyển và chỉ tạo cho thao tác mới. Doanh
nghiệp nhận thông báo khi có đơn mới hoặc khi ứng viên rút đơn. Ứng viên nhận
thông báo khi doanh nghiệp đổi trạng thái. Đơn cũ thiếu ID ứng viên không thể
gửi thông báo tới tài khoản chưa xác minh.

Ứng viên dùng `GET /user/notifications`, doanh nghiệp dùng
`GET /company/notifications`. Thêm `/unread-count` để đếm chưa đọc.
Gọi `PATCH /user/notifications/{id}/read` hoặc đường dẫn tương ứng của
doanh nghiệp để đánh dấu đã đọc. Mỗi API chỉ truy cập thông báo của tài khoản
đã xác thực.

Sau khi triển khai, có thể chạy `yarn notifications:prepare` để tạo chỉ mục
tra cứu người nhận trong MongoDB. Lệnh tạo chỉ mục, không sửa đơn cũ.
Ứng dụng vẫn hoạt động khi chưa tạo chỉ mục, nhưng truy vấn có thể chậm hơn.
