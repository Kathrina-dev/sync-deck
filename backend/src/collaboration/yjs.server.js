
import { YSocketIO } from "y-socket.io/dist/server";
import { authenticateYjsConnection } from "./document.service.js";

export function initializeYjs(io) {
  const ySocketIO = new YSocketIO(io, {
    authenticate: authenticateYjsConnection,
    gcEnabled: true
  });

  ySocketIO.initialize();

  return ySocketIO;
}
