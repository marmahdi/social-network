package models

import "time"

type Post struct {
	ID        string    `json:"id"`
	UserID    int64     `json:"user_id"`
	GroupID   *string   `json:"group_id,omitempty"`
	Title     string    `json:"title"`
	Content   string    `json:"content"`
	ImagePath *string   `json:"image_path,omitempty"`
	Privacy   string    `json:"privacy"` // "public" | "followers" | "private"
	CreatedAt time.Time `json:"created_at"`
}

type PostPrivacyTarget struct {
	ID     string `json:"id"`
	PostID string `json:"post_id"`
	UserID int64  `json:"user_id"`
}

type FeedItem struct {
	ID             string  `json:"id"`
	GroupID        *string `json:"group_id,omitempty"`
	GroupTitle     *string `json:"group_title,omitempty"`
	GroupCreatorID *int64  `json:"group_creator_id,omitempty"`
	Title          string  `json:"title"`
	Content        string  `json:"content"`
	ImagePath      *string `json:"image_path"`
	Privacy        string  `json:"privacy"`
	CreatedAt      string  `json:"created_at"`

	UserID     int64   `json:"user_id"`
	FirstName  string  `json:"first_name"`
	LastName   string  `json:"last_name"`
	AvatarPath *string `json:"avatar_path"`
}
