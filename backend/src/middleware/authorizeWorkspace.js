
import { pool } from "../config/database.js";

export async function authorizeWorkspace(req, res, next) {
  try {
    const workspaceId =
      req.params.workspaceId || req.body.workspaceId;

    const result = await pool.query(
      `SELECT role
       FROM workspace_members
       WHERE workspace_id = $1 AND user_id = $2`,
      [workspaceId, req.user.id]
    );

    if (!result.rowCount) {
      return res.status(403).json({
        success: false,
        message: "You do not have access to this workspace"
      });
    }

    req.workspaceRole = result.rows[0].role;
    next();
  } catch (error) {
    next(error);
  }
}
