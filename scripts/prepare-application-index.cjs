// Kiểm tra và chuẩn bị chỉ mục đơn ứng tuyển

// Chạy mặc định chỉ kiểm tra. Dùng --apply sau khi tạm dừng ghi đơn từ bản cũ.
require("dotenv").config();
const mongoose = require("mongoose");
require("ts-node/register");
const { applicationIndexName, applicationIndexKeys, applicationIndexFilter, applicationStatuses, activeApplicationStatuses } = require("../helpers/application-status.helper");

const validId = { $type: "string", $regex: /^[a-f0-9]{24}$/ };
const identified = { userId: { $exists: true, $ne: null } };
const validIdentity = { userId: validId, jobId: validId };
const invalidIdentity = { ...identified, $nor: [validIdentity] };
const invalidStatus = { ...validIdentity, status: { $exists: true, $nin: [null, ...applicationStatuses] } };
const activeStatus = { ...validIdentity, status: { $in: [null, ...activeApplicationStatuses] } };

// Kiểm tra dữ liệu hiện có trước khi chuẩn bị chỉ mục
async function inspect(collection) {
  const [legacy, invalidIds, invalidStatuses, duplicates] = await Promise.all([
    collection.countDocuments({ userId: null }),
    collection.countDocuments(invalidIdentity),
    collection.countDocuments(invalidStatus),
    collection.aggregate([
      { $match: activeStatus },
      { $group: { _id: { userId: "$userId", jobId: "$jobId" }, count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } },
      { $limit: 101 },
    ]).toArray(),
  ]);
  return { legacy, invalidIds, invalidStatuses, duplicates };
}

// Chuẩn bị dữ liệu và chỉ mục theo kết quả kiểm tra
async function prepare(collection, apply = false) {
  const report = await inspect(collection);
  if (report.invalidIds || report.invalidStatuses || report.duplicates.length) {
    return { ...report, blocked: true, applied: false };
  }
  if (!apply) return { ...report, blocked: false, applied: false };

  // Chỉ bổ sung cờ cho đơn có hai ID hợp lệ, giữ nguyên đơn cũ chưa xác minh.
  const updated = await collection.updateMany(validIdentity, [
    { $set: { isActive: { $in: [{ $ifNull: ["$status", "initial"] }, activeApplicationStatuses] } } },
  ]);
  // Kiểm tra lại trước khi tạo chỉ mục. Khi triển khai cần dừng ghi từ bản cũ.
  const checked = await inspect(collection);
  if (checked.invalidIds || checked.invalidStatuses || checked.duplicates.length) {
    return { ...checked, blocked: true, applied: false, flagsUpdated: updated.modifiedCount };
  }
  await collection.createIndex(applicationIndexKeys, {
    name: applicationIndexName, unique: true, partialFilterExpression: applicationIndexFilter,
  });
  await collection.createIndex({ userId: 1 });
  await collection.createIndex({ companyId: 1 });
  return { ...checked, blocked: false, applied: true, flagsUpdated: updated.modifiedCount };
}

// Thực hiện các bước kiểm tra và chuẩn bị chỉ mục đơn ứng tuyển
async function main() {
  if (!process.env.DATABASE) throw new Error("Thiếu DATABASE");
  await mongoose.connect(process.env.DATABASE, { serverSelectionTimeoutMS: 10000, autoIndex: false, autoCreate: false });
  try {
    const result = await prepare(mongoose.connection.collection("cvs"), process.argv.includes("--apply"));
    console.log(JSON.stringify(result, null, 2));
    if (result.blocked) process.exitCode = 2;
  } finally {
    await mongoose.disconnect();
  }
}

module.exports = { inspect, prepare };
if (require.main === module) main().catch((error) => {
  console.error("Không thể chuẩn bị chỉ mục. Kiểm tra kết nối và quyền MongoDB.", error.code || error.name);
  process.exitCode = 1;
});
