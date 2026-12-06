import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { pool } from "../../config/database.js";
import { env } from "../../config/env.js";

const SALT_ROUNDS = 12;

export function signAccessToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      username: user.username,
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );
}

export function verifyAccessToken(token) {
  return jwt.verify(token, env.JWT_SECRET);
}

export async function registerUser({ username, email, password }) {
  const existing = await pool.query(
    "SELECT id FROM users WHERE email = $1",
    [email]
  );

  if (existing.rowCount > 0) {
    const err = new Error("Email is already registered");
    err.statusCode = 409;
    throw err;
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const { rows } = await pool.query(
    `INSERT INTO users (username, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id, username, email, avatar_url, created_at`,
    [username, email, passwordHash]
  );

  const user = rows[0];
  const token = signAccessToken(user);

  return { user, token };
}

export async function loginUser({ email, password }) {
  const { rows } = await pool.query(
    `SELECT id, username, email, password_hash, avatar_url, created_at
     FROM users
     WHERE email = $1`,
    [email]
  );

  const user = rows[0];
  if (!user) {
    const err = new Error("Invalid email or password");
    err.statusCode = 401;
    throw err;
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    const err = new Error("Invalid email or password");
    err.statusCode = 401;
    throw err;
  }

  const safeUser = {
    id: user.id,
    username: user.username,
    email: user.email,
    avatar_url: user.avatar_url,
    created_at: user.created_at,
  };

  const token = signAccessToken(safeUser);
  return { user: safeUser, token };
}

export async function getUserById(userId) {
  const { rows } = await pool.query(
    `SELECT id, username, email, avatar_url, created_at
     FROM users
     WHERE id = $1`,
    [userId]
  );

  return rows[0] || null;
}

export async function getWorkspaceMembership(workspaceId, userId) {
  const { rows } = await pool.query(
    `SELECT workspace_id, user_id, role, joined_at
     FROM workspace_members
     WHERE workspace_id = $1 AND user_id = $2`,
    [workspaceId, userId]
  );

  return rows[0] || null;
}