# SyncDeck

A real-time collaborative Kanban board where every task card contains a shared Monaco Editor — think Linear meets Google Docs. Multiple users can move cards, write specs, drop code snippets, and co-edit runbooks simultaneously, with changes reflected live across every connected client.

---

## What makes this interesting architecturally

Most real-time demos sync a single text box. SyncDeck manages **two fundamentally different types of state** at once:

| State type | What it covers | How it's synced |
|---|---|---|
| **Board state** (structured) | Columns, card titles, assignees, card order | REST + WebSockets → PostgreSQL |
| **Document state** (high-frequency) | Every keystroke inside a task's Monaco editor | Yjs CRDT in memory → debounced snapshot to PostgreSQL |

Funneling every keystroke through the database would immediately saturate it. Instead, Yjs handles in-memory conflict resolution across clients, and a background worker snapshots the final document state to Postgres every few seconds after typing stops. This is the same pattern used by Notion and Figma.

When running multiple containers behind a load balancer, an **ElastiCache Redis** pub/sub bus bridges the instances so an edit on Container A reaches a user connected to Container B instantly.

---

## Tech stack

**Frontend**
- React 19 + Vite
- Tailwind CSS v4
- [`@monaco-editor/react`](https://github.com/suren-atoyan/monaco-editor-react) — the editor itself
- [`yjs`](https://github.com/yjs/yjs) + [`y-monaco`](https://github.com/yjs/y-monaco) — CRDT-based shared document state
- [`y-socket.io`](https://github.com/MaxNoetzold/y-socket.io) — Yjs provider over Socket.IO

**Backend**
- Node.js + Express 5
- Socket.IO — WebSocket transport for both board events and Yjs sync
- `y-socket.io` server — manages Y.Doc instances per room

**Planned / production layers**
- PostgreSQL (Amazon RDS) — board structure + periodic Yjs binary snapshots (`bytea`)
- Redis (Amazon ElastiCache) — Socket.IO Redis adapter for multi-container pub/sub
- AWS ECS Fargate — containerized compute across multiple Availability Zones
- Application Load Balancer — HTTPS termination, WebSocket upgrade (`wss://`)
- Amazon ECR — Docker image registry
- Amazon CloudWatch — container logs, WebSocket connection metrics, ALB health checks

---

## Project structure

```
sync-deck/
├── backend/
cp .env.example .env
│   ├── server.js
│   └── package.json
└── frontend/
The Vite development server starts on `http://localhost:5173` by default. Set `VITE_API_URL` in `frontend/.env` if the API is hosted somewhere other than `http://localhost:3000/api`.
    │   ├── app/
**3. Register or sign in**
    │   │   └── App.css
Navigate to `http://localhost:5173` and create an account or sign in. The frontend stores the returned bearer token and loads your workspaces, boards, tasks, comments, and task activity from the API.
    ├── index.html
The backend's CORS `CLIENT_URL` must match the frontend origin; its default is `http://localhost:5173`.
```

---

## Getting started

### Prerequisites

- Node.js 18+
- npm

### Run locally

**1. Start the backend**

```bash
cd backend
npm install
npm run dev
```

The server listens on `http://localhost:3000`.

**2. Start the frontend**

```bash
cd frontend
npm install
npm run dev
```

Vite starts on `http://localhost:5173` by default.

**3. Open two browser tabs**

Navigate to `http://localhost:5173` in two tabs (or two browsers). Enter different usernames. Edits in one editor appear in the other in real time, with colored cursors showing each collaborator's position.

You can also set a username via query string: `http://localhost:5173?username=alice`

---

## How the real-time sync works

1. Each client creates a `Y.Doc` and connects it to the server via `SocketIOProvider` from `y-socket.io`.
2. The provider joins a named room (`"monaco"`). The server holds one `Y.Doc` per room and relays updates between all clients in that room.
3. `MonacoBinding` from `y-monaco` wires the shared `Y.Text` directly into the Monaco editor model, so the editor reflects the CRDT state rather than local DOM state.
4. Yjs handles concurrent edits without conflicts — no last-write-wins, no operational transform complexity.
5. `provider.awareness` carries presence metadata (username, cursor position) separately from document content, so clients display who is in the room without polluting the document state.

---

## Planned features

- **Kanban board** — columns (Backlog, In Progress, Review, Done) with drag-and-drop via `dnd-kit`; card moves broadcast to all clients over Socket.IO
- **Per-card Monaco editors** — each task card opens its own Yjs room, keyed by `taskId`
- **Presence badges** — avatar indicators on each card showing which users currently have it open
- **Persistence** — debounced Yjs snapshot saves to PostgreSQL; document restored from DB when a card is opened cold
- **Version history** — inspect or restore overwritten snapshots

---

## Production AWS architecture

```
Users
  │  HTTPS / wss://
  ▼
Application Load Balancer (ACM certificate, sticky sessions)
  │
  ├─► ECS Fargate Task (AZ-a)  ─┐
  └─► ECS Fargate Task (AZ-b)  ─┤──► ElastiCache Redis (pub/sub)
                                 │
                                 ├──► RDS PostgreSQL
                                 │      • boards, columns, tasks
                                 │      • y_snapshots (bytea)
                                 │
                                 └──► CloudWatch (logs + metrics)
```

Containers in different AZs stay in sync because every Socket.IO event (board moves, Yjs updates) is published to Redis and fanned out to all container instances. RDS and ElastiCache live in private subnets; only the ALB is public-facing.

### Build order

1. **Local MVP** — Kanban UI + Monaco modal bound to a single Y.Doc, Node.js + Docker Compose
2. **Persistence** — background worker debounce-saves Y.Doc binary state to Postgres; rehydrates on open
3. **Multi-container** — add Redis adapter; verify two local containers on different ports stay in sync
4. **ECS deployment** — push image to ECR, provision RDS + ElastiCache in private subnets, deploy Fargate service behind ALB
