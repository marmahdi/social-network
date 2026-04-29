package handlers

import (
	"encoding/json"
	"net/http"
	"social-network/pkg/repositories"
	"time"
)

func SessionHandler(w http.ResponseWriter, r *http.Request) {
	
	_ = repositories.DeleteExpiredSessions()
	
	cookie, err := r.Cookie("session_token")
	if err != nil {
		w.WriteHeader(http.StatusUnauthorized)
		json.NewEncoder(w).Encode(map[string]string{
			"error": "No session",
		})
		return
	}

	session, err := repositories.GetSessionByToken(cookie.Value)
	if err != nil || session.ExpiresAt == nil || session.ExpiresAt.Before(time.Now()) {
		w.WriteHeader(http.StatusUnauthorized)
		json.NewEncoder(w).Encode(map[string]string{
			"error": "Invalid session",
		})
		return
	}

	json.NewEncoder(w).Encode(map[string]string{
		"message": "Valid session",
	})
}
