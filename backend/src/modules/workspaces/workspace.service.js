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

export async function createWorkspaceInvite({ workspaceId, email, role = "member", invitedBy }) {
  const normalizedEmail = email.trim().toLowerCase();
  const { rows } = await pool.query(
    `INSERT INTO workspace_invites (workspace_id, email, role, invited_by)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (workspace_id, email)
     DO UPDATE SET role = EXCLUDED.role,
                   invited_by = EXCLUDED.invited_by,
                   status = 'pending',
                   invited_at = NOW(),
                   accepted_at = NULL
     RETURNING id, workspace_id, email, role, status, invited_at`,
    [workspaceId, normalizedEmail, role, invitedBy]
  );

  return rows[0];
}

export async function listPendingWorkspaceInvites(userId) {
  const { rows } = await pool.query(
    `SELECT wi.id, wi.workspace_id, w.name AS workspace_name, wi.email,
            wi.role, wi.invited_at, u.username AS invited_by_username
     FROM workspace_invites wi
     JOIN workspaces w ON w.id = wi.workspace_id
     JOIN users recipient ON recipient.id = $1 AND lower(recipient.email) = wi.email
     JOIN users u ON u.id = wi.invited_by
     WHERE wi.status = 'pending'
     ORDER BY wi.invited_at ASC`,
    [userId]
  );
  return rows;
}

export async function acceptWorkspaceInvite(inviteId, userId) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows: invites } = await client.query(
      `SELECT wi.id, wi.workspace_id, wi.role
       FROM workspace_invites wi
       JOIN users recipient ON recipient.id = $2 AND lower(recipient.email) = wi.email
       WHERE wi.id = $1 AND wi.status = 'pending'
       FOR UPDATE OF wi`,
      [inviteId, userId]
    );
    if (!invites.length) {
      const error = new Error("Workspace invitation not found or already handled");
      error.statusCode = 404;
      throw error;
    }

    const invite = invites[0];
    await client.query(
      `INSERT INTO workspace_members (workspace_id, user_id, role)
       VALUES ($1, $2, $3)
       ON CONFLICT (workspace_id, user_id) DO NOTHING`,
      [invite.workspace_id, userId, invite.role]
    );
    await client.query(
      `UPDATE workspace_invites
       SET status = 'accepted', accepted_at = NOW()
       WHERE id = $1`,
      [invite.id]
    );
    const { rows: workspaces } = await client.query(
      `SELECT w.id, w.name, w.slug, w.owner_id, w.created_at, wm.role
       FROM workspaces w
       JOIN workspace_members wm ON wm.workspace_id = w.id
       WHERE w.id = $1 AND wm.user_id = $2`,
      [invite.workspace_id, userId]
    );
    await client.query("COMMIT");
    return workspaces[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function listWorkspaceMembers(workspaceId) {
  const { rows } = await pool.query(
    `SELECT wm.workspace_id, wm.user_id, wm.role, wm.joined_at,
            u.username, u.email, u.avatar_url
     FROM workspace_members wm
     JOIN users u ON u.id = wm.user_id
     WHERE wm.workspace_id = $1
     ORDER BY wm.joined_at ASC`,
    [workspaceId]
  );
  return rows;
}