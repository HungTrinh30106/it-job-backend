// Định tuyến danh mục tỉnh thành

import expressModule = require("express");
const { Router } = expressModule;
import cityController = require("../controllers/city.controller");

const router = Router();

router.get("/list", cityController.list);

export = router;
