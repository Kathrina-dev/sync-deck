
import { pool } from "../config/database.js";
import { z } from "zod";

const moveSchema = z.object({
  taskId: z.string().uuid(),
  boardId: z.string().uuid(),
  columnId: z.string().uuid(),
  position: z.number().finite()
});

async function isBoardMember(boardId, userId) {
  const result = await pool.query(
    `SELECT 1
     FROM boards b
     JOIN workspace_members wm
       ON wm.workspace_id = b.workspace_id
     WHERE b.id = $1 AND wm.user_id = $2`,
    [boardId, userId]
  );

  return result.rowCount > 0;
}

export function registerBoardEvents(io, socket) {

  socket.on("board:join", async ({ boardId }, ack) => {
    try {
      if (!await isBoardMember(boardId, socket.user.id)) {
        return ack?.({
          success: false,
          message: "Access denied"
        });
      }

      socket.join(`board:${boardId}`);

      ack?.({ success: true });
    } catch (error) {
      ack?.({ success: false, message: "Unable to join board" });
    }
  });

  socket.on("board:leave", ({ boardId }) => {
    socket.leave(`board:${boardId}`);
  });

  socket.on("task:move", async (payload, ack) => {
    try {
      const input = moveSchema.parse(payload);

      if (!await isBoardMember(input.boardId, socket.user.id)) {
        return ack?.({
          success: false,
          message: "Access denied"
        });
      }

      const result = await pool.query(
        `UPDATE tasks t
         SET column_id = $1,
             position = $2,
             updated_at = NOW()
         WHERE t.id = $3
           AND t.board_id = $4
           AND EXISTS (
             SELECT 1 FROM board_columns c
             WHERE c.id = $1 AND c.board_id = $4
           )
         RETURNING t.*`,
        [
          input.columnId,
          input.position,
          input.taskId,
          input.boardId
        ]
      );

      if (!result.rowCount) {
        return ack?.({
          success: false,
          message: "Task or destination column not found"
        });
      }

      const task = result.rows[0];

      const event = {
        task,
        updatedBy: socket.user.id
      };

      // Broadcast only after successful persistence.
      io.to(`board:${input.boardId}`).emit(
        "task:moved",
        event
      );

      ack?.({
        success: true,
        data: task
      });

    } catch (error) {
      ack?.({
        success: false,
        message: "Unable to move task"
      });
    }
  });
}
