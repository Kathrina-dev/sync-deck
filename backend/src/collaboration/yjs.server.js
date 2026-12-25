import { YSocketIO } from "y-socket.io/dist/server";
import * as Y from "yjs";
import { authorizeTaskDocument } from "./document.service.js";
import { loadDocumentState, saveDocumentState } from "./document.persistence.js";

const snapshotIntervalMs = 5000;
const idleTimeoutMs = 60000;
const restoredState = Symbol("restored PostgreSQL state");

export function initializeYjs(io) {
  const ySocketIO = new YSocketIO(io, { gcEnabled: true });
  const loading = new WeakMap();
  const initialStates = new WeakMap();
  const documents = new Map();

  ySocketIO.initialize();

  ySocketIO.nsp.use(async (socket, next) => {
    const taskId = socket.nsp.name.slice("/yjs|".length);
    try {
      const documentId = await authorizeTaskDocument(socket.handshake.auth?.token, taskId);
      if (!documentId) return next(new Error("Document access denied"));

      const resident = ySocketIO.documents.get(taskId);
      if (resident) {
        documents.get(resident).idleSince = null;
      } else {
        if (!loading.has(socket.nsp)) {
          loading.set(socket.nsp, loadDocumentState(documentId).then((state) => {
            initialStates.set(socket.nsp, { documentId, state });
          }).finally(() => loading.delete(socket.nsp)));
        }
        await loading.get(socket.nsp);
      }
      return next();
    } catch (error) {
      console.error("Could not open task document:", error);
      return next(new Error("Could not open task document"));
    }
  });

  ySocketIO.on("document-loaded", (doc) => {
    const { documentId, state } = initialStates.get(doc.namespace);
    initialStates.delete(doc.namespace);
    if (state) Y.applyUpdate(doc, state);

    const entry = { doc, documentId, pending: [], saving: null, idleSince: null };
    doc.on("update", (update, origin) => {
      if (origin !== restoredState) entry.pending.push(update);
    });
    documents.set(doc, entry);
  });

  ySocketIO.on("document-destroy", (doc) => documents.delete(doc));

  function flush(entry) {
    if (entry.saving) return entry.saving;
    if (!entry.pending.length) return;

    const updates = entry.pending.splice(0);
    entry.saving = saveDocumentState(entry.documentId, Y.encodeStateAsUpdate(entry.doc), updates)
      .then((saved) => {
        if (saved) Y.applyUpdate(entry.doc, saved, restoredState);
      })
      .catch((error) => {
        entry.pending.unshift(...updates);
        throw error;
      })
      .finally(() => { entry.saving = null; });

    return entry.saving;
  }

  async function checkpoint(entry) {
    try {
      // Check idleness before awaiting a database write so a new client can keep the document resident.
      entry.idleSince = entry.doc.namespace.sockets.size ? null : entry.idleSince ?? Date.now();
      await flush(entry);
      if (!entry.saving && !entry.pending.length && !entry.doc.namespace.sockets.size
          && entry.idleSince !== null && Date.now() - entry.idleSince >= idleTimeoutMs) {
        await entry.doc.destroy();
      }
    } catch (error) {
      console.error("Could not save task document snapshot:", error);
    }
  }

  const timer = setInterval(() => {
    for (const entry of documents.values()) void checkpoint(entry);
  }, snapshotIntervalMs);
  timer.unref();

  return {
    async close() {
      clearInterval(timer);
      await Promise.all([...documents.values()].map(async (entry) => {
        try {
          await entry.saving?.catch(() => {});
          await flush(entry);
        } finally {
          await entry.doc.destroy();
        }
      }));
    },
  };
}
