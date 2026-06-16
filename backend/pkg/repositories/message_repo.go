package repositories

import (
	"database/sql"
	"time"

	"social-network/pkg/db/sqlite"
	"social-network/pkg/models"
)

type GroupChatMessage struct {
	ID              string    `json:"id"`
	SenderID        int64     `json:"sender_id"`
	SenderFirstName string    `json:"sender_first_name"`
	SenderLastName  string    `json:"sender_last_name"`
	SenderAvatar    *string   `json:"sender_avatar,omitempty"`
	GroupID         string    `json:"group_id"`
	Content         string    `json:"content"`
	CreatedAt       time.Time `json:"created_at"`
}

func GetGroupMessages(groupID string) ([]GroupChatMessage, error) {
	db := sqlite.GetDB()
	rows, err := db.Query(`
		SELECT m.id, m.sender_id, u.first_name, u.last_name, u.avatar_path,
		       m.group_id, m.content, m.created_at
		FROM messages m
		JOIN users u ON u.id = m.sender_id
		WHERE m.group_id = ?
		ORDER BY m.created_at ASC
		LIMIT 100
	`, groupID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var msgs []GroupChatMessage
	for rows.Next() {
		var msg GroupChatMessage
		var avatar sql.NullString
		var content sql.NullString
		if err := rows.Scan(
			&msg.ID, &msg.SenderID,
			&msg.SenderFirstName, &msg.SenderLastName, &avatar,
			&msg.GroupID, &content, &msg.CreatedAt,
		); err != nil {
			return nil, err
		}
		if avatar.Valid {
			msg.SenderAvatar = &avatar.String
		}
		if content.Valid {
			msg.Content = content.String
		}
		msgs = append(msgs, msg)
	}
	return msgs, nil
}

func GetConversation(userA, userB int64) ([]models.Message, error) {
	db := sqlite.GetDB()

	rows, err := db.Query(`
		SELECT id, sender_id, recipient_id, content, is_read, created_at
		FROM messages
		WHERE group_id IS NULL
			AND (
				(sender_id = ? AND recipient_id = ?)
				OR (sender_id = ? AND recipient_id = ?)
			)
		ORDER BY created_at ASC
		LIMIT 100
	`, userA, userB, userB, userA)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var msgs []models.Message
	for rows.Next() {
		var m models.Message
		err := rows.Scan(&m.ID, &m.SenderID, &m.RecipientID, &m.Content, &m.IsRead, &m.CreatedAt)
		if err != nil {
			return nil, err
		}
		msgs = append(msgs, m)
	}
	return msgs, nil
}

// ChatOverviewItem summarises a DM conversation for the contact list:
// when the last message happened and how many are still unread for the viewer.
type ChatOverviewItem struct {
	UserID      int64     `json:"user_id"`
	LastMessage time.Time `json:"last_message"`
	Unread      int       `json:"unread"`
}

// sqliteTimeLayouts covers the formats go-sqlite3 may store timestamps in.
// MAX(created_at) loses the column's type affinity, so the driver returns it
// as a raw string — we parse it here instead of scanning into time.Time.
var sqliteTimeLayouts = []string{
	"2006-01-02 15:04:05.999999999-07:00",
	"2006-01-02T15:04:05.999999999-07:00",
	"2006-01-02 15:04:05.999999999",
	"2006-01-02T15:04:05.999999999",
	"2006-01-02 15:04:05",
	"2006-01-02T15:04:05",
	time.RFC3339Nano,
	time.RFC3339,
}

func parseSQLiteTime(s string) time.Time {
	for _, layout := range sqliteTimeLayouts {
		if t, err := time.Parse(layout, s); err == nil {
			return t
		}
	}
	return time.Time{}
}

func GetChatOverview(userID int64) ([]ChatOverviewItem, error) {
	db := sqlite.GetDB()

	rows, err := db.Query(`
		SELECT
			CASE WHEN sender_id = ? THEN recipient_id ELSE sender_id END AS other_id,
			MAX(created_at) AS last_message,
			SUM(CASE WHEN recipient_id = ? AND is_read = 0 THEN 1 ELSE 0 END) AS unread
		FROM messages
		WHERE group_id IS NULL AND (sender_id = ? OR recipient_id = ?)
		GROUP BY other_id
	`, userID, userID, userID, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var items []ChatOverviewItem
	for rows.Next() {
		var item ChatOverviewItem
		var otherID sql.NullInt64
		var lastMessage sql.NullString
		if err := rows.Scan(&otherID, &lastMessage, &item.Unread); err != nil {
			return nil, err
		}
		if !otherID.Valid {
			continue
		}
		item.UserID = otherID.Int64
		if lastMessage.Valid {
			item.LastMessage = parseSQLiteTime(lastMessage.String)
		}
		items = append(items, item)
	}
	return items, nil
}

// GetUnreadDMCount returns the total number of unread direct messages for a user.
func GetUnreadDMCount(userID int64) (int, error) {
	db := sqlite.GetDB()
	var count int
	err := db.QueryRow(`
		SELECT COUNT(*) FROM messages
		WHERE group_id IS NULL AND recipient_id = ? AND is_read = 0
	`, userID).Scan(&count)
	return count, err
}

func MarkConversationRead(senderID, recipientID int64) error {
	db := sqlite.GetDB()
	_, err := db.Exec(`
		UPDATE messages SET is_read = 1
		WHERE sender_id = ? AND recipient_id = ? AND is_read = 0
	`, senderID, recipientID)
	return err
}

type ChatContactInfo struct {
	ID         int64
	FirstName  string
	LastName   string
	Nickname   *string
	AvatarPath *string
}

func GetChatContactsWithInfo(userID int64) ([]ChatContactInfo, error) {
	db := sqlite.GetDB()
	rows, err := db.Query(`
		SELECT DISTINCT
			u.id, u.first_name, u.last_name, u.nickname, u.avatar_path
		FROM messages m
		JOIN users u ON u.id = CASE WHEN m.sender_id = ? THEN m.recipient_id ELSE m.sender_id END
		WHERE m.group_id IS NULL
			AND (m.sender_id = ? OR m.recipient_id = ?)
	`, userID, userID, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var contacts []ChatContactInfo
	for rows.Next() {
		var c ChatContactInfo
		if err := rows.Scan(&c.ID, &c.FirstName, &c.LastName, &c.Nickname, &c.AvatarPath); err != nil {
			return nil, err
		}
		contacts = append(contacts, c)
	}
	return contacts, nil
}
