// Kiểu request có thông tin tài khoản đăng nhập

import type { Request } from "express";

export interface AccountRequest extends Request {
  account?: any;
}
