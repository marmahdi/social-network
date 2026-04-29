package models

import "time"

type Follow struct {
	ID         string    `json:"id"`
	FollowerID string    `json:"follower_id"`
	FolloweeID string    `json:"followee_id"`
	Status     *string   `json:"status"` // pending, accepted
	CreatedAt  time.Time `json:"created_at"`
}