// Định tuyến nghiệp vụ doanh nghiệp

const { Router } = require("express");
import companyController = require("../controllers/company.controller");
import companyValidate = require("../validates/company.validate");
import multer = require("multer");
import cloudinaryHelper = require("../helpers/cloudinary.helper");
import authMiddleware = require("../middlewares/auth.middleware");
import notificationController = require("../controllers/notification.controller");

const router = Router();

// Thông báo của doanh nghiệp
router.get("/notifications", authMiddleware.verifyTokenCompany, notificationController.listNotifications("company"));
router.get("/notifications/unread-count", authMiddleware.verifyTokenCompany, notificationController.unreadCount("company"));
router.patch("/notifications/:id/read", authMiddleware.verifyTokenCompany, notificationController.readNotification("company"));

const upload = multer({ storage: cloudinaryHelper.storage });

// Đăng ký và đăng nhập
router.post(
  "/register",
  companyValidate.registerPost,
  companyController.registerPost,
);

router.post("/login", companyValidate.loginPost, companyController.loginPost);

// Cập nhật hồ sơ doanh nghiệp
router.patch(
  "/profile",
  authMiddleware.verifyTokenCompany,
  upload.single("logo"),
  companyValidate.profilePatch,
  companyController.profilePatch,
);

// Quản lý tin tuyển dụng
router.post(
  "/job/create",
  authMiddleware.verifyTokenCompany,
  upload.array("images", 3),
  companyValidate.createJobPost,
  companyController.createJobPost,
);

router.get("/job/list", authMiddleware.verifyTokenCompany, companyController.jobList);

router.patch("/job/status/:id", authMiddleware.verifyTokenCompany, companyController.changeJobStatus);

router.get("/job/detail/:id", authMiddleware.verifyTokenCompany, companyController.jobDetail);

router.patch(
  "/job/edit/:id",
  authMiddleware.verifyTokenCompany,
  upload.array("images", 3),
  companyValidate.editJobPatch,
  companyController.editJobPatch,
);

router.delete(
  "/job/delete/:id",
  authMiddleware.verifyTokenCompany,
  companyController.deleteJobDel,
);

// Thông tin doanh nghiệp công khai
router.get("/list", companyController.list);

router.get("/detail/:id", companyController.detail);

// Xem và xét đơn ứng tuyển
router.get("/cv/list", authMiddleware.verifyTokenCompany, companyController.cvList);

router.get("/cv/detail/:id", authMiddleware.verifyTokenCompany, companyController.cvDetail);

router.delete("/cv/delete/:id", authMiddleware.verifyTokenCompany, companyController.cvDelete);

router.patch(
  "/cv/change-status/:id",
  authMiddleware.verifyTokenCompany,
  companyController.changeStatusPatch,
);

export = router;
