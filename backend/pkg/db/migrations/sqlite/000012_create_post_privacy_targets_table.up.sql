CREATE TABLE post_privacy_targets (
    id TEXT PRIMARY KEY,
    post_id TEXT NOT NULL,
    user_id INTEGER NOT NULL,
    FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id)
);