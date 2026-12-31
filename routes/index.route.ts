// Ghép các nhóm API vào ứng dụng

import expressModule = require("express");
const { Router } = expressModule;
import userRoute = require("./user.route");
import authRoute = require("./auth.route");
import companyRoute = require("./company.route");
import cityRoute = require("./city.route");
import searchRoute = require("./search.route");
import jobRoute = require("./job.route");

const router = Router();

router.use("/user", userRoute);
router.use("/auth", authRoute);
router.use("/company", companyRoute);
router.use("/city", cityRoute);
router.use("/search", searchRoute);
router.use("/job", jobRoute);

export = router;
