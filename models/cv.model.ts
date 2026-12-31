// Mô hình đơn ứng tuyển và thông báo liên quan

import mongoose = require("mongoose");
import applicationStatusHelper = require("../helpers/application-status.helper");

const notificationSchema = new mongoose.Schema({
  recipientId: { type: String, required: true },
  recipientRole: { type: String, enum: ["user", "company"], required: true },
  type: {
    type: String,
    enum: ["application_received", "application_status_changed", "application_withdrawn"],
    required: true,
  },
  status: String,
  jobTitle: String,
  createdAt: { type: Date, default: Date.now },
  readAt: { type: Date, default: null },
});

// Mỗi mốc được ghi khi đơn thực sự đổi trạng thái.
const statusHistorySchema = new mongoose.Schema({
  fromStatus: { type: String, default: null, enum: [...applicationStatusHelper.applicationStatuses, null] },
  toStatus: { type: String, required: true, enum: applicationStatusHelper.applicationStatuses },
  actorId: { type: String, required: true },
  actorRole: { type: String, required: true, enum: ["user", "company"] },
  changedAt: { type: Date, default: Date.now, required: true },
}, { _id: false });

const schema = new mongoose.Schema(
  {
    userId: { type: String, index: true },
    companyId: { type: String, index: true },
    fullName: String,
    jobId: String,
    isActive: { type: Boolean, default: true },
    withdrawnAt: Date,
    email: String,
    phone: String,
    fileCV: String,
    coverLetter: { type: String, trim: true, default: "", maxlength: 2000 },
    notifications: { type: [notificationSchema], default: [] },
    statusHistory: { type: [statusHistorySchema], default: [] },
    viewed: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: applicationStatusHelper.applicationStatuses,
      default: "initial",
    },
  },
  {
    timestamps: true,
    autoIndex: false,
  },
);

// Chạy công cụ chuẩn bị dữ liệu trước khi tạo chỉ mục này trong MongoDB.
schema.index(applicationStatusHelper.applicationIndexKeys, {
  name: applicationStatusHelper.applicationIndexName,
  unique: true,
  partialFilterExpression: applicationStatusHelper.applicationIndexFilter,
});
schema.index(
  { "notifications.recipientRole": 1, "notifications.recipientId": 1 },
  { name: "application_notification_recipient" },
);

const CV = mongoose.model("CV", schema, "cvs");

export = CV;
