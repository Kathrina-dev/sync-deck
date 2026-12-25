import * as Y from "yjs";
import { pool } from "../config/database.js";

async function readDocumentState(client, documentId) {
  const { rows: [snapshot] } = await client.query(
    `SELECT snapshot_data FROM document_snapshots WHERE document_id = $1 ORDER BY id DESC LIMIT 1`,
    [documentId]
  );
  if (snapshot) return snapshot.snapshot_data;

  const { rows: updates } = await client.query(
    `SELECT update_data FROM document_updates WHERE document_id = $1 ORDER BY id`,
    [documentId]
  );
  return updates.length ? Y.mergeUpdates(updates.map((update) => update.update_data)) : null;
}

export function loadDocumentState(documentId) {
  return readDocumentState(pool, documentId);
}

export async function saveDocumentState(documentId, state, updates) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const locked = await client.query(
      "SELECT id FROM task_documents WHERE id = $1 FOR UPDATE",
      [documentId]
    );
    if (!locked.rowCount) {
      await client.query("ROLLBACK");
      return null;
    }

    const persisted = await readDocumentState(client, documentId);
    const snapshot = persisted ? Y.mergeUpdates([persisted, state]) : state;
    await client.query(
      `INSERT INTO document_updates (document_id, update_data) VALUES ($1, $2)`,
      [documentId, Buffer.from(Y.mergeUpdates(updates))]
    );
    await client.query(
      `INSERT INTO document_snapshots (document_id, snapshot_data, state_vector) VALUES ($1, $2, $3)`,
      [documentId, Buffer.from(snapshot), Buffer.from(Y.encodeStateVectorFromUpdate(snapshot))]
    );
    await client.query("UPDATE task_documents SET updated_at = NOW() WHERE id = $1", [documentId]);
    await client.query("COMMIT");
    return snapshot;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
