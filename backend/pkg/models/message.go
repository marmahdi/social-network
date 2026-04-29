package models

import "time"

type Message struct {
	ID          string    `json:"id"`
	SenderID    int64    `json:"sender_id"`
	RecipientID *int64   `json:"recipient_id,omitempty"`
	GroupID     *string   `json:"group_id,omitempty"`
	Content     *string   `json:"content"`
	IsRead      bool      `json:"is_read"`
	CreatedAt   time.Time `json:"created_at"`
}