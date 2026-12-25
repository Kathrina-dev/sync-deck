import express from "express";
import cors from "cors";
import helmet from "helmet";

import { env } from "./config/env.js";
import { checkDatabase } from "./config/database.js";
import { errorHandler } from "./middleware/errorHandler.js";

import authRoutes from "./modules/auth/auth.routes.js";
import boardRoutes from "./modules/boards/board.routes.js";
import taskRoutes from "./modules/tasks/task.routes.js";
import commentRoutes from "./modules/comments/comment.routes.js";
import activityRoutes, { boardActivityRoutes } from "./modules/activity/activity.routes.js";
import notificationRoutes from "./modules/notifications/notification.routes.js";

const app = express();

app.use(helmet());

app.use(cors({
  origin: env.CLIENT_URL,
  credentials: true
}));

app.use(express.json({ limit: "1mb" }));

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Vertex API"
  });
});

app.get("/health", async (_req, res) => {
  try {
    const dbCheck = await checkDatabase();
    return res.status(200).json({
      status: "ok",
      database: "connected",
      timestamp: dbCheck?.now ?? null,
    });
  } catch (error) {
    console.error("Health check database error:", error);
    return res.status(503).json({
      status: "error",
      database: "disconnected",
    });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/boards", boardRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/tasks", commentRoutes);
app.use("/api/tasks", activityRoutes);
app.use("/api/activity", boardActivityRoutes);
app.use("/api/notifications", notificationRoutes);

app.use(errorHandler);

export default app;
