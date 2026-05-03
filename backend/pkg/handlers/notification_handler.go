package handlers

import (
	"encoding/json"
	"net/http"

	"social-network/pkg/models"
	"social-network/pkg/repositories"
)

func NotificationsHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	viewer, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	notifications, err := repositories.ListNotifications(viewer.ID)
	if err != nil {
		http.Error(w, "Failed to load notifications", http.StatusInternalServerError)
		return
	}

	response := make([]models.NotificationItem, 0)
	for _, notification := range notifications {
		var actor *models.UserSummary
		if notification.ActorID != nil {
			actorID := *notification.ActorID
			if err == nil {
				if actorUser, err := repositories.GetUserByID(actorID); err == nil {
					summary := userToSummary(actorUser, false)
					actor = &summary
				}
			}
		}

		notificationType := ""
		if notification.Type != nil {
			notificationType = *notification.Type
		}

		response = append(response, models.NotificationItem{
			ID:            notification.ID,
			Type:          notificationType,
			Actor:         actor,
			ReferenceID:   notification.ReferenceID,
			ReferenceType: notification.ReferenceType,
			IsRead:        notification.IsRead,
			CreatedAt:     notification.CreatedAt,
		})
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

func UnreadNotificationsCountHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	viewer, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	count, err := repositories.CountUnreadNotifications(viewer.ID)
	if err != nil {
		http.Error(w, "Failed to count notifications", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]int{"count": count})
}

func MarkNotificationReadHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	viewer, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	var req struct {
		NotificationID string `json:"notification_id"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request", http.StatusBadRequest)
		return
	}

	notifications, err := repositories.ListNotifications(viewer.ID)
	if err != nil {
		http.Error(w, "Failed to load notifications", http.StatusInternalServerError)
		return
	}

	allowed := false
	for _, notification := range notifications {
		if notification.ID == req.NotificationID {
			allowed = true
			break
		}
	}
	if !allowed {
		http.Error(w, "Notification not found", http.StatusNotFound)
		return
	}

	if err := repositories.MarkNotificationRead(req.NotificationID); err != nil {
		http.Error(w, "Failed to update notification", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"message": "Notification marked read"})
}

func MarkAllNotificationsReadHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	viewer, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	if err := repositories.MarkAllNotificationsRead(viewer.ID); err != nil {
		http.Error(w, "Failed to update notifications", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"message": "All notifications marked read"})
}
