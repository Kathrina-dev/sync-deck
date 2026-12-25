import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { pool } from "../../config/database.js";
import { assertTaskBoardAccess } from "../tasks/task.service.js";

const router = Router({ mergeParams: true });

router.use(authenticate);

router.get("/:taskId/activity", async (req, res, next) => {
  try {
    await assertTaskBoardAccess(req.params.taskId, req.user.id);

    const { rows } = await pool.query(
      `SELECT a.id, a.task_id, a.user_id, u.username, a.action, a.metadata, a.created_at
       FROM task_activity a
       LEFT JOIN users u ON u.id = a.user_id
       WHERE a.task_id = $1
       ORDER BY a.created_at DESC, a.id DESC`,
      [req.params.taskId]
    );

    return res.status(200).json({ activity: rows });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    return next(error);
  }
});

export const boardActivityRoutes = Router();

boardActivityRoutes.get("/", authenticate, async (req, res) => {
  const { rows: activity } = await pool.query(
    `SELECT a.id, a.action, a.created_at, u.username, t.board_id,
            b.name AS board_name, t.identifier, t.title
     FROM task_activity a
     JOIN tasks t ON t.id = a.task_id
     JOIN boards b ON b.id = t.board_id
     JOIN board_members bm ON bm.board_id = b.id AND bm.user_id = $1
     LEFT JOIN users u ON u.id = a.user_id
     ORDER BY a.created_at DESC, a.id DESC`,
    [req.user.id]
  );
  res.json({ activity });
});

export default router;