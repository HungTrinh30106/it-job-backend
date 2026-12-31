// Định tuyến tìm kiếm việc làm

const { Router } = require("express");
import searchController = require("../controllers/search.controller");

const router = Router();

router.get("/", searchController.search);

export = router;
