CREATE TABLE definition (signature TEXT NOT NULL);
CREATE TABLE records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    revision INTEGER NOT NULL DEFAULT 1 CHECK(revision >= 1),
    payload TEXT NOT NULL
);
