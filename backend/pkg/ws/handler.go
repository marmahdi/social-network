package ws

import (
	"log"
	"net/http"
	"strings"

	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin: func(r *http.Request) bool {
		return true
	},
}

// ServeWs handles WebSocket connections from authenticated users
func ServeWs(hub *Hub, w http.ResponseWriter, r *http.Request) {
	// Extract user ID from request context or cookie
	userID := r.URL.Query().Get("user_id")
	if userID == "" {
		// Try to get from headers 
		userID = r.Header.Get("X-User-ID")
	}

	if userID == "" {
		log.Println("WebSocket connection attempt without user_id")
		http.Error(w, "Missing user_id parameter", http.StatusBadRequest)
		return
	}

	// Trim whitespace
	userID = strings.TrimSpace(userID)

	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Println("Error upgrading to websocket:", err)
		return
	}

	client := &Client{
		hub:    hub,
		conn:   conn,
		send:   make(chan []byte, 256),
		userID: userID,
	}

	client.hub.register <- client
	log.Printf("WebSocket client connected for user: %s\n", userID)

	go client.WritePump()
	client.ReadPump()
}
