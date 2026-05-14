package ws

import (
	"encoding/json"
)

type Hub struct {
	clients    map[int64]map[*Client]bool
	broadcast  chan []byte
	register   chan *Client
	unregister chan *Client
}

type WSMessage struct {
	Type        string `json:"type"`
	SenderID    int64  `json:"sender_id"`
	RecipientID int64  `json:"recipient_id"`
	Content     string `json:"content"`
	ID          string `json:"id,omitempty"` 
	CreatedAt   string `json:"created_at,omitempty"`
}

func NewHub() *Hub{
	return &Hub{
		broadcast: 	make(chan []byte,256),
		register: 	make(chan *Client),
		unregister: make(chan *Client),
		clients:    make(map[int64]map[*Client]bool),
	}
}

func (h *Hub) Run(){
	for {
		select{
		case client := <-h.register:
			if h.clients[client.userID] == nil {
				h.clients[client.userID] = make(map[*Client]bool)
			}
			h.clients[client.userID][client] = true

		case client := <-h.unregister:
			if connections, ok := h.clients[client.userID]; ok {
				if _, exists := connections[client]; exists {
					delete(connections, client)
					close(client.send)
					if len(connections) == 0 {
						delete(h.clients, client.userID)
					}
				}
			}
		case message := <-h.broadcast:
			var msg WSMessage
			if err := json.Unmarshal(message, &msg); err != nil {
				continue
			}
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
		}
	}
}