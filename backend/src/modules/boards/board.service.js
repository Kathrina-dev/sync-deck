
import { pool } from "../../config/database.js";

export async function getBoards(workspaceId) {
  const result = await pool.query(
    `SELECT id, name, description, created_at
     FROM boards
     WHERE workspace_id = $1
     ORDER BY created_at DESC`,
    [workspaceId]
  );

  return result.rows;
}

export async function createBoard({
  workspaceId,
  name,
  description,
  userId
}) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const boardResult = await client.query(
      `INSERT INTO boards(workspace_id, name, description, created_by)
       VALUES($1, $2, $3, $4)
       RETURNING *`,
      [workspaceId, name, description, userId]
    );

    const board = boardResult.rows[0];

    const columns = [
      { name: "Backlog", position: 1000 },
      { name: "In Progress", position: 2000 },
      { name: "In Review", position: 3000 },
      { name: "Done", position: 4000 }
    ];

    for (const column of columns) {
      await client.query(
        `INSERT INTO board_columns(board_id, name, position)
         VALUES($1, $2, $3)`,
        [board.id, column.name, column.position]
      );
    }

    await client.query("COMMIT");

    return board;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
