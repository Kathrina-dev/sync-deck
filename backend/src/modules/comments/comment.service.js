import { z } from "zod";
import { pool } from "../../config/database.js";
import { assertTaskWorkspaceAccess } from "../tasks/task.service.js";

export const createCommentSchema = z.object({
  content: z.string().trim().min(1).max(5000),
});

export async function listComments(taskId, userId) {
  await assertTaskWorkspaceAccess(taskId, userId);

  const { rows } = await pool.query(
    `SELECT c.id, c.task_id, c.user_id, u.username, u.avatar_url,
            c.content, c.created_at, c.updated_at
     FROM comments c
     JOIN users u ON u.id = c.user_id
     WHERE c.task_id = $1
     ORDER BY c.created_at ASC`,
    [taskId]
  );

  return rows;
}

export async function createComment(taskId, userId, content) {
  await assertTaskWorkspaceAccess(taskId, userId);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { rows } = await client.query(
      `INSERT INTO comments (task_id, user_id, content)
       VALUES ($1, $2, $3)
       RETURNING id, task_id, user_id, content, created_at, updated_at`,
      [taskId, userId, content]
    );
    const comment = rows[0];

    await client.query(
      `INSERT INTO task_activity (task_id, user_id, action, metadata)
       VALUES ($1, $2, 'comment.created', $3::jsonb)`,
      [taskId, userId, JSON.stringify({ commentId: comment.id })]
    );

    await client.query("COMMIT");
    return comment;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}