// Định tuyến nghiệp vụ ứng viên

const { Router } = require("express");
import userController = require("../controllers/user.controller");
import userValidate = require("../validates/user.validate");
import multer = require("multer");
import cloudinaryHelper = require("../helpers/cloudinary.helper");
import authMiddleware = require("../middlewares/auth.middleware");
import savedJobController = require("../controllers/saved-job.controller");
import followCompanyController = require("../controllers/follow-company.controller");
import notificationController = require("../controllers/notification.controller");

const router = Router();

const upload = multer({ storage: cloudinaryHelper.storage });

// Thông báo của ứng viên
router.get("/notifications", authMiddleware.verifyTokenUser, notificationController.listNotifications("user"));
router.get("/notifications/unread-count", authMiddleware.verifyTokenUser, notificationController.unreadCount("user"));
router.patch("/notifications/:id/read", authMiddleware.verifyTokenUser, notificationController.readNotification("user"));

// Việc làm đã lưu
router.get("/saved-jobs", authMiddleware.verifyTokenUser, savedJobController.savedJobList);
router.get("/saved-jobs/:id", authMiddleware.verifyTokenUser, savedJobController.savedJobStatus);
router.post("/saved-jobs/:id", authMiddleware.verifyTokenUser, savedJobController.saveJob);
router.delete("/saved-jobs/:id", authMiddleware.verifyTokenUser, savedJobController.removeSavedJob);

// Doanh nghiệp đang theo dõi
router.get("/follow-companies", authMiddleware.verifyTokenUser, followCompanyController.followedCompanyList);
router.get("/follow-companies/:id", authMiddleware.verifyTokenUser, followCompanyController.followCompanyStatus);
router.post("/follow-companies/:id", authMiddleware.verifyTokenUser, followCompanyController.followCompany);
router.delete("/follow-companies/:id", authMiddleware.verifyTokenUser, followCompanyController.unfollowCompany);

// Đăng ký và đăng nhập
router.post(
  "/register",
  userValidate.registerPost,
  userController.registerPost,
);

router.post("/login", userValidate.loginPost, userController.loginPost);

// Cập nhật hồ sơ ứng viên
router.patch(
  "/profile",
  authMiddleware.verifyTokenUser,
  upload.single("avatar"),
  userValidate.profilePatch,
  userController.profilePatch,
);

// Xem và rút đơn ứng tuyển
router.get("/cv/list", authMiddleware.verifyTokenUser, userController.cvList);

router.get("/cv/detail/:id", authMiddleware.verifyTokenUser, userController.cvDetail);

router.patch("/cv/withdraw/:id", authMiddleware.verifyTokenUser, userController.withdrawApplication);
// Giữ đường dẫn cũ cho phiên bản frontend trước, thao tác chỉ rút đơn.
router.delete("/cv/delete/:id", authMiddleware.verifyTokenUser, userController.withdrawApplication);

export = router;
