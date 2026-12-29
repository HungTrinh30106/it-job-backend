import mongoose from "mongoose";
import { applicationIndexFilter, applicationIndexKeys, applicationIndexName } from "../helpers/application-status.helper";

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
    viewed: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      default: "initial",
    },
  },
  {
    timestamps: true,
    autoIndex: false,
  },
);

// Chạy công cụ chuẩn bị dữ liệu trước khi tạo chỉ mục này trong MongoDB.
schema.index(applicationIndexKeys, {
  name: applicationIndexName,
  unique: true,
  partialFilterExpression: applicationIndexFilter,
});

const CV = mongoose.model("CV", schema, "cvs");

export default CV;
