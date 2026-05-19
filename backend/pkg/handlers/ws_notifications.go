package handlers

import (
	"log"
	"social-network/pkg/repositories"
	"social-network/pkg/ws"
	"strconv"
)

// Global WebSocket hub reference (set by routes package)
var WSHub *ws.Hub

// BroadcastNotification sends a notification to a user via WebSocket
func BroadcastNotification(userID string, notification ws.NotificationMessage) {
	if WSHub == nil {
		log.Printf("WebSocket hub not initialized, skipping notification broadcast\n")
		return
	}

	err := WSHub.SendNotificationToUser(userID, notification)
	if err != nil {
		log.Printf("Error broadcasting notification to user %s: %v\n", userID, err)
	} else {
		log.Printf("Notification broadcast to user %s: type=%s\n", userID, notification.Type)
	}
}

// GetActorName fetches the actor's name for a notification
func GetActorName(actorID string) string {
	if actorID == "" {
		return ""
	}
	// Convert string ID to int64
	id, err := strconv.ParseInt(actorID, 10, 64)
	if err != nil {
		log.Printf("Error parsing actor ID: %v\n", err)
		return actorID
	}
	user, err := repositories.GetUserByID(id)
	if err != nil {
		return actorID
	}
	if user.FirstName != "" && user.LastName != "" {
		return user.FirstName + " " + user.LastName
	}
	return user.FirstName
}
