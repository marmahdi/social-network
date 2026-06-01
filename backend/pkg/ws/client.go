package ws

import (
	"encoding/json"
	"log"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/gorilla/websocket"

	"social-network/pkg/db/sqlite"
	"social-network/pkg/repositories"
)

const (
	writeWait      = 10 * time.Second
	pongWait       = 60 * time.Second
	pingPeriod     = (pongWait * 9) / 10
	maxMessageSize = 512 * 1024
)

type Client struct {
	hub    *Hub
	conn   *websocket.Conn
	send   chan []byte
	userID int64
}

func (c *Client) ReadPump() {
	defer func() {
		c.hub.unregister <- c
		c.conn.Close()
	}()

	c.conn.SetReadLimit(maxMessageSize)
	c.conn.SetReadDeadline(time.Now().Add(pongWait))
	c.conn.SetPongHandler(func(string) error {
		c.conn.SetReadDeadline(time.Now().Add(pongWait))
		return nil
	})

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

		if strings.TrimSpace(msg.Content) == "" {
			continue
		}

		msg.SenderID = c.userID
		msgID := uuid.New().String()
		now := time.Now().UTC()
		msg.ID = msgID
		msg.CreatedAt = now.Format(time.RFC3339)

		db := sqlite.GetDB()

		if msg.GroupID != "" {
			// ── GROUP MESSAGE ──────────────────────────────────────────────
			ok, err := repositories.IsAcceptedGroupMember(msg.GroupID, c.userID)
			if err != nil || !ok {
				continue
			}

			// Enrich with sender name for display
			if user, err := repositories.GetUserByID(c.userID); err == nil {
				msg.SenderFirstName = user.FirstName
				msg.SenderLastName = user.LastName
				msg.SenderAvatar = user.AvatarPath
			}

			_, dbErr := db.Exec(`
				INSERT INTO messages (id, sender_id, group_id, content, is_read, created_at)
				VALUES (?, ?, ?, ?, 0, ?)
			`, msgID, msg.SenderID, msg.GroupID, msg.Content, now)
			if dbErr != nil {
				log.Printf("ws: failed to save group message: %v", dbErr)
			}

			enriched, err := json.Marshal(msg)
			if err != nil {
				continue
			}

			memberIDs, err := repositories.GetAcceptedGroupMemberIDs(msg.GroupID)
			if err != nil {
				continue
			}
			c.hub.BroadcastToGroup(memberIDs, enriched)

		} else {
			// ── DIRECT MESSAGE ─────────────────────────────────────────────
			if msg.RecipientID == 0 {
				continue // malformed message — no recipient
			}
			_, dbErr := db.Exec(`
				INSERT INTO messages (id, sender_id, recipient_id, content, is_read, created_at)
				VALUES (?, ?, ?, ?, 0, ?)
			`, msgID, msg.SenderID, msg.RecipientID, msg.Content, now)
			if dbErr != nil {
				log.Printf("ws: failed to save message: %v", dbErr)
			}

			enriched, err := json.Marshal(msg)
			if err != nil {
				continue
			}

			c.hub.broadcast <- enriched
		}
	}
}

func (c *Client) WritePump() {
	ticker := time.NewTicker(pingPeriod)
	defer func() {
		ticker.Stop()
		c.conn.Close()
	}()

	for {
		select {
		case message, ok := <-c.send:
			c.conn.SetWriteDeadline(time.Now().Add(writeWait))
			if !ok {
				c.conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}
			if err := c.conn.WriteMessage(websocket.TextMessage, message); err != nil {
				return
			}
		case <-ticker.C:
			c.conn.SetWriteDeadline(time.Now().Add(writeWait))
			if err := c.conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}
