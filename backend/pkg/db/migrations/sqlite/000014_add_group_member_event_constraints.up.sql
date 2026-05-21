CREATE UNIQUE INDEX idx_group_members_group_user ON group_members(group_id, user_id);
CREATE UNIQUE INDEX idx_event_responses_event_user ON event_responses(event_id, user_id);

CREATE INDEX idx_group_members_status ON group_members(group_id, status);
CREATE INDEX idx_group_events_group_id ON group_events(group_id);
