import { pool } from "../../config/database.js";

const DEFAULT_COLUMNS = [
  { name: "Backlog", position: 1000, color: "#64748b" },
  { name: "In Progress", position: 2000, color: "#3b82f6" },
  { name: "In Review", position: 3000, color: "#eab308" },
  { name: "Done", position: 4000, color: "#22c55e" },
];

export async function listBoardsForUser(userId) {
  const { rows: boards } = await pool.query(
    `SELECT b.id, b.name, b.description, b.created_by, b.created_at, b.updated_at,
            bm.role
     FROM boards b
     JOIN board_members bm ON bm.board_id = b.id
     WHERE bm.user_id = $1
     ORDER BY b.created_at ASC`,
    [userId]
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

export async function createBoard(userId, { name, description }) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { rows: boardRows } = await client.query(
      `INSERT INTO boards (name, description, created_by)
       VALUES ($1, $2, $3)
       RETURNING id, name, description, created_by, created_at, updated_at`,
      [name, description ?? null, userId]
    );
    const board = boardRows[0];

    await client.query(
      `INSERT INTO board_members (board_id, user_id, role)
       VALUES ($1, $2, 'owner')`,
      [board.id, userId]
    );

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
    return { ...board, role: "owner", columns: insertedColumns };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function updateBoard(boardId, { name, description }) {
  const { rows: [board] } = await pool.query(
    `UPDATE boards
     SET name = COALESCE($2, name),
         description = CASE WHEN $3 THEN $4 ELSE description END,
         updated_at = NOW()
     WHERE id = $1
     RETURNING id, name, description, created_by, created_at, updated_at`,
    [boardId, name ?? null, description !== undefined, description ?? null]
  );
  return board;
}

export async function listBoardMembers(boardId) {
  const { rows } = await pool.query(
    `SELECT bm.board_id, bm.user_id, bm.role, bm.joined_at,
            u.username, u.email, u.avatar_url
     FROM board_members bm
     JOIN users u ON u.id = bm.user_id
     WHERE bm.board_id = $1
     ORDER BY bm.joined_at ASC`,
    [boardId]
  );
  return rows;
}

export async function removeBoardMember(boardId, userId) {
  const { rows: removed } = await pool.query(
    `DELETE FROM board_members
     WHERE board_id = $1 AND user_id = $2 AND role <> 'owner'
     RETURNING user_id`,
    [boardId, userId]
  );
  if (removed.length) return removed[0];

  const { rows } = await pool.query(
    `SELECT role FROM board_members WHERE board_id = $1 AND user_id = $2`,
    [boardId, userId]
  );
  const error = new Error(rows.length ? "The board owner cannot be removed" : "Board member not found");
  error.statusCode = rows.length ? 400 : 404;
  throw error;
}

export async function createBoardInvite({ boardId, email, role = "member", invitedBy }) {
  const normalizedEmail = email.trim().toLowerCase();
  const { rows } = await pool.query(
    `WITH invite AS (
       INSERT INTO board_invites (board_id, email, role, invited_by)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (board_id, email)
       DO UPDATE SET role = EXCLUDED.role,
                     invited_by = EXCLUDED.invited_by,
                     status = 'pending',
                     invited_at = NOW(),
                     accepted_at = NULL
       RETURNING id, board_id, email, role, status, invited_at, invited_by
     ), notification AS (
       INSERT INTO notification_events (board_id, kind, actor_id, recipient_email, invite_id, created_at)
       SELECT board_id, 'board.invited', invited_by, email, id, invited_at FROM invite
     )
     SELECT id, board_id, email, role, status, invited_at FROM invite`,
    [boardId, normalizedEmail, role, invitedBy]
  );
  return rows[0];
}

export async function listPendingBoardInvites(userId) {
  const { rows } = await pool.query(
    `SELECT bi.id, bi.board_id, b.name AS board_name, bi.email,
            bi.role, bi.invited_at, u.username AS invited_by_username
     FROM board_invites bi
     JOIN boards b ON b.id = bi.board_id
     JOIN users recipient ON recipient.id = $1 AND lower(recipient.email) = bi.email
     JOIN users u ON u.id = bi.invited_by
     WHERE bi.status = 'pending'
     ORDER BY bi.invited_at ASC`,
    [userId]
  );
  return rows;
}

export async function acceptBoardInvite(inviteId, userId) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows: invites } = await client.query(
      `SELECT bi.id, bi.board_id, bi.role
       FROM board_invites bi
       JOIN users recipient ON recipient.id = $2 AND lower(recipient.email) = bi.email
       WHERE bi.id = $1 AND bi.status = 'pending'
       FOR UPDATE OF bi`,
      [inviteId, userId]
    );
    if (!invites.length) {
      const error = new Error("Board invitation not found or already handled");
      error.statusCode = 404;
      throw error;
    }

    const invite = invites[0];
    await client.query(
      `WITH membership AS (
         INSERT INTO board_members (board_id, user_id, role)
         VALUES ($1, $2, $3)
         ON CONFLICT (board_id, user_id) DO NOTHING
         RETURNING board_id, user_id, joined_at
       )
       INSERT INTO notification_events (board_id, kind, actor_id, created_at)
       SELECT board_id, 'board.joined', user_id, joined_at FROM membership`,
      [invite.board_id, userId, invite.role]
    );
    await client.query(
      `UPDATE board_invites SET status = 'accepted', accepted_at = NOW() WHERE id = $1`,
      [invite.id]
    );
    const { rows: boards } = await client.query(
      `SELECT b.id, b.name, b.description, b.created_by, b.created_at, b.updated_at, bm.role
       FROM boards b
       JOIN board_members bm ON bm.board_id = b.id
       WHERE b.id = $1 AND bm.user_id = $2`,
      [invite.board_id, userId]
    );
    const { rows: columns } = await client.query(
      `SELECT id, board_id, name, position, color, created_at
       FROM board_columns WHERE board_id = $1 ORDER BY position ASC`,
      [invite.board_id]
    );
    await client.query("COMMIT");
    return { ...boards[0], columns };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}