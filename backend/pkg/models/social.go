package models

import "time"

type UserSummary struct {
	ID         int64     `json:"id"`
	FirstName  string    `json:"first_name"`
	LastName   string    `json:"last_name"`
	AvatarPath *string   `json:"avatar_path,omitempty"`
	Nickname   *string   `json:"nickname,omitempty"`
	AboutMe    *string   `json:"about_me,omitempty"`
	IsPublic   bool      `json:"is_public"`
	CreatedAt  time.Time `json:"created_at"`
}

type ProfileResponse struct {
	User           UserSummary   `json:"user"`
	Followers      []UserSummary `json:"followers"`
	Following      []UserSummary `json:"following"`
	Relationship   string        `json:"relationship"`
	CanView        bool          `json:"can_view"`
	CanFollow      bool          `json:"can_follow"`
	IsSelf         bool          `json:"is_self"`
	FollowerCount  int           `json:"follower_count"`
	FollowingCount int           `json:"following_count"`
	PostsCount 	   int			`json:"posts_count"`
	ProfileInfo    *User         `json:"profile_info,omitempty"`
}

type FollowRequestItem struct {
	FollowID  string      `json:"follow_id"`
	Follower  UserSummary `json:"follower"`
	CreatedAt time.Time   `json:"created_at"`
	Status    string      `json:"status"`
}

type NotificationItem struct {
	ID            string       `json:"id"`
	Type          string       `json:"type"`
	Actor         *UserSummary `json:"actor,omitempty"`
	ReferenceID   *string      `json:"reference_id,omitempty"`
	ReferenceType *string      `json:"reference_type,omitempty"`
	IsRead        bool         `json:"is_read"`
	CreatedAt     time.Time    `json:"created_at"`
}
