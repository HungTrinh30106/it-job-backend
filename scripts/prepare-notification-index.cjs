// Tạo chỉ mục người nhận thông báo

require("dotenv").config();
const { MongoClient } = require("mongoose").mongo;

// Thực hiện các bước tạo chỉ mục người nhận thông báo
async function main() {
  if (!process.env.DATABASE) throw new Error("Thiếu DATABASE");
  const client = new MongoClient(process.env.DATABASE);
  try {
    await client.connect();
    await client.db().collection("cvs").createIndex(
      { "notifications.recipientRole": 1, "notifications.recipientId": 1 },
      { name: "application_notification_recipient" },
    );
    console.log("Đã chuẩn bị chỉ mục thông báo");
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error("Không tạo được chỉ mục thông báo", error.code || error.name);
  process.exitCode = 1;
});
