// Phục vụ đặc tả OpenAPI và giao diện Swagger

import expressModule = require("express");
const { Router } = expressModule;
import swaggerUi = require("swagger-ui-express");
import openapi = require("../docs/openapi.json");

const router = Router();

router.get("/openapi.json", (_req, res) => {
  res.json(openapi);
});

router.use("/", swaggerUi.serve, swaggerUi.setup(openapi));

export = router;
