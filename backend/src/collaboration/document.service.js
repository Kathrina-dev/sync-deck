import { z } from "zod";
import { pool } from "../config/database.js";
import { verifyAccessToken } from "../modules/auth/auth.service.js";

const taskIdSchema = z.string().uuid();

export async function authorizeTaskDocument(token, taskId) {
  if (typeof token !== "string" || !taskIdSchema.safeParse(taskId).success) return null;

  let userId;
  try {
    userId = verifyAccessToken(token).sub;
  } catch {
    return null;
  }
  if (!taskIdSchema.safeParse(userId).success) return null;

  const { rows: [document] } = await pool.query(
    `SELECT d.id
     FROM task_documents d
     JOIN tasks t ON t.id = d.task_id
     JOIN board_members bm ON bm.board_id = t.board_id AND bm.user_id = $2
     WHERE t.id = $1`,
    [taskId, userId]
  );
  return document?.id ?? null;
}
