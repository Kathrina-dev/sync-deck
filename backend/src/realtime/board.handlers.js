import { pool } from "../config/database.js";
import { getWorkspaceMembership } from "../modules/auth/auth.service.js";
import { SOCKET_EVENTS, getBoardRoom } from "./socket.events.js";

// boardId -> Map<socketId, { userId, username, avatarUrl, joinedAt }>
const boardPresence = new Map();

function getRoomUsers(boardId) {
  const roomMap = boardPresence.get(boardId);
  if (!roomMap) return [];
  return Array.from(roomMap.values());
}

function addUserToRoom(boardId, socket) {
  if (!boardPresence.has(boardId)) {
    boardPresence.set(boardId, new Map());
  }
  const userInfo = {
    socketId: socket.id,
    userId: socket.user.id,
    username: socket.user.username,
    avatarUrl: socket.user.avatar_url ?? null,
    joinedAt: new Date().toISOString(),
  };
  boardPresence.get(boardId).set(socket.id, userInfo);
  return userInfo;
}

function removeUserFromRoom(boardId, socketId) {
  const roomMap = boardPresence.get(boardId);
  if (!roomMap) return null;
  const existing = roomMap.get(socketId) || null;
  roomMap.delete(socketId);
  if (roomMap.size === 0) {
    boardPresence.delete(boardId);
  }
  return existing;
}

async function verifyBoardAccess(boardId, userId) {
  if (!boardId) return { ok: false, error: "boardId is required" };

  const { rows } = await pool.query(
    `SELECT id, workspace_id FROM boards WHERE id = $1`,
    [boardId]
  );
  const board = rows[0];
  if (!board) {
    return { ok: false, error: "Board not found" };
  }

  const membership = await getWorkspaceMembership(board.workspace_id, userId);
  if (!membership) {
    return { ok: false, error: "Access denied to this workspace" };
  }

  return { ok: true, board, membership };
}

export function registerBoardHandlers(io, socket) {
  socket.data.joinedBoards = new Set();

  socket.on(SOCKET_EVENTS.BOARD_JOIN, async (payload = {}, ack) => {
    const boardId = typeof payload === "string" ? payload : payload.boardId;
    const check = await verifyBoardAccess(boardId, socket.user.id);

    if (!check.ok) {
      if (typeof ack === "function") ack({ ok: false, error: check.error });
      return;
    }

    const room = getBoardRoom(boardId);
    await socket.join(room);
    socket.data.joinedBoards.add(boardId);

    const joinedUser = addUserToRoom(boardId, socket);
    const users = getRoomUsers(boardId);

    io.to(room).emit(SOCKET_EVENTS.PRESENCE_JOINED, {
      boardId,
      user: joinedUser,
      users,
    });

    if (typeof ack === "function") {
      ack({ ok: true, boardId, users });
    }
  });

  socket.on(SOCKET_EVENTS.BOARD_LEAVE, async (payload = {}, ack) => {
    const boardId = typeof payload === "string" ? payload : payload.boardId;
    if (!boardId) return;

    const room = getBoardRoom(boardId);
    await socket.leave(room);
    socket.data.joinedBoards.delete(boardId);

    const leftUser = removeUserFromRoom(boardId, socket.id);
    if (leftUser) {
      io.to(room).emit(SOCKET_EVENTS.PRESENCE_LEFT, {
        boardId,
        user: leftUser,
        users: getRoomUsers(boardId),
      });
    }

    if (typeof ack === "function") {
      ack({ ok: true, boardId });
    }
  });

  socket.on("disconnect", () => {
    for (const boardId of socket.data.joinedBoards) {
      const leftUser = removeUserFromRoom(boardId, socket.id);
      if (leftUser) {
        io.to(getBoardRoom(boardId)).emit(SOCKET_EVENTS.PRESENCE_LEFT, {
          boardId,
          user: leftUser,
          users: getRoomUsers(boardId),
        });
      }
    }
    socket.data.joinedBoards.clear();
  });
}