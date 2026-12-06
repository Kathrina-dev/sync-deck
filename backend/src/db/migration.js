
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pool } from "../config/database.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function migrate() {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    const migrationPath = path.join(
      __dirname,
      "migrations",
      "001_initial_schema.sql"
    );

    const filename = "001_initial_schema.sql";

    const existing = await client.query(
      "SELECT filename FROM schema_migrations WHERE filename = $1",
      [filename]
    );

    if (existing.rowCount === 0) {
      const sql = await fs.readFile(migrationPath, "utf8");

      await client.query(sql);

      await client.query(
        "INSERT INTO schema_migrations(filename) VALUES($1)",
        [filename]
      );

      console.log(`Applied ${filename}`);
    } else {
      console.log("Migrations already applied");
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

migrate().catch((error) => {
  console.error("Migration failed:", error);
  process.exit(1);
});
