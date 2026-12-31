// Xác thực tài khoản từ token trong cookie

import type { NextFunction, Request, Response } from "express";
import jwt = require("jsonwebtoken");
import type { AccountRequest } from "../interfaces/request.interface";
import AccountUser = require("../models/account-user.model");
import AccountCompany = require("../models/account-company.model");

// Xác thực token và gắn tài khoản ứng viên vào request
const verifyTokenUser = async (
  req: AccountRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const token = req.cookies.token;

    if (!token) {
      res.json({
        code: "error",
        message: "Vui lòng gửi kèm token",
      });
      return;
    }

    const decoded = jwt.verify(
      token,
      `${process.env.JWT_SECRET_KEY}`,
    ) as jwt.JwtPayload;
    const { id, email, type } = decoded;

    if (type != "user") {
      res.clearCookie("token");
      res.json({
        code: "error",
        message: "Token không hợp lệ",
      });
      return;
    }

    const existAccount = await AccountUser.findOne({
      _id: id,
      email: email,
    });

    if (!existAccount) {
      res.clearCookie("token");
      res.json({
        code: "error",
        message: "Token không hợp lệ",
      });
      return;
    }

    req.account = existAccount;

    next();
  } catch (error) {
    console.log(error);
    res.clearCookie("token");
    res.json({
      code: "error",
      message: "Đã có lỗi xảy ra",
    });
  }
};

// Xác thực token và gắn tài khoản doanh nghiệp vào request
const verifyTokenCompany = async (
  req: AccountRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const token = req.cookies.token;

    if (!token) {
      res.json({
        code: "error",
        message: "Vui lòng gửi kèm token",
      });
      return;
    }

    const decoded = jwt.verify(
      token,
      `${process.env.JWT_SECRET_KEY}`,
    ) as jwt.JwtPayload;
    const { id, email, type } = decoded;

    if (type != "company") {
      res.clearCookie("token");
      res.json({
        code: "error",
        message: "Token không hợp lệ",
      });
      return;
    }

    const existAccount = await AccountCompany.findOne({
      _id: id,
      email: email,
    });

    if (!existAccount) {
      res.clearCookie("token");
      res.json({
        code: "error",
        message: "Token không hợp lệ",
      });
      return;
    }

    req.account = existAccount;

    next();
  } catch (error) {
    console.log(error);
    res.clearCookie("token");
    res.json({
      code: "error",
      message: "Đã có lỗi xảy ra",
    });
  }
};


export = {
  verifyTokenUser,
  verifyTokenCompany,
};
