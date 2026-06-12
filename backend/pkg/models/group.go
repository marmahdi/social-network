package models

import "time"

type Group struct {
	ID          string    `json:"id"`
	CreatorID   int64     `json:"creator_id"`
	Title       *string   `json:"title"`
	Description *string   `json:"description"`
	CreatedAt   time.Time `json:"created_at"`
}

type GroupMember struct {
	ID        string    `json:"id"`
	GroupID   string    `json:"group_id"`
	UserID    int64     `json:"user_id"`
	Status    *string   `json:"status"`
	CreatedAt time.Time `json:"created_at"`
}

type GroupWithMeta struct {
	Group
	CreatorFirstName   string  `json:"creator_first_name"`
	CreatorLastName    string  `json:"creator_last_name"`
	MemberStatus       *string `json:"member_status,omitempty"`
	RelationshipStatus string  `json:"relationship_status"`
	MemberCount        int     `json:"member_count"`
	IsCreator          bool    `json:"is_creator"`
}

type GroupEvent struct {
	ID          string     `json:"id"`
	GroupID     string     `json:"group_id"`
	CreatorID   int64      `json:"creator_id"`
	Title       *string    `json:"title"`
	Description *string    `json:"description"`
	EventTime   *time.Time `json:"event_time"`
	CreatedAt   time.Time  `json:"created_at"`
}

type EventResponse struct {
	ID        string    `json:"id"`
	EventID   string    `json:"event_id"`
	UserID    int64     `json:"user_id"`
	Response  *string   `json:"response"`
	CreatedAt time.Time `json:"created_at"`
}

type GroupEventWithResponse struct {
	GroupEvent
	CreatorFirstName string  `json:"creator_first_name"`
	CreatorLastName  string  `json:"creator_last_name"`
	MyResponse       *string `json:"my_response,omitempty"`
	GoingCount       int     `json:"going_count"`
	NotGoingCount    int     `json:"not_going_count"`
}

type GroupJoinRequestItem struct {
	MembershipID string      `json:"membership_id"`
	User         UserSummary `json:"user"`
	CreatedAt    time.Time   `json:"created_at"`
}

type GroupMemberItem struct {
	MembershipID string      `json:"membership_id"`
	User         UserSummary `json:"user"`
	Status       string      `json:"status"`
	Role         string      `json:"role"`
	CreatedAt    time.Time   `json:"created_at"`
}
