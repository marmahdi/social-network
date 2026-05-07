package handlers

import (
	"encoding/json"
	"net/http"
	"strconv"

	"social-network/pkg/models"
	"social-network/pkg/repositories"
)

func GetConversationHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	cookie, err := r.Cookie("session_token")
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}
	session, err := repositories.GetSessionByToken(cookie.Value)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	withStr := r.URL.Query().Get("with")
	if withStr == "" {
		http.Error(w, "Missing 'with' parameter", http.StatusBadRequest)
		return
	}
	otherID, err := strconv.ParseInt(withStr, 10, 64)
	if err != nil {
		http.Error(w, "Invalid user ID", http.StatusBadRequest)
		return
	}

	_ = repositories.MarkConversationRead(otherID, session.UserID)

	msgs, err := repositories.GetConversation(session.UserID, otherID)
	if err != nil {
		http.Error(w, "Failed to load messages", http.StatusInternalServerError)
		return
	}

	if msgs == nil {
		msgs = []models.Message{}
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(msgs)
}

func GetChatContactsHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	cookie, err := r.Cookie("session_token")
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}
	session, err := repositories.GetSessionByToken(cookie.Value)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	contactIDs, err := repositories.GetChatContacts(session.UserID)
	if err != nil {
		http.Error(w, "Failed to load contacts", http.StatusInternalServerError)
		return
	}

	type ContactInfo struct {
		ID         int64   `json:"id"`
		FirstName  string  `json:"first_name"`
		LastName   string  `json:"last_name"`
		Nickname   *string `json:"nickname,omitempty"`
		AvatarPath *string `json:"avatar_path,omitempty"`
	}

	contacts := make([]ContactInfo, 0, len(contactIDs))
	for _, id := range contactIDs {
		user, err := repositories.GetUserByID(id)
		if err != nil {
			continue
		}
		contacts = append(contacts, ContactInfo{
			ID:         user.ID,
			FirstName:  user.FirstName,
			LastName:   user.LastName,
			Nickname:   user.Nickname,
			AvatarPath: user.AvatarPath,
		})
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(contacts)
}
