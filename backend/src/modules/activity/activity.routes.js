import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { pool } from "../../config/database.js";
import { assertTaskWorkspaceAccess } from "../tasks/task.service.js";

const router = Router({ mergeParams: true });

router.use(authenticate);

router.get("/:taskId/activity", async (req, res, next) => {
  try {
    await assertTaskWorkspaceAccess(req.params.taskId, req.user.id);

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

export default router;