package models

import "time"

type Follow struct {
	ID         string    `json:"id"`
	FollowerID int64    `json:"follower_id"`
	FolloweeID int64    `json:"followee_id"`
	Status     *string   `json:"status"` // pending, accepted
	CreatedAt  time.Time `json:"created_at"`
}