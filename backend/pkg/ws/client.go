package ws

import (
	"encoding/json"
	"log"
	"time"

	"github.com/google/uuid"
	"github.com/gorilla/websocket"

	"social-network/pkg/db/sqlite"
)

type Client struct {
	hub *Hub
	conn *websocket.Conn
	send chan []byte
	userID int64
}

func (c *Client) ReadPump() {
	defer func() {
		c.hub.unregister <- c
		c.conn.Close()
	}()

	for {
		_, raw, err := c.conn.ReadMessage()
		if err != nil {
			break
		}

		var msg WSMessage
		if err := json.Unmarshal(raw, &msg); err != nil {
			continue
		}

		if msg.Type != "chat" {
			continue
		}

		// Enforce sender identity from the authenticated connection
		msg.SenderID = c.userID

		// Persist to DB
		msgID := uuid.New().String()
		now := time.Now().UTC()
		msg.MessageID = msgID
		msg.CreatedAt = now.Format(time.RFC3339)

		db := sqlite.GetDB()
		_, dbErr := db.Exec(`
			INSERT INTO messages (id, sender_id, recipient_id, content, is_read, created_at)
			VALUES (?, ?, ?, ?, 0, ?)
		`, msgID, msg.SenderID, msg.RecipientID, msg.Content, now)
		if dbErr != nil {
			log.Printf("ws: failed to save message: %v", dbErr)
		}

		// Re-marshal with server-assigned fields
		enriched, err := json.Marshal(msg)
		if err != nil {
			continue
		}

		c.hub.broadcast <- enriched
	}
}

func (c *Client) WritePump() {
	defer func() {
		c.conn.Close()
	}()

	for message := range c.send {
		err := c.conn.WriteMessage(websocket.TextMessage, message)
		if err != nil {
			return
		}
	}

	c.conn.WriteMessage(websocket.CloseMessage, []byte{})
}
