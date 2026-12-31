// Kiểm tra dữ liệu đầu vào của ứng viên

import type { NextFunction, Request, Response } from "express";
import Joi = require("joi");

// Kiểm tra thông tin đăng ký ứng viên
const registerPost = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const schema = Joi.object({
    fullName: Joi.string().required().min(5).max(50).messages({
      "string.empty": "Vui lòng nhập họ tên",
      "string.min": "Họ tên phải có ít nhất 5 ký tự",
      "string.max": "Họ tên không được vượt quá 50 ký tự",
    }),
    email: Joi.string().email().required().messages({
      "string.empty": "Vui lòng nhập email",
      "string.email": "Email không đúng định dạng",
    }),
    password: Joi.string()
      .required()
      .min(8)
      .custom((value, helpers) => {
        if (/[A-Z]/.test(value) === false) {
          return helpers.error("password.uppercase");
        }
        if (/[a-z]/.test(value) === false) {
          return helpers.error("password.lowercase");
        }
        if (/[0-9]/.test(value) === false) {
          return helpers.error("password.number");
        }
        if (/[~!@#$%^&*]/.test(value) === false) {
          return helpers.error("password.special");
        }
        return value;
      })
      .messages({
        "string.empty": "Vui lòng nhập mật khẩu",
        "string.min": "Mật khẩu phải có ít nhất 8 ký tự",
        "password.uppercase": "Mật khẩu phải có ít nhất một ký tự in hoa",
        "password.lowercase": "Mật khẩu phải có ít nhất một ký tự in thường",
        "password.number": "Mật khẩu phải có ít nhất một ký tự số",
        "password.special": "Mật khẩu phải có ít nhất một ký tự đặc biệt",
      }),
  });

  const { error } = schema.validate(req.body);
  if (error) {
    res.json({
      code: "error",
      message: error.details[0].message,
    });
    return;
  }

  next();
};

// Kiểm tra email và mật khẩu đăng nhập ứng viên
const loginPost = (req: Request, res: Response, next: NextFunction) => {
  const schema = Joi.object({
    email: Joi.string().email().required().messages({
      "string.empty": "Vui lòng nhập email",
      "string.email": "Email không đúng định dạng",
    }),
    password: Joi.string().required().messages({
      "string.empty": "Vui lòng nhập mật khẩu",
    }),
  });

  const { error } = schema.validate(req.body);
  if (error) {
    res.json({
      code: "error",
      message: error.details[0].message,
    });
    return;
  }

  next();
};

// Kiểm tra dữ liệu cập nhật hồ sơ ứng viên
const profilePatch = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const schema = Joi.object({
    fullName: Joi.string().required().min(5).max(50).messages({
      "string.empty": "Vui lòng nhập họ tên",
      "string.min": "Họ tên phải có ít nhất 5 ký tự",
      "string.max": "Họ tên không được vượt quá 50 ký tự",
    }),
    email: Joi.string().email().required().messages({
      "string.empty": "Vui lòng nhập email",
      "string.email": "Email không đúng định dạng",
    }),
    avatar: Joi.string().allow(""),
    phone: Joi.string().allow(""),
  });

  const { error } = schema.validate(req.body);
  if (error) {
    res.json({
      code: "error",
      message: error.details[0].message,
    });
    return;
  }

  next();
};


export = {
  registerPost,
  loginPost,
  profilePatch,
};
