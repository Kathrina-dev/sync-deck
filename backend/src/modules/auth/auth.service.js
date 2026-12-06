
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { pool } from "../../config/database.js";
import { env } from "../../config/env.js";

export async function registerUser({
  username,
  email,
  password
}) {
  const passwordHash = await bcrypt.hash(password, 12);

  const result = await pool.query(
    `INSERT INTO users(username, email, password_hash)
     VALUES($1, $2, $3)
     RETURNING id, username, email, created_at`,
    [username, email.toLowerCase(), passwordHash]
  );

  return result.rows[0];
}

export async function loginUser({ email, password }) {
  const result = await pool.query(
    "SELECT * FROM users WHERE email = $1",
    [email.toLowerCase()]
  );

  const user = result.rows[0];

  if (!user) {
    throw new Error("Invalid email or password");
  }

  const valid = await bcrypt.compare(
    password,
    user.password_hash
  );

  if (!valid) {
    throw new Error("Invalid email or password");
  }

  const token = jwt.sign(
    { sub: user.id },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );

  return {
    token,
    user: {
      id: user.id,
      username: user.username,
      email: user.email
    }
  };
}
