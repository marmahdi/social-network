CREATE TABLE posts (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    group_id TEXT,
    title TEXT,
    content TEXT,
    image_path TEXT,
    privacy TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (group_id) REFERENCES groups(id)
);