package ws

import (
	"encoding/json"
	"log"
)

// Message represents a WebSocket message with a type and payload
type Message struct {
	Type    string          `json:"type"` // notification, message, etc.
	Payload json.RawMessage `json:"payload"`
}

// NotificationMessage represents a notification to be sent to a client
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

type UserMessage struct {
	UserID  string
	Message []byte
}

type Hub struct {
	// Map of user ID to list of connected clients
	userClients map[string][]*Client
	register    chan *Client
	unregister  chan *Client
	userMessage chan UserMessage
}

func NewHub() *Hub {
	return &Hub{
		userClients: make(map[string][]*Client),
		register:    make(chan *Client),
		unregister:  make(chan *Client),
		userMessage: make(chan UserMessage, 256),
	}
}

func (h *Hub) Run() {
	for {
		select {
		case client := <-h.register:
			if client.userID != "" {
				h.userClients[client.userID] = append(h.userClients[client.userID], client)
				log.Printf("Client registered for user %s (total: %d)\n", client.userID, len(h.userClients[client.userID]))
			}
		case client := <-h.unregister:
			if client.userID != "" {
				clients := h.userClients[client.userID]
				for i, c := range clients {
					if c == client {
						h.userClients[client.userID] = append(clients[:i], clients[i+1:]...)
						close(client.send)
						log.Printf("Client unregistered for user %s (total: %d)\n", client.userID, len(h.userClients[client.userID]))
						if len(h.userClients[client.userID]) == 0 {
							delete(h.userClients, client.userID)
						}
						break
					}
				}
			}
		case userMsg := <-h.userMessage:
			if clients, exists := h.userClients[userMsg.UserID]; exists {
				for _, client := range clients {
					select {
					case client.send <- userMsg.Message:
					default:
						// Client's send channel is full, close and remove it
						go func(c *Client) {
							h.unregister <- c
						}(client)
					}
				}
			}
		}
	}
}

// SendNotificationToUser sends a notification to a specific user
func (h *Hub) SendNotificationToUser(userID string, notification NotificationMessage) error {
	message := Message{
		Type: "notification",
	}
	payload, err := json.Marshal(notification)
	if err != nil {
		log.Printf("Error marshaling notification: %v\n", err)
		return err
	}
	message.Payload = payload

	msgBytes, err := json.Marshal(message)
	if err != nil {
		log.Printf("Error marshaling message: %v\n", err)
		return err
	}

	h.userMessage <- UserMessage{
		UserID:  userID,
		Message: msgBytes,
	}
	return nil
}
