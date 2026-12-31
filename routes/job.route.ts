// Định tuyến xem việc và nộp đơn

const { Router } = require("express");
import jobController = require("../controllers/job.controller");
import jobValidate = require("../validates/job.validate");
import multer = require("multer");
import cloudinaryHelper = require("../helpers/cloudinary.helper");
import authMiddleware = require("../middlewares/auth.middleware");

const upload = multer({ storage: cloudinaryHelper.storage });

const router = Router();
// Xem chi tiết tin
router.get("/detail/:id", jobController.detail);
// Kiểm tra và nộp đơn ứng tuyển
router.get("/apply/status/:id", authMiddleware.verifyTokenUser, jobController.applicationStatus);

router.post(
  "/apply",
  authMiddleware.verifyTokenUser,
  upload.single("fileCV"),
  jobValidate.applyPost,
  jobController.applyPost,
);

export = router;
