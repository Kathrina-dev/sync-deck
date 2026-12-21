import { createServer } from "node:http";
import app from "./app.js";
import { env } from "./config/env.js";
import { pool, checkDatabase } from "./config/database.js";
import { configureRedis, closeRedis } from "./config/redis.js";
import { initializeYjs } from "./collaboration/yjs.server.js";
import { initializeSocketServer } from "./realtime/socket.server.js";

const httpServer = createServer(app);
const io = initializeSocketServer(httpServer);

let ySocketIO;

async function startServer() {
  try {
    await checkDatabase();
    console.log("PostgreSQL connected");

    await configureRedis(io);

    ySocketIO = initializeYjs(io);

    httpServer.listen(env.PORT, () => {
      console.log(`Sync-Deck backend running on port ${env.PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
}

let isShuttingDown = false;

async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`${signal} received, closing Socket.IO, HTTP server, Redis, and DB pool...`);

  const forceTimer = setTimeout(() => {
    console.error("Forced shutdown after timeout");
    process.exit(1);
  }, 10000);
  forceTimer.unref();

  io.close(() => {
    httpServer.close(async () => {
      clearTimeout(forceTimer);
      try {
        await closeRedis();
        await pool.end();
        process.exit(0);
      } catch (error) {
        console.error("Shutdown error:", error);
        process.exit(1);
      }
    });
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

startServer();