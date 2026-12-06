import { pool } from "../../config/database.js";

const DEFAULT_COLUMNS = [
  { name: "Backlog", position: 1000, color: "#64748b" },
  { name: "In Progress", position: 2000, color: "#3b82f6" },
  { name: "In Review", position: 3000, color: "#eab308" },
  { name: "Done", position: 4000, color: "#22c55e" },
];

export async function listBoardsByWorkspace(workspaceId) {
  const { rows: boards } = await pool.query(
    `SELECT id, workspace_id, name, description, created_by, created_at, updated_at
     FROM boards
     WHERE workspace_id = $1
     ORDER BY created_at ASC`,
    [workspaceId]
  );

  if (boards.length === 0) return [];

  const boardIds = boards.map((b) => b.id);
  const { rows: columns } = await pool.query(
    `SELECT id, board_id, name, position, color, created_at
     FROM board_columns
     WHERE board_id = ANY($1::uuid[])
     ORDER BY position ASC`,
    [boardIds]
  );

  const colsByBoard = new Map();
  for (const col of columns) {
    if (!colsByBoard.has(col.board_id)) colsByBoard.set(col.board_id, []);
    colsByBoard.get(col.board_id).push(col);
  }

  return boards.map((b) => ({
    ...b,
    columns: colsByBoard.get(b.id) || [],
  }));
}

export async function createBoardInWorkspace(workspaceId, userId, { name, description }) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { rows: boardRows } = await client.query(
      `INSERT INTO boards (workspace_id, name, description, created_by)
       VALUES ($1, $2, $3, $4)
       RETURNING id, workspace_id, name, description, created_by, created_at, updated_at`,
      [workspaceId, name, description ?? null, userId]
    );
    const board = boardRows[0];

    const insertedColumns = [];
    for (const col of DEFAULT_COLUMNS) {
      const { rows: colRows } = await client.query(
        `INSERT INTO board_columns (board_id, name, position, color)
         VALUES ($1, $2, $3, $4)
         RETURNING id, board_id, name, position, color, created_at`,
        [board.id, col.name, col.position, col.color]
      );
      insertedColumns.push(colRows[0]);
    }

    await client.query("COMMIT");
    return { ...board, columns: insertedColumns };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}