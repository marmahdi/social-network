CREATE TABLE groups (
    id TEXT PRIMARY KEY,
    creator_id INTEGER NOT NULL,
    title TEXT,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (creator_id) REFERENCES users(id)
);