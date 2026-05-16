package handlers

import (
	"net/http"
	"time"

	"social-network/pkg/repositories"
	"social-network/pkg/ws"
)

var GlobalHub *ws.Hub

func InitHub() {
	GlobalHub = ws.NewHub()
	go GlobalHub.Run()
}

func WSHandler(w http.ResponseWriter, r *http.Request) {
	cookie, err := r.Cookie("session_token")
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}
	session, err := repositories.GetSessionByToken(cookie.Value)
	if err != nil || session.ExpiresAt == nil || session.ExpiresAt.Before(time.Now()) {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}
	ws.ServeWs(GlobalHub, session.UserID, w, r)
}