// Mô hình tài khoản ứng viên

import mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    fullName: String,
    email: String,
    password: String,
    avatar: String,
    phone: String,
  },
  {
    timestamps: true,
  },
);

const AccountUser = mongoose.model("AccountUser", schema, "accounts-user");

export = AccountUser;
