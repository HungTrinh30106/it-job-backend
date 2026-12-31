const { Router } = require("express");
import * as companyController from "../controllers/company.controller";
import * as companyValidate from "../validates/company.validate";
import multer from "multer";
import { storage } from "../helpers/cloudinary.helper";
import { verifyTokenCompany } from "../middlewares/auth.middleware";
import { listNotifications, readNotification, unreadCount } from "../controllers/notification.controller";

const router = Router();

router.get("/notifications", verifyTokenCompany, listNotifications("company"));
router.get("/notifications/unread-count", verifyTokenCompany, unreadCount("company"));
router.patch("/notifications/:id/read", verifyTokenCompany, readNotification("company"));

const upload = multer({ storage: storage });

router.post(
  "/register",
  companyValidate.registerPost,
  companyController.registerPost,
);

router.post("/login", companyValidate.loginPost, companyController.loginPost);

router.patch(
  "/profile",
  verifyTokenCompany,
  upload.single("logo"),
  companyValidate.profilePatch,
  companyController.profilePatch,
);

router.post(
  "/job/create",
  verifyTokenCompany,
  upload.array("images", 3),
  companyValidate.createJobPost,
  companyController.createJobPost,
);

router.get("/job/list", verifyTokenCompany, companyController.jobList);

router.patch("/job/status/:id", verifyTokenCompany, companyController.changeJobStatus);

router.get("/job/detail/:id", verifyTokenCompany, companyController.jobDetail);

router.patch(
  "/job/edit/:id",
  verifyTokenCompany,
  upload.array("images", 3),
  companyValidate.editJobPatch,
  companyController.editJobPatch,
);

router.delete(
  "/job/delete/:id",
  verifyTokenCompany,
  companyController.deleteJobDel,
);

router.get("/list", companyController.list);

router.get("/detail/:id", companyController.detail);

router.get("/cv/list", verifyTokenCompany, companyController.cvList);

router.get("/cv/detail/:id", verifyTokenCompany, companyController.cvDetail);

router.delete("/cv/delete/:id", verifyTokenCompany, companyController.cvDelete);

router.patch(
  "/cv/change-status/:id",
  verifyTokenCompany,
  companyController.changeStatusPatch,
);

export default router;
