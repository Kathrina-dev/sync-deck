export const SOCKET_EVENTS = {
  BOARD_JOIN: "board:join",
  BOARD_LEAVE: "board:leave",
  TASK_CREATED: "task:created",
  TASK_UPDATED: "task:updated",
  TASK_MOVED: "task:moved",
  TASK_DELETED: "task:deleted",
  PRESENCE_JOINED: "presence:joined",
  PRESENCE_LEFT: "presence:left",
};

let ioInstance = null;

export function setIoInstance(io) {
  ioInstance = io;
}

export function getBoardRoom(boardId) {
  return `board:${boardId}`;
}

export function emitToBoard(boardId, event, payload) {
  if (!ioInstance || !boardId) return;
  ioInstance.to(getBoardRoom(boardId)).emit(event, payload);
}