CREATE TABLE projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
    revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
    updated_at TEXT NOT NULL
);
CREATE TABLE project_fields (
    project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    position INTEGER NOT NULL CHECK (position BETWEEN 0 AND 7),
    label TEXT NOT NULL CHECK (length(label) BETWEEN 1 AND 30),
    kind TEXT NOT NULL CHECK (kind IN ('text', 'number', 'date')),
    required INTEGER NOT NULL CHECK (required IN (0, 1)),
    PRIMARY KEY (project_id, position),
    UNIQUE (project_id, label)
);
