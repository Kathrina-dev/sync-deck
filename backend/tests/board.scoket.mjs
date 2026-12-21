import { io } from "socket.io-client";

const URL = "http://localhost:3000";
const JANE_TOKEN = process.env.JANE_TOKEN;
const KATHRINA_TOKEN = process.env.KATHRINA_TOKEN;
const BOARD_ID = process.env.BOARD_ID;

if (!JANE_TOKEN || !KATHRINA_TOKEN || !BOARD_ID) {
  console.error("Usage: JANE_TOKEN=... KATHRINA_TOKEN=... BOARD_ID=... node test-board-socket.mjs");
  process.exit(1);
}

function createBoardClient(label, token) {
  const socket = io(URL, {
    auth: { token },
    transports: ["websocket", "polling"],
  });

  socket.on("connect", () => {
    console.log(`[${label}] connected (${socket.id})`);
    socket.emit("board:join", { boardId: BOARD_ID }, (ack) => {
      console.log(`[${label}] board:join ack:`, ack);
    });
  });

  socket.on("connect_error", (err) => {
    console.error(`[${label}] connect_error:`, err.message);
  });

  for (const evt of [
    "presence:joined",
    "presence:left",
    "task:created",
    "task:updated",
    "task:moved",
    "task:deleted",
  ]) {
    socket.on(evt, (data) => {
      console.log(`[${label}] <== ${evt}:`, JSON.stringify(data));
    });
  }

  return socket;
}

const janeSocket = createBoardClient("JANE", JANE_TOKEN);
const kathrinaSocket = createBoardClient("KATHRINA", KATHRINA_TOKEN);

process.on("SIGINT", () => {
  janeSocket.disconnect();
  kathrinaSocket.disconnect();
  process.exit(0);
});