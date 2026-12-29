const { Router } = require("express");
import * as jobController from "../controllers/job.controller";
import * as jobValidate from "../validates/job.validate";
import multer from "multer";
import { storage } from "../helpers/cloudinary.helper";
import { verifyTokenUser } from "../middlewares/auth.middleware";

const upload = multer({ storage: storage });

const router = Router();
router.get("/detail/:id", jobController.detail);

router.post(
  "/apply",
  verifyTokenUser,
  upload.single("fileCV"),
  jobValidate.applyPost,
  jobController.applyPost,
);

export default router;
