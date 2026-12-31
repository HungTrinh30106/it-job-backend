// Mô hình quan hệ ứng viên lưu việc

import mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AccountUser",
      required: true,
    },
    jobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Jobs",
      required: true,
    },
  },
  { timestamps: true, autoIndex: true },
);

schema.index({ userId: 1, jobId: 1 }, { unique: true });
schema.index({ userId: 1, createdAt: -1, _id: -1 });

const SavedJob = mongoose.model("SavedJob", schema, "saved-jobs");
export = SavedJob;
