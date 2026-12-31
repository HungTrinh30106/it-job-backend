// Kiểm tra chỉ mục chống trùng đơn ứng tuyển

import CV = require("../models/cv.model");
import applicationStatusHelper = require("./application-status.helper");

// Kiểm tra cấu hình chỉ mục duy nhất của đơn
const hasApplicationUniqueIndex = async (): Promise<boolean> => {
  try {
    const indexes = await CV.collection.indexes();
    return indexes.some((index) => index.name === applicationStatusHelper.applicationIndexName && index.unique === true &&
      Object.keys(index.key).join(",") === "userId,jobId" && index.key.userId === 1 && index.key.jobId === 1 &&
      Object.keys(index.partialFilterExpression || {}).length === 3 && index.partialFilterExpression?.isActive === true &&
      index.partialFilterExpression?.userId?.$type === "string" && index.partialFilterExpression?.jobId?.$type === "string");
  } catch (error) {
    if ((error as { code?: number }).code === 26) return false;
    throw error;
  }
};

// Kiểm tra chỉ mục và dữ liệu của cặp ứng viên, tin
const isApplicationIndexReadyForPair = async (userId: string, jobId: string): Promise<boolean> => {
  if (!await hasApplicationUniqueIndex()) return false;
  // Bản cũ có thể vừa ghi đơn chưa có cờ. Không nhận thêm cho cặp đó trước khi chuẩn bị lại.
  const unprepared = await CV.collection.findOne({
    userId, jobId,
    $expr: { $ne: [
      { $ifNull: ["$isActive", null] },
      { $in: [{ $ifNull: ["$status", "initial"] }, applicationStatusHelper.activeApplicationStatuses] },
    ] },
  }, { projection: { _id: 1 } });
  return !unprepared;
};


export = {
  hasApplicationUniqueIndex,
  isApplicationIndexReadyForPair,
};
