
import { createServer } from "node:http";

import app from "./app.js";

import { env } from "./config/env.js";
import { pool, checkDatabase } from "./config/database.js";

import { initializeSocket } from "./realtime/socket.js";
import { configureRedis, closeRedis } from "./config/redis.js";
import { initializeYjs } from "./collaboration/yjs.server.js";

const httpServer = createServer(app);

const io = initializeSocket(httpServer);

let ySocketIO;

async function startServer() {
  try {
    // Verify database connectivity.
    await checkDatabase();
    console.log("PostgreSQL connected");

    // Configure cross-instance Socket.IO messaging.
    await configureRedis(io);

    // Initialize Yjs on the same Socket.IO server.
    ySocketIO = initializeYjs(io);

    httpServer.listen(env.PORT, () => {
      console.log(
        `Sync-Deck backend running on port ${env.PORT}`
      );
    });

  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
}

async function shutdown(signal) {
  console.log(`${signal} received. Shutting down...`);

  httpServer.close(async () => {
    try {
      await closeRedis();
      await pool.end();

      process.exit(0);
    } catch (error) {
      console.error("Shutdown error:", error);
      process.exit(1);
    }
  });

  setTimeout(() => {
    console.error("Forced shutdown");
    process.exit(1);
  }, 10000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

startServer();
