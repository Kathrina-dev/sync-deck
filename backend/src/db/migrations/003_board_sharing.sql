CREATE TABLE board_members (
    board_id UUID NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL DEFAULT 'member'
        CHECK (role IN ('owner', 'admin', 'member')),
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (board_id, user_id)
);

INSERT INTO board_members (board_id, user_id, role)
SELECT b.id, wm.user_id,
       CASE WHEN wm.role IN ('owner', 'admin') THEN wm.role ELSE 'member' END
FROM boards b
JOIN workspace_members wm ON wm.workspace_id = b.workspace_id
ON CONFLICT (board_id, user_id) DO NOTHING;

CREATE TABLE board_invites (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    board_id UUID NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'member'
        CHECK (role IN ('admin', 'member')),
    invited_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'accepted', 'declined')),
    invited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    accepted_at TIMESTAMPTZ,
    UNIQUE (board_id, email)
);

CREATE INDEX idx_board_invites_email_status
ON board_invites(email, status);

DROP TABLE IF EXISTS workspace_invites;
ALTER TABLE boards DROP COLUMN workspace_id;
DROP TABLE workspace_members;
DROP TABLE workspaces;
