package ws

import (
	// "github.com/gorilla/websocket"
	"encoding/json"
)

type Hub struct{
	clients    map[int64]*Client
	broadcast chan []byte
	register chan *Client
	unregister chan *Client
}

type WSMessage struct {
	Type        string `json:"type"`
	SenderID    int64  `json:"sender_id"`
	RecipientID int64  `json:"recipient_id"`
	Content     string `json:"content"`
	MessageID   string `json:"message_id,omitempty"`
	CreatedAt   string `json:"created_at,omitempty"`
}


func NewHub() *Hub{
	return &Hub{
		broadcast: 	make(chan []byte,256),
		register: 	make(chan *Client),
		unregister: make(chan *Client),
		clients: 	make(map[int64]*Client),
	}
}

func (h *Hub) Run(){
	for {
		select{
		case client := <-h.register:
            h.clients[client.userID] = client
		case client := <-h.unregister:
			if existing,ok := h.clients[client.userID];ok&&existing == client{
				delete(h.clients,client.userID)
				close(client.send)
			}
		case message := <-h.broadcast:
			var msg WSMessage
			if err := json.Unmarshal(message, &msg); err != nil {
				continue
			}
			recipient, ok := h.clients[msg.RecipientID]
			if ok {
				select{
				case recipient.send <- message:
				default:
					close(recipient.send)
					delete(h.clients,msg.RecipientID)
				}
				sender, ok := h.clients[msg.SenderID]
				if ok && msg.SenderID != msg.RecipientID{
					select{
					case sender.send <- message:
					default:
						close(sender.send)
						delete(h.clients,msg.SenderID)
					}
				}
			}
		}
	}
}