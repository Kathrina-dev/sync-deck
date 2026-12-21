import { pool } from "../../config/database.js";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";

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

export function createWorkspaceInviteToken({ workspaceId, email, role = "member", invitedBy }) {
  return jwt.sign(
    {
      purpose: "workspace_invite",
      workspaceId,
      email: email.toLowerCase(),
      role,
      invitedBy,
    },
    env.JWT_SECRET,
    { expiresIn: "7d" }
  );
}

export async function addMemberByEmail(workspaceId, email, role = "member") {
  const normalizedEmail = email.trim().toLowerCase();

  const { rows: users } = await pool.query(
    `SELECT id, username, email, avatar_url FROM users WHERE email = $1`,
    [normalizedEmail]
  );

  if (users.length === 0) {
    const err = new Error("No registered user found with that email");
    err.statusCode = 404;
    throw err;
  }

  const targetUser = users[0];

  const { rows: members } = await pool.query(
    `INSERT INTO workspace_members (workspace_id, user_id, role)
     VALUES ($1, $2, $3)
     ON CONFLICT (workspace_id, user_id)
     DO UPDATE SET role = EXCLUDED.role
     RETURNING workspace_id, user_id, role, joined_at`,
    [workspaceId, targetUser.id, role]
  );

  return {
    member: {
      ...members[0],
      username: targetUser.username,
      email: targetUser.email,
      avatar_url: targetUser.avatar_url,
    },
  };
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