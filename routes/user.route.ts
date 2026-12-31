// Định tuyến nghiệp vụ ứng viên

const { Router } = require("express");
import * as userController from "../controllers/user.controller";
import * as userValidate from "../validates/user.validate";
import multer from "multer";
import { storage } from "../helpers/cloudinary.helper";
import { verifyTokenUser } from "../middlewares/auth.middleware";
import * as savedJobController from "../controllers/saved-job.controller";
import * as followCompanyController from "../controllers/follow-company.controller";
import { listNotifications, readNotification, unreadCount } from "../controllers/notification.controller";

const router = Router();

const upload = multer({ storage: storage });

// Thông báo của ứng viên
router.get("/notifications", verifyTokenUser, listNotifications("user"));
router.get("/notifications/unread-count", verifyTokenUser, unreadCount("user"));
router.patch("/notifications/:id/read", verifyTokenUser, readNotification("user"));

// Việc làm đã lưu
router.get("/saved-jobs", verifyTokenUser, savedJobController.savedJobList);
router.get("/saved-jobs/:id", verifyTokenUser, savedJobController.savedJobStatus);
router.post("/saved-jobs/:id", verifyTokenUser, savedJobController.saveJob);
router.delete("/saved-jobs/:id", verifyTokenUser, savedJobController.removeSavedJob);

// Doanh nghiệp đang theo dõi
router.get("/follow-companies", verifyTokenUser, followCompanyController.followedCompanyList);
router.get("/follow-companies/:id", verifyTokenUser, followCompanyController.followCompanyStatus);
router.post("/follow-companies/:id", verifyTokenUser, followCompanyController.followCompany);
router.delete("/follow-companies/:id", verifyTokenUser, followCompanyController.unfollowCompany);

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
  verifyTokenUser,
  upload.single("avatar"),
  userValidate.profilePatch,
  userController.profilePatch,
);

// Xem và rút đơn ứng tuyển
router.get("/cv/list", verifyTokenUser, userController.cvList);

router.get("/cv/detail/:id", verifyTokenUser, userController.cvDetail);

router.patch("/cv/withdraw/:id", verifyTokenUser, userController.withdrawApplication);
// Giữ đường dẫn cũ cho phiên bản frontend trước, thao tác chỉ rút đơn.
router.delete("/cv/delete/:id", verifyTokenUser, userController.withdrawApplication);

export default router;
