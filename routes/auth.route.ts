// Định tuyến kiểm tra đăng nhập và đăng xuất

const { Router } = require("express");
import * as authController from "../controllers/auth.controller";

const router = Router();

router.get("/check", authController.check);

router.get("/logout", authController.logout);

export default router;
