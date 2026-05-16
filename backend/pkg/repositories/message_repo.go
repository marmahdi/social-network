package repositories

import (
	"social-network/pkg/db/sqlite"
	"social-network/pkg/models"
)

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
