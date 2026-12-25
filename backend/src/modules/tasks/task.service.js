import { pool } from "../../config/database.js";
import { ApiError } from "../../utils/ApiError.js";
import { getBoardMembership } from "../auth/auth.service.js";

async function assertBoardAccess(boardId, userId) {
  const { rows } = await pool.query(
    `SELECT id FROM boards WHERE id = $1`,
    [boardId]
  );
  const board = rows[0];
  if (!board) {
    const err = new Error("Board not found");
    err.statusCode = 404;
    throw err;
  }

  const membership = await getBoardMembership(board.id, userId);
  if (!membership) {
    const err = new Error("Access denied to this board");
    err.statusCode = 403;
    throw err;
  }

  return board;
}

async function assertAssigneeOnBoard(client, boardId, assigneeId) {
  if (assigneeId == null) return;

  const { rowCount } = await client.query(
    `SELECT 1 FROM board_members
     WHERE board_id = $1 AND user_id = $2
     FOR KEY SHARE`,
    [boardId, assigneeId]
  );

  if (!rowCount) throw new ApiError(400, "Assignee must be a member of this board");
}

const taskLabelsSql = `ARRAY(
  SELECT label.name FROM task_labels label WHERE label.task_id = t.id ORDER BY label.name
)`;

async function findTask(client, taskId) {
  const { rows: [task] } = await client.query(
    `SELECT t.*, u.username AS assignee_username, ${taskLabelsSql} AS labels
     FROM tasks t
     LEFT JOIN users u ON u.id = t.assignee_id
     WHERE t.id = $1`,
    [taskId]
  );
  return task;
}

async function assertTaskBoardAccess(taskId, userId) {
  const task = await findTask(pool, taskId);
  if (!task) {
    const err = new Error("Task not found");
    err.statusCode = 404;
    throw err;
  }

  const membership = await getBoardMembership(task.board_id, userId);
  if (!membership) {
    const err = new Error("Access denied to this board");
    err.statusCode = 403;
    throw err;
  }

  return task;
}

export async function listTasksByBoard(boardId, userId) {
  await assertBoardAccess(boardId, userId);

  const { rows } = await pool.query(
        `SELECT t.id, t.board_id, t.column_id, t.identifier, t.title, t.description,
          t.priority, t.assignee_id, u.username AS assignee_username,
          t.created_by, t.position, t.due_date,
            t.created_at, t.updated_at, td.id AS document_id, ${taskLabelsSql} AS labels,
            (SELECT COUNT(*)::int FROM comments c WHERE c.task_id = t.id) AS comment_count
     FROM tasks t
         LEFT JOIN users u ON u.id = t.assignee_id
     LEFT JOIN task_documents td ON td.task_id = t.id
     WHERE t.board_id = $1
     ORDER BY t.position ASC, t.created_at ASC`,
    [boardId]
  );

  return rows;
}

export async function createTaskInBoard(userId, input) {
  await assertBoardAccess(input.boardId, userId);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    await assertAssigneeOnBoard(client, input.boardId, input.assigneeId);

    const { rows: colRows } = await client.query(
      `SELECT id FROM board_columns WHERE id = $1 AND board_id = $2`,
      [input.columnId, input.boardId]
    );
    if (colRows.length === 0) {
      const err = new Error("Column does not belong to this board");
      err.statusCode = 400;
      throw err;
    }

    const { rows: countRows } = await client.query(
      `SELECT COUNT(*)::int AS total FROM tasks WHERE board_id = $1`,
      [input.boardId]
    );
    const nextNum = countRows[0].total + 1;
    const identifier = `TASK-${nextNum}`;

    let position = input.position;
    if (!position) {
      const { rows: posRows } = await client.query(
        `SELECT COALESCE(MAX(position), 0) + 1000 AS next_pos
         FROM tasks WHERE board_id = $1 AND column_id = $2`,
        [input.boardId, input.columnId]
      );
      position = Number(posRows[0].next_pos);
    }

    const { rows: taskRows } = await client.query(
      `INSERT INTO tasks (
         board_id, column_id, identifier, title, description,
         priority, assignee_id, created_by, position, due_date
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *, (SELECT username FROM users WHERE id = tasks.assignee_id) AS assignee_username`,
      [
        input.boardId,
        input.columnId,
        identifier,
        input.title,
        input.description ?? null,
        input.priority,
        input.assigneeId ?? null,
        userId,
        position,
        input.dueDate ?? null,
      ]
    );
    const task = taskRows[0];

    const { rows: docRows } = await client.query(
      `INSERT INTO task_documents (task_id)
       VALUES ($1)
       RETURNING id`,
      [task.id]
    );

    await client.query(
      `INSERT INTO task_activity (task_id, user_id, action, metadata)
       VALUES ($1, $2, 'task.created', $3::jsonb)`,
      [
        task.id,
        userId,
        JSON.stringify({
          boardId: input.boardId,
          columnId: task.column_id,
          identifier: task.identifier,
        }),
      ]
    );

    await client.query("COMMIT");
    return { ...task, document_id: docRows[0].id };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function updateTaskById(taskId, userId, patch) {
  const existing = await assertTaskBoardAccess(taskId, userId);

  const updates = [];
  const values = [];
  let idx = 1;

  if (patch.title !== undefined) {
    updates.push(`title = $${idx++}`);
    values.push(patch.title);
  }
  if (patch.description !== undefined) {
    updates.push(`description = $${idx++}`);
    values.push(patch.description);
  }
  if (patch.priority !== undefined) {
    updates.push(`priority = $${idx++}`);
    values.push(patch.priority);
  }
  if (patch.assigneeId !== undefined) {
    updates.push(`assignee_id = $${idx++}`);
    values.push(patch.assigneeId);
  }
  if (patch.dueDate !== undefined) {
    updates.push(`due_date = $${idx++}`);
    values.push(patch.dueDate);
  }

  if (updates.length === 0) {
    return existing;
  }

  updates.push(`updated_at = NOW()`);
  values.push(taskId);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    await assertAssigneeOnBoard(client, existing.board_id, patch.assigneeId);

    const { rows } = await client.query(
      `UPDATE tasks SET ${updates.join(", ")}
       WHERE id = $${idx}
       RETURNING *, (SELECT username FROM users WHERE id = tasks.assignee_id) AS assignee_username`,
      values
    );
    const updated = rows[0];

    await client.query(
      `INSERT INTO task_activity (task_id, user_id, action, metadata)
       VALUES ($1, $2, 'task.updated', $3::jsonb)`,
      [taskId, userId, JSON.stringify({ fields: Object.keys(patch) })]
    );

    await client.query("COMMIT");
    return updated;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function moveTaskById(taskId, userId, { columnId, position }) {
  const existing = await assertTaskBoardAccess(taskId, userId);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { rows: colRows } = await client.query(
      `SELECT id FROM board_columns WHERE id = $1 AND board_id = $2`,
      [columnId, existing.board_id]
    );
    if (colRows.length === 0) {
      const err = new Error("Target column does not belong to this board");
      err.statusCode = 400;
      throw err;
    }

    const { rows } = await client.query(
      `UPDATE tasks
       SET column_id = $1, position = $2, updated_at = NOW()
       WHERE id = $3
       RETURNING *, (SELECT username FROM users WHERE id = tasks.assignee_id) AS assignee_username`,
      [columnId, position, taskId]
    );
    const moved = rows[0];

    await client.query(
      `INSERT INTO task_activity (task_id, user_id, action, metadata)
       VALUES ($1, $2, 'task.moved', $3::jsonb)`,
      [
        taskId,
        userId,
        JSON.stringify({
          fromColumnId: existing.column_id,
          toColumnId: columnId,
          position,
        }),
      ]
    );

    await client.query("COMMIT");
    return moved;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function changeTaskLabel(taskId, userId, name, add) {
  await assertTaskBoardAccess(taskId, userId);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const locked = await client.query("SELECT id FROM tasks WHERE id = $1 FOR UPDATE", [taskId]);
    if (!locked.rowCount) throw new ApiError(404, "Task not found");

    const change = add
      ? await client.query(
        `INSERT INTO task_labels (task_id, name) VALUES ($1, $2)
         ON CONFLICT (task_id, name) DO NOTHING`,
        [taskId, name]
      )
      : await client.query("DELETE FROM task_labels WHERE task_id = $1 AND name = $2", [taskId, name]);

    if (change.rowCount) {
      await client.query("UPDATE tasks SET updated_at = NOW() WHERE id = $1", [taskId]);
      await client.query(
        `INSERT INTO task_activity (task_id, user_id, action, metadata)
         VALUES ($1, $2, 'task.updated', $3::jsonb)`,
        [taskId, userId, JSON.stringify({ fields: ["labels"] })]
      );
    }

    const task = await findTask(client, taskId);
    await client.query("COMMIT");
    return task;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function deleteTaskById(taskId, userId) {
  const existing = await assertTaskBoardAccess(taskId, userId);
  await pool.query(`DELETE FROM tasks WHERE id = $1`, [taskId]);
  return existing;
}

export { assertTaskBoardAccess };