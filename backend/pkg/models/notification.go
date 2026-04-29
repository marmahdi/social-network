package models

import "time"

type Notification struct {
	ID            string    `json:"id"`
	UserID        int64    `json:"user_id"`
	ActorID       *string   `json:"actor_id,omitempty"`
	Type          *string   `json:"type"`
	ReferenceID   *string   `json:"reference_id,omitempty"`
	ReferenceType *string   `json:"reference_type,omitempty"`
	IsRead        bool      `json:"is_read"`
	CreatedAt     time.Time `json:"created_at"`
}