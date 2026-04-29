package models

import "time"

type Group struct {
	ID          string    `json:"id"`
	CreatorID   string    `json:"creator_id"`
	Title       *string   `json:"title"`
	Description *string   `json:"description"`
	CreatedAt   time.Time `json:"created_at"`
}

type GroupMember struct {
	ID        string    `json:"id"`
	GroupID   string    `json:"group_id"`
	UserID    int64    `json:"user_id"`
	Status    *string   `json:"status"`
	CreatedAt time.Time `json:"created_at"`
}

type GroupEvent struct {
	ID          string     `json:"id"`
	GroupID     string     `json:"group_id"`
	CreatorID   string     `json:"creator_id"`
	Title       *string    `json:"title"`
	Description *string    `json:"description"`
	EventTime   *time.Time `json:"event_time"`
	CreatedAt   time.Time  `json:"created_at"`
}

type EventResponse struct {
	ID        string    `json:"id"`
	EventID   string    `json:"event_id"`
	UserID    int64    `json:"user_id"`
	Response  *string   `json:"response"`
	CreatedAt time.Time `json:"created_at"`
}