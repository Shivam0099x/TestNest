import "dotenv/config";
import express from "express";
import mongoose from "mongoose";
import cookieParser from "cookie-parser";
import cors from "cors";

import { connectDb } from "./config/db.js";
import authRouter from "./routes/auth.routes.js";
import taskRouter from "./routes/task.routes.js";
import categoryRouter from "./routes/category.routes.js";

const PORT = process.env.PORT || 3000;

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(
  cors({
    origin: ["http://localhost:5173", "http://localhost:5174"],
    credentials: true,
  }),
);

app.get("/api/health", (req, res) => {
  return res.status(200).json({
    success: true,
    status: "ok",
    uptime: process.uptime(),
    dbState: mongoose.connection.readyState,
  });
});

app.use("/api/auth", authRouter);
app.use("/api/task", taskRouter);
app.use("/api/categories", categoryRouter);

app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

app.use((err, req, res, _next) => {
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON payload",
    });
  }

  return res.status(err.status || 500).json({
    success: false,
    message: err.message || "Internal server error",
  });
});

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET environment variable is not defined");
  process.exit(1);
}

connectDb()
  .then(() => {
    console.log("Connected to database successfully");

    app.listen(PORT, (err) => {
      if (err) {
        console.error(`Error while starting the server: ${err.message}`);
        process.exit(1);
      }
      console.log(`Server is running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error(`Error in connectDb function: ${err.message}`);
    process.exit(1);
  });
