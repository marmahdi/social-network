package models

import "time"

type Post struct {
	ID        string    `json:"id"`
	UserID    string    `json:"user_id"`
	GroupID   *string   `json:"group_id,omitempty"`
	Content   *string   `json:"content"`
	ImagePath *string   `json:"image_path,omitempty"`
	Privacy   *string   `json:"privacy"`
	CreatedAt time.Time `json:"created_at"`
}

type PostPrivacyTarget struct {
	ID     string `json:"id"`
	PostID string `json:"post_id"`
	UserID string `json:"user_id"`
}