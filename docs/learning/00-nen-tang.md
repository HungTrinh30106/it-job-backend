# Nền tảng để đọc các bài UP

Đọc bài này trước nếu bạn thấy các từ trong UP còn lạ.

## 1. Biến, object và mảng

Biến lưu một giá trị. Object gom các trường có tên. Mảng chứa nhiều phần tử theo thứ tự.

~~~js
const name = "An";                       // chuỗi
const user = { name: "An", age: 22 };   // object
const jobs = ["React", "Node"];        // mảng
user.name;                              // "An"
jobs[0];                                // "React"
~~~

Dấu chấm đọc một trường của object. Chỉ số mảng bắt đầu từ 0.

## 2. Hàm và điều kiện

Hàm nhận đầu vào, xử lý và có thể trả kết quả bằng return. if chạy phần code khi điều kiện đúng.

~~~js
function isAdult(age) {
  if (age < 18) return false;
  return true;
}
isAdult(22); // true
~~~

Trong TypeScript, age: number mô tả kiểu tham số. Kiểu giúp phát hiện lỗi lúc kiểm tra code, dữ liệu từ HTTP vẫn cần được xác thực khi chạy.

## 3. Request và response

Frontend gửi request đến backend. Express cung cấp req để đọc dữ liệu và res để trả kết quả. req.params.id lấy ID trên đường dẫn /job/detail/:id. req.query đọc phần sau dấu ?. req.body chứa dữ liệu gửi trong thân request.

~~~ts
router.get("/hello/:name", (req, res) => {
  res.json({ message: "Xin chào " + req.params.name });
});
~~~

Gửi GET /hello/An sẽ nhận JSON có message là Xin chào An.

## 4. Promise, async và await

Truy vấn database cần thời gian. Một Promise đại diện cho kết quả sẽ có sau. async làm hàm trả Promise. await chờ kết quả trước khi chạy dòng tiếp theo trong hàm đó.

~~~ts
const job = await Jobs.findById(jobId);
if (!job) {
  return res.status(404).json({ code: "error" });
}
~~~

Nếu truy vấn gặp lỗi, try/catch có thể xử lý. await không làm dừng toàn bộ server.

## 5. MongoDB và Mongoose

Database chứa collection, collection chứa document. Document gần giống object. Mongoose giúp ứng dụng mô tả schema và truy vấn bằng model.

~~~ts
const job = await Jobs.findOne({ title: "React Developer" });
~~~

findOne lấy một document phù hợp hoặc null. find thường trả danh sách. _id định danh document. ID tham chiếu giúp nối dữ liệu giữa các collection.

## 6. Cách đọc test

Test chuẩn bị dữ liệu, gọi hàm rồi so sánh kết quả mong đợi. assert.equal báo lỗi nếu hai giá trị không bằng nhau.

~~~js
const assert = require("node:assert/strict");
assert.equal(2 + 3, 5);
~~~

Thử đổi 5 thành 6 trong ví dụ riêng để thấy vì sao kiểm tra thất bại. Các bài UP có câu hỏi tự kiểm tra và đáp án ở cuối.

## Thứ tự đọc gợi ý

Đọc bài nền tảng này, sau đó mở UP01 đến UP09. Mỗi bài nối lý thuyết với file code và ví dụ của project.
