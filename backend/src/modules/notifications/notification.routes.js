import { Router } from "express";
import { pool } from "../../config/database.js";
import { authenticate } from "../../middleware/authenticate.js";

const router = Router();

router.get("/", authenticate, async (req, res) => {
  const { rows: notifications } = await pool.query(
    `SELECT n.id, n.kind, n.board_id, b.name AS board_name, u.username AS actor_name,
            n.created_at, n.task_id, n.task_identifier, n.task_title,
            CASE WHEN bi.status = 'pending' AND bi.invited_at = n.created_at THEN bi.id END AS pending_invite_id
     FROM notification_events n
     JOIN boards b ON b.id = n.board_id
     LEFT JOIN users u ON u.id = n.actor_id
     LEFT JOIN board_invites bi ON bi.id = n.invite_id
     WHERE (n.kind = 'board.invited' AND n.recipient_email = lower($2))
        OR (n.kind <> 'board.invited' AND n.actor_id IS DISTINCT FROM $1
            AND EXISTS (SELECT 1 FROM board_members bm WHERE bm.board_id = n.board_id AND bm.user_id = $1))
     ORDER BY n.created_at DESC, n.id DESC
     LIMIT $3`,
    [req.user.id, req.user.email, req.query.recent === "true" ? 3 : null]
  );
  res.json({ notifications });
});

export default router;
