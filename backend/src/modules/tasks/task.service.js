
import { pool } from "../../config/database.js";

export async function getBoardTasks(boardId) {
  const result = await pool.query(
    `SELECT
       t.*,
       u.username AS assignee_username,
       u.avatar_url AS assignee_avatar
     FROM tasks t
     LEFT JOIN users u ON t.assignee_id = u.id
     WHERE t.board_id = $1
     ORDER BY t.column_id, t.position`,
    [boardId]
  );

  return result.rows;
}

export async function createTask({
  boardId,
  columnId,
  title,
  description,
  priority,
  assigneeId,
  userId
}) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Verify that the column belongs to the board.
    const column = await client.query(
      `SELECT id FROM board_columns
       WHERE id = $1 AND board_id = $2`,
      [columnId, boardId]
    );

    if (!column.rowCount) {
      throw new Error("Invalid board column");
    }

    // Lock the board row while allocating an identifier.
    await client.query(
      "SELECT id FROM boards WHERE id = $1 FOR UPDATE",
      [boardId]
    );

    const countResult = await client.query(
      `SELECT COUNT(*)::int AS count
       FROM tasks WHERE board_id = $1`,
      [boardId]
    );

    const identifier =
      `SYN-${String(countResult.rows[0].count + 1).padStart(3, "0")}`;

    const result = await client.query(
      `INSERT INTO tasks(
        board_id, column_id, identifier, title,
        description, priority, assignee_id, created_by
      )
      VALUES($1,$2,$3,$4,$5,$6,$7,$8)
      RETURNING *`,
      [
        boardId,
        columnId,
        identifier,
        title,
        description ?? null,
        priority ?? "medium",
        assigneeId ?? null,
        userId
      ]
    );

    await client.query(
      `INSERT INTO task_documents(task_id)
       VALUES($1)`,
      [result.rows[0].id]
    );

    await client.query("COMMIT");

    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}


export async function moveTask({
  taskId,
  destinationColumnId,
  newPosition,
  boardId
}) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Validate the destination column belongs to this board.
    const column = await client.query(
      `SELECT id FROM board_columns
       WHERE id = $1 AND board_id = $2`,
      [destinationColumnId, boardId]
    );

    if (!column.rowCount) {
      throw new Error("Invalid destination column");
    }

    const result = await client.query(
      `UPDATE tasks
       SET column_id = $1,
           position = $2,
           updated_at = NOW()
       WHERE id = $3 AND board_id = $4
       RETURNING *`,
      [destinationColumnId, newPosition, taskId, boardId]
    );

    if (!result.rowCount) {
      throw new Error("Task not found");
    }

    await client.query("COMMIT");

    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
