CREATE TABLE event_responses (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL,
    user_id INTEGER NOT NULL,
    response TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (event_id) REFERENCES group_events(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id)
);