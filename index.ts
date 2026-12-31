// Khởi động Express và cấu hình các middleware

import express = require("express");
import dotenv = require("dotenv");
dotenv.config();
import cors = require("cors");
import routes = require("./routes/index.route");
import databaseConfig = require("./configs/database.config");
import cookieParser = require("cookie-parser");
import docsRoute = require("./routes/docs.route");

const app = express();
const port = Number(process.env.PORT) || 4000;
const frontendOrigin = process.env.FRONTEND_ORIGIN || "http://localhost:3000";

// Kết nối Database
databaseConfig.connectDB();

// Cấu hình CORS
app.use(
  cors({
    origin: frontendOrigin,
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

app.use(express.json());

// Sử dụng cookie-parser
app.use(cookieParser());

// Thiết lập đường dẫn
app.use("/api-docs", docsRoute);
app.use("/", routes);

app.listen(port, "0.0.0.0", () => {
  console.log(`Website đang chạy trên cổng ${port}`);
});
