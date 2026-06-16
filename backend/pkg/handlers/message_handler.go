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

// ChatOverviewHandler returns, per contact, the last message time and unread
// count for the current user — used to order the contact list and badge unread.
func ChatOverviewHandler(w http.ResponseWriter, r *http.Request) {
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

	items, err := repositories.GetChatOverview(session.UserID)
	if err != nil {
		http.Error(w, "Failed to load chat overview", http.StatusInternalServerError)
		return
	}
	if items == nil {
		items = []repositories.ChatOverviewItem{}
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(items)
}

// UnreadMessagesCountHandler returns the total number of unread DMs for the
// current user — used for the red badge on the Chat nav tab.
func UnreadMessagesCountHandler(w http.ResponseWriter, r *http.Request) {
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

	count, err := repositories.GetUnreadDMCount(session.UserID)
	if err != nil {
		http.Error(w, "Failed to count unread messages", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]int{"count": count})
}

// MarkMessagesReadHandler marks every message from a given peer to the current
// user as read. Called when a conversation is opened or read live.
func MarkMessagesReadHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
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

	var req struct {
		With int64 `json:"with"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.With == 0 {
		http.Error(w, "Invalid request", http.StatusBadRequest)
		return
	}

	// Messages sent by `with` to the current user become read
	if err := repositories.MarkConversationRead(req.With, session.UserID); err != nil {
		http.Error(w, "Failed to mark read", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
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

	rawContacts, err := repositories.GetChatContactsWithInfo(session.UserID)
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

	contacts := make([]ContactInfo, 0, len(rawContacts))
	for _, c := range rawContacts {
		contacts = append(contacts, ContactInfo{
			ID:         c.ID,
			FirstName:  c.FirstName,
			LastName:   c.LastName,
			Nickname:   c.Nickname,
			AvatarPath: c.AvatarPath,
		})
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(contacts)
}
