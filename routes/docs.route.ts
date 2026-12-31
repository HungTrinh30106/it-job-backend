// Phục vụ đặc tả OpenAPI và giao diện Swagger

import { Router } from "express";
import swaggerUi from "swagger-ui-express";
import openapi from "../docs/openapi.json";

const router = Router();

router.get("/openapi.json", (_req, res) => {
  res.json(openapi);
});

router.use("/", swaggerUi.serve, swaggerUi.setup(openapi));

export default router;
