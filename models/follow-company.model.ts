// Mô hình quan hệ ứng viên theo dõi doanh nghiệp

import mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AccountUser",
      required: true,
    },
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AccountCompany",
      required: true,
    },
  },
  { timestamps: true, autoIndex: true },
);

schema.index({ userId: 1, companyId: 1 }, { unique: true });
schema.index({ userId: 1, createdAt: -1, _id: -1 });

const FollowCompany = mongoose.model("FollowCompany", schema, "follow-companies");
export = FollowCompany;
