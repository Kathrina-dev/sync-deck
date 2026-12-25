import { pool } from "../../config/database.js";

export async function getBoardSummary(req, res) {
  const { rows: [summary] } = await pool.query(
    `WITH accessible_boards AS (
       SELECT board_id FROM board_members WHERE user_id = $1
     )
     SELECT
       (SELECT COUNT(DISTINCT bm.user_id)::int
        FROM board_members bm JOIN accessible_boards ab ON ab.board_id = bm.board_id) AS "teamMembers",
       COALESCE(
         (SELECT json_agg(summary_task ORDER BY summary_task.updated_at DESC NULLS LAST, summary_task.id)
          FROM (
            SELECT t.id, t.board_id, b.name AS board_name, t.identifier, t.title,
                   c.name AS status, t.assignee_id, u.username AS assignee_username, t.updated_at
            FROM tasks t
            JOIN accessible_boards ab ON ab.board_id = t.board_id
            JOIN boards b ON b.id = t.board_id
            JOIN board_columns c ON c.id = t.column_id
            LEFT JOIN users u ON u.id = t.assignee_id
          ) summary_task),
         '[]'::json
       ) AS tasks`,
    [req.user.id]
  );
  res.json(summary);
}
