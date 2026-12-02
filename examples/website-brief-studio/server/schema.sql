CREATE TABLE projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0),
    brief TEXT NOT NULL CHECK (length(brief) BETWEEN 1 AND 4000),
    title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 80),
    theme TEXT NOT NULL CHECK (theme IN ('calm','warm','contrast')),
    plan TEXT NOT NULL CHECK (json_valid(plan)),
    updated_at TEXT NOT NULL
);
