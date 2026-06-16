package ws

import (
	"encoding/json"
	"sync"
)

type Hub struct {
	clients    map[int64]map[*Client]bool
	broadcast  chan []byte
	register   chan *Client
	unregister chan *Client
	mu         sync.RWMutex
}

type WSMessage struct {
	Type            string  `json:"type"`
	SenderID        int64   `json:"sender_id,omitempty"`
	RecipientID     int64   `json:"recipient_id,omitempty"`
	GroupID         string  `json:"group_id,omitempty"`
	Content         string  `json:"content"`
	ID              string  `json:"id,omitempty"`
	CreatedAt       string  `json:"created_at,omitempty"`
	SenderFirstName string  `json:"sender_first_name,omitempty"`
	SenderLastName  string  `json:"sender_last_name,omitempty"`
	SenderAvatar    *string `json:"sender_avatar,omitempty"`
	IsTyping        bool    `json:"is_typing,omitempty"`
}

type PresenceMessage struct {
	Type   string `json:"type"`
	UserID int64  `json:"user_id"`
	Online bool   `json:"online"`
}

// NotificationMessage represents a notification sent to a client over WebSocket
type NotificationMessage struct {
	ID            string `json:"id"`
	Type          string `json:"type"`
	ActorID       string `json:"actor_id,omitempty"`
	ActorName     string `json:"actor_name,omitempty"`
	ReferenceID   string `json:"reference_id,omitempty"`
	ReferenceType string `json:"reference_type,omitempty"`
	IsRead        bool   `json:"is_read"`
	CreatedAt     string `json:"created_at"`
}

// notificationEnvelope wraps a notification for the client
type notificationEnvelope struct {
	Type    string              `json:"type"`
	Payload NotificationMessage `json:"payload"`
}

func NewHub() *Hub {
	return &Hub{
		broadcast:  make(chan []byte, 256),
		register:   make(chan *Client),
		unregister: make(chan *Client),
		clients:    make(map[int64]map[*Client]bool),
	}
}

func (h *Hub) IsOnline(userID int64) bool {
	h.mu.RLock()
	defer h.mu.RUnlock()
	return len(h.clients[userID]) > 0
}

func (h *Hub) OnlineUserIDs() map[int64]bool {
	h.mu.RLock()
	defer h.mu.RUnlock()
	result := make(map[int64]bool, len(h.clients))
	for uid, conns := range h.clients {
		if len(conns) > 0 {
			result[uid] = true
		}
	}
	return result
}

func (h *Hub) broadcastPresence(userID int64, online bool) {
	data, err := json.Marshal(PresenceMessage{
		Type:   "presence",
		UserID: userID,
		Online: online,
	})
	if err != nil {
		return
	}

	h.mu.Lock()
	defer h.mu.Unlock()
	for _, conns := range h.clients {
		for client := range conns {
			select {
			case client.send <- data:
			default:
			}
		}
	}
}

// SendToUser sends a raw payload to every connection belonging to one user
func (h *Hub) SendToUser(userID int64, data []byte) {
	h.mu.RLock()
	defer h.mu.RUnlock()
	for client := range h.clients[userID] {
		select {
		case client.send <- data:
		default:
		}
	}
}

// BroadcastToGroup sends a message to every connected client in a given set of user IDs
func (h *Hub) BroadcastToGroup(memberIDs []int64, data []byte) {
	h.mu.RLock()
	defer h.mu.RUnlock()
	for _, uid := range memberIDs {
		for client := range h.clients[uid] {
			select {
			case client.send <- data:
			default:
			}
		}
	}
}

// BroadcastToAll sends a message to every connected client
func (h *Hub) BroadcastToAll(data []byte) {
	h.mu.RLock()
	defer h.mu.RUnlock()
	for _, conns := range h.clients {
		for client := range conns {
			select {
			case client.send <- data:
			default:
			}
		}
	}
}

// SendNotificationToUser sends a notification envelope to a specific user
func (h *Hub) SendNotificationToUser(userID int64, notification NotificationMessage) error {
	envelope := notificationEnvelope{
		Type:    "notification",
		Payload: notification,
	}
	data, err := json.Marshal(envelope)
	if err != nil {
		return err
	}

	h.mu.RLock()
	conns := h.clients[userID]
	h.mu.RUnlock()

	for client := range conns {
		select {
		case client.send <- data:
		default:
		}
	}
	return nil
}

func (h *Hub) Run() {
	for {
		select {
		case client := <-h.register:
			h.mu.Lock()
			wasOffline := len(h.clients[client.userID]) == 0
			if h.clients[client.userID] == nil {
				h.clients[client.userID] = make(map[*Client]bool)
			}
			h.clients[client.userID][client] = true
			h.mu.Unlock()

			if wasOffline {
				h.broadcastPresence(client.userID, true)
			}

		case client := <-h.unregister:
			h.mu.Lock()
			nowOffline := false
			if connections, ok := h.clients[client.userID]; ok {
				if _, exists := connections[client]; exists {
					delete(connections, client)
					close(client.send)
					if len(connections) == 0 {
						delete(h.clients, client.userID)
						nowOffline = true
					}
				}
			}
			h.mu.Unlock()

			if nowOffline {
				h.broadcastPresence(client.userID, false)
			}

		case message := <-h.broadcast:
			var msg WSMessage
			if err := json.Unmarshal(message, &msg); err != nil {
				continue
			}

			h.mu.Lock()
			if recipientConns, ok := h.clients[msg.RecipientID]; ok {
				for client := range recipientConns {
					select {
					case client.send <- message:
					default:
						close(client.send)
						delete(recipientConns, client)
					}
				}
				if len(recipientConns) == 0 {
					delete(h.clients, msg.RecipientID)
				}
			}

			if msg.SenderID != msg.RecipientID {
				if senderConns, ok := h.clients[msg.SenderID]; ok {
					for client := range senderConns {
						select {
						case client.send <- message:
						default:
							close(client.send)
							delete(senderConns, client)
						}
					}
					if len(senderConns) == 0 {
						delete(h.clients, msg.SenderID)
					}
				}
			}
			h.mu.Unlock()
		}
	}
}
