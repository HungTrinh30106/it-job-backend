// Kiểm tra dữ liệu đầu vào của doanh nghiệp

import type { NextFunction, Request, Response } from "express";
import Joi = require("joi");

// Kiểm tra thông tin đăng ký doanh nghiệp
const registerPost = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const schema = Joi.object({
    companyName: Joi.string().required().max(255).messages({
      "string.empty": "Vui lòng nhập tên công ty",
      "string.max": "Tên công ty không được vượt quá 255 ký tự",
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

// Kiểm tra email và mật khẩu đăng nhập doanh nghiệp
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

// Kiểm tra dữ liệu cập nhật hồ sơ doanh nghiệp
const profilePatch = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const schema = Joi.object({
    companyName: Joi.string().required().max(200).messages({
      "string.empty": "Vui lòng nhập tên công ty",
      "string.max": "Tên công ty không được vượt quá 200 ký tự",
    }),
    email: Joi.string().email().required().messages({
      "string.empty": "Vui lòng nhập email",
      "string.email": "Email không đúng định dạng",
    }),
    logo: Joi.string().allow(""),
    city: Joi.string().allow(""),
    address: Joi.string().allow(""),
    companyModel: Joi.string().allow(""),
    companyEmployees: Joi.string().allow(""),
    workingTime: Joi.string().allow(""),
    workOverTime: Joi.string().allow(""),
    phone: Joi.string().allow(""),
    description: Joi.string().allow(""),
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

// Kiểm tra dữ liệu khi tạo tin tuyển dụng
const createJobPost = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const schema = Joi.object({
    title: Joi.string().required().max(500).messages({
      "string.empty": "Vui lòng nhập tên công việc",
      "string.max": "Tên công việc không được vượt quá 500 ký tự",
    }),
    salaryMin: Joi.number().min(0).allow(""),
    salaryMax: Joi.number().min(0).allow(""),
    applicationDeadline: Joi.string().allow("", null),
    openings: Joi.number().integer().min(1).max(Number.MAX_SAFE_INTEGER).allow("", null),
    position: Joi.string().allow(""),
    workingForm: Joi.string().allow(""),
    technologies: Joi.string().allow(""),
    images: Joi.string().allow(""),
    description: Joi.string().allow(""),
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

// Kiểm tra các trường khi sửa tin tuyển dụng
const editJobPatch = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const schema = Joi.object({
    title: Joi.string().min(1).max(500).messages({
      "string.empty": "Vui lòng nhập tên công việc",
      "string.max": "Tên công việc không được vượt quá 500 ký tự",
    }),
    salaryMin: Joi.number().min(0).allow(""),
    salaryMax: Joi.number().min(0).allow(""),
    applicationDeadline: Joi.string().allow("", null),
    openings: Joi.number().integer().min(1).max(Number.MAX_SAFE_INTEGER).allow("", null),
    position: Joi.string().allow(""),
    workingForm: Joi.string().allow(""),
    technologies: Joi.string().allow(""),
    retainedImages: Joi.string(),
    description: Joi.string().allow(""),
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
  createJobPost,
  editJobPatch,
};
