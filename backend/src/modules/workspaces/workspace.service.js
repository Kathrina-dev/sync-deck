import { pool } from "../../config/database.js";

function toSlug(name) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 170);
}

export async function listWorkspacesForUser(userId) {
  const { rows } = await pool.query(
    `SELECT w.id, w.name, w.slug, w.owner_id, w.created_at, wm.role
     FROM workspaces w
     JOIN workspace_members wm ON wm.workspace_id = w.id
     WHERE wm.user_id = $1
     ORDER BY w.created_at ASC`,
    [userId]
  );
  return rows;
}

export async function createWorkspaceForUser(userId, { name, slug }) {
  const baseSlug = slug || toSlug(name) || "workspace";
  const finalSlug = slug ? baseSlug : `${baseSlug}-${Math.random().toString(36).slice(2, 7)}`;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { rows: wsRows } = await client.query(
      `INSERT INTO workspaces (name, slug, owner_id)
       VALUES ($1, $2, $3)
       RETURNING id, name, slug, owner_id, created_at`,
      [name, finalSlug, userId]
    );
    const workspace = wsRows[0];

    await client.query(
      `INSERT INTO workspace_members (workspace_id, user_id, role)
       VALUES ($1, $2, 'owner')`,
      [workspace.id, userId]
    );

    await client.query("COMMIT");
    return { ...workspace, role: "owner" };
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23505") {
      const conflict = new Error("Workspace slug already exists");
      conflict.statusCode = 409;
      throw conflict;
    }
    throw error;
  } finally {
    client.release();
  }
}