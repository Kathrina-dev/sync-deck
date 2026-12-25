CREATE TABLE notification_events (
    id BIGSERIAL PRIMARY KEY,
    board_id UUID NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('board.joined', 'board.invited', 'comment.created')),
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    recipient_email TEXT,
    invite_id UUID REFERENCES board_invites(id) ON DELETE SET NULL,
    task_id UUID REFERENCES tasks(id) ON DELETE SET NULL,
    task_identifier TEXT,
    task_title TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notification_events_board ON notification_events (board_id, created_at DESC);
CREATE INDEX idx_notification_events_recipient ON notification_events (recipient_email, created_at DESC)
    WHERE kind = 'board.invited';

INSERT INTO notification_events (board_id, kind, actor_id, recipient_email, invite_id, created_at)
SELECT board_id, 'board.invited', invited_by, email, id, invited_at
FROM board_invites;

INSERT INTO notification_events (board_id, kind, actor_id, created_at)
SELECT board_id, 'board.joined', user_id, joined_at
FROM board_members
WHERE role <> 'owner';

INSERT INTO notification_events (board_id, kind, actor_id, task_id, task_identifier, task_title, created_at)
SELECT t.board_id, 'comment.created', c.user_id, t.id, t.identifier, t.title, c.created_at
FROM comments c
JOIN tasks t ON t.id = c.task_id
WHERE c.created_at IS NOT NULL;
