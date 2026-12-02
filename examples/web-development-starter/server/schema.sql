CREATE TABLE tasks (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    title       TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
    description TEXT NOT NULL CHECK (length(description) <= 2000),
    status      TEXT NOT NULL CHECK (status IN ('todo', 'doing', 'done')),
    priority    TEXT NOT NULL CHECK (priority IN ('low', 'normal', 'high')),
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL
);
CREATE INDEX tasks_status_priority ON tasks (status, priority);
