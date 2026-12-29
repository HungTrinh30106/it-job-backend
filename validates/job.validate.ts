import { NextFunction, Request, Response } from "express";
import Joi from "joi";

const applicationSchema = Joi.object({
  jobId: Joi.string().hex().length(24).required().messages({
    "string.hex": "ID công việc không hợp lệ",
    "string.length": "ID công việc không hợp lệ",
    "any.required": "Vui lòng chọn công việc",
  }),
  phone: Joi.string().pattern(/^0[0-9]{9}$/).required().messages({
    "string.pattern.base": "Số điện thoại phải gồm 10 chữ số và bắt đầu bằng 0",
    "string.empty": "Vui lòng nhập số điện thoại",
    "any.required": "Vui lòng nhập số điện thoại",
  }),
}).unknown(true);

export const applyPost = (req: Request, res: Response, next: NextFunction) => {
  const { error } = applicationSchema.validate(req.body);
  if (error) {
    return res.status(400).json({ code: "error", message: error.details[0].message });
  }
  next();
};
