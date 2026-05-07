package repositories

import (
	"social-network/pkg/db/sqlite"
	"social-network/pkg/models"

	"github.com/google/uuid"
)

func SaveMessage(msg *models.Message)error{
	db := sqlite.GetDB()
	id := uuid.New().String()
	msg.ID = id

	_, err := db.Exec(`
		INSERT INTO messages (id, sender_id, recipient_id, content, is_read, created_at)
		VALUES (?, ?, ?, ?, 0, CURRENT_TIMESTAMP)
	`, msg.ID, msg.SenderID, msg.RecipientID, msg.Content)
	return err
	
}

func GetConversation(userA,userB int64)([]models.Message,error){
	db := sqlite.GetDB()

	rows,err:= db.Query(`SELECT id, sender_id, recipient_id, content, is_read, created_at
	FROM messages
	WHERE group_id IS NULL
		AND (
		(sender_id = ? && recipient_id = ?)
		OR (sender_id = ? && recipient_id = ?))
		ORDER BY created_at ASC
		LIMIT 100
	`,userA,userB,userB,userA)
	if err != nil {
		return nil,err
	}
	defer rows.Close()

	var msgs []models.Message
	for rows.Next(){
		var m models.Message
		err := rows.Scan(&m.ID,&m.SenderID,&m.RecipientID,&m.Content,&m.IsRead,&m.CreatedAt)
		if err != nil{
			return nil, err
		}
		msgs=append(msgs, m)
	}
	return msgs,nil
}

func MarkConversationRead(senderID, recipientID int64) error {
	db := sqlite.GetDB()
	_, err := db.Exec(`
		UPDATE messages SET is_read = 1
		WHERE sender_id = ? AND recipient_id = ? AND is_read = 0
	`, senderID, recipientID)
	return err
}

func GetChatContacts(userID int64)([]int64,error){
	db := sqlite.GetDB()
	rows,err:= db.Query(`
		SELECT DISTINCT
			CASE WHEN sender_id = ? THEN recipient_id ELSE sender_id END AS other_id
		FROM messages
		WHERE group_id IS NULL
			AND (sender_id = ? OR recipient_id = ?)
	`,userID,userID,userID)
	if err != nil {
		return nil,err
	}
	defer rows.Close()
	var ids []int64
	for rows.Next(){
		var id int64
		err := rows.Scan(&id)
		if err != nil {
			return nil ,err
		}
		ids = append(ids, id)
	}
	return ids,nil
	
}