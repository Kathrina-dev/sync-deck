import { Server } from "socket.io";
import { env } from "../config/env.js";
import { verifyAccessToken, getUserById } from "../modules/auth/auth.service.js";
import { setIoInstance } from "./socket.events.js";
import { registerBoardHandlers } from "./board.handlers.js";

export function initializeSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.CLIENT_URL,
      credentials: true,
    },
  });

  setIoInstance(io);

  io.use(async (socket, next) => {
    try {
      const authToken =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization?.startsWith("Bearer ")
          ? socket.handshake.headers.authorization.slice(7).trim()
          : null);

      if (!authToken) {
        return next(new Error("Authentication required"));
      }

      const payload = verifyAccessToken(authToken);
      const user = await getUserById(payload.sub);
      if (!user) {
        return next(new Error("User not found"));
      }

      socket.user = user;
      return next();
    } catch (_err) {
      return next(new Error("Invalid or expired token"));
    }
  });

  io.on("connection", (socket) => {
    registerBoardHandlers(io, socket);
  });

  return io;
}