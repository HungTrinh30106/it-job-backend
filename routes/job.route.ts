// Định tuyến xem việc và nộp đơn

const { Router } = require("express");
import * as jobController from "../controllers/job.controller";
import * as jobValidate from "../validates/job.validate";
import multer from "multer";
import { storage } from "../helpers/cloudinary.helper";
import { verifyTokenUser } from "../middlewares/auth.middleware";

const upload = multer({ storage: storage });

const router = Router();
// Xem chi tiết tin
router.get("/detail/:id", jobController.detail);
// Kiểm tra và nộp đơn ứng tuyển
router.get("/apply/status/:id", verifyTokenUser, jobController.applicationStatus);

router.post(
  "/apply",
  verifyTokenUser,
  upload.single("fileCV"),
  jobValidate.applyPost,
  jobController.applyPost,
);

export default router;
