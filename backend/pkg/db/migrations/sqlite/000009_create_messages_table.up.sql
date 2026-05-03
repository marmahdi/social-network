CREATE TABLE messages (
    id TEXT PRIMARY KEY,
    sender_id INTEGER NOT NULL,
    recipient_id INTEGER,
    group_id TEXT,
    content TEXT,
    is_read BOOLEAN DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sender_id) REFERENCES users(id),
    FOREIGN KEY (recipient_id) REFERENCES users(id),
    FOREIGN KEY (group_id) REFERENCES groups(id)
);