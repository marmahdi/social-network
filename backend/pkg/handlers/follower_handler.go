package handlers

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"

	"social-network/pkg/models"
	"social-network/pkg/repositories"
	"social-network/pkg/ws"
)

type followActionRequest struct {
	Identifier string `json:"identifier"`
	FollowID   string `json:"follow_id"`
}

func SendFollowRequestHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	viewer, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	var req followActionRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request", http.StatusBadRequest)
		return
	}

	target, err := repositories.GetUserByIdentifier(strings.TrimSpace(req.Identifier))
	if err != nil {
		http.Error(w, "User not found", http.StatusNotFound)
		return
	}

	if viewer.ID == target.ID {
		http.Error(w, "You cannot follow yourself", http.StatusBadRequest)
		return
	}

	status := "pending"
	if target.IsPublic {
		status = "accepted"
	}

	follow, err := repositories.CreateOrUpdateFollow(viewer.ID, target.ID, status)
	if err != nil {
		http.Error(w, "Failed to create follow request", http.StatusInternalServerError)
		return
	}

	actorID := viewer.ID
	referenceID := follow.ID
	referenceType := "follow"
	notificationType := "follow_request"
	if status == "accepted" {
		notificationType = "new_follower"
	}

	_ = repositories.CreateNotification(models.Notification{
		ID:            uuid.New().String(),
		UserID:        target.ID,
		ActorID:       &actorID,
		Type:          &notificationType,
		ReferenceID:   &referenceID,
		ReferenceType: &referenceType,
		IsRead:        false,
		CreatedAt:     follow.CreatedAt,
	})

	// Broadcast notification via WebSocket
	BroadcastNotification(strconv.FormatInt(target.ID, 10), ws.NotificationMessage{
		ID:            uuid.New().String(),
		Type:          notificationType,
		ActorID:       strconv.FormatInt(viewer.ID, 10),
		ActorName:     GetActorName(strconv.FormatInt(viewer.ID, 10)),
		ReferenceID:   follow.ID,
		ReferenceType: "follow",
		IsRead:        false,
		CreatedAt:     follow.CreatedAt.Format(time.RFC3339),
	})

	response := map[string]interface{}{
		"message": "Follow request sent",
		"status":  status,
		"follow":  follow,
	}
	if status == "accepted" {
		response["message"] = "Following public profile"
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

func UnfollowHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	viewer, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	var req followActionRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request", http.StatusBadRequest)
		return
	}

	target, err := repositories.GetUserByIdentifier(strings.TrimSpace(req.Identifier))
	if err != nil {
		http.Error(w, "User not found", http.StatusNotFound)
		return
	}

	relation, err := repositories.GetFollowByPair(viewer.ID, target.ID)
	if err != nil || relation.Status == nil || *relation.Status != "accepted" {
		http.Error(w, "You are not following this user", http.StatusBadRequest)
		return
	}

	if err := repositories.DeleteFollowByPair(viewer.ID, target.ID); err != nil {
		http.Error(w, "Failed to unfollow", http.StatusInternalServerError)
		return
	}

	// Broadcast unfollow notification via WebSocket
	BroadcastNotification(strconv.FormatInt(target.ID, 10), ws.NotificationMessage{
		ID:            uuid.New().String(),
		Type:          "unfollow",
		ActorID:       strconv.FormatInt(viewer.ID, 10),
		ActorName:     GetActorName(strconv.FormatInt(viewer.ID, 10)),
		ReferenceID:   strconv.FormatInt(viewer.ID, 10),
		ReferenceType: "user",
		IsRead:        false,
		CreatedAt:     viewer.CreatedAt.Format(time.RFC3339),
	})

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"message": "Unfollowed"})
}

func AcceptFollowRequestHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	viewer, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	var req followActionRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request", http.StatusBadRequest)
		return
	}

	follow, err := repositories.GetFollowByID(strings.TrimSpace(req.FollowID))
	if err != nil {
		http.Error(w, "Follow request not found", http.StatusNotFound)
		return
	}

	if viewer.ID != follow.FolloweeID || follow.Status == nil || *follow.Status != "pending" {
		http.Error(w, "You cannot accept this request", http.StatusForbidden)
		return
	}

	if err := repositories.UpdateFollowStatus(follow.ID, "accepted"); err != nil {
		http.Error(w, "Failed to accept request", http.StatusInternalServerError)
		return
	}

	actorID := viewer.ID
	referenceID := follow.ID
	referenceType := "follow"
	notificationType := "follow_accepted"
	followerID := follow.FollowerID
	_ = repositories.CreateNotification(models.Notification{
		ID:            uuid.New().String(),
		UserID:        followerID,
		ActorID:       &actorID,
		Type:          &notificationType,
		ReferenceID:   &referenceID,
		ReferenceType: &referenceType,
		IsRead:        false,
		CreatedAt:     follow.CreatedAt,
	})

	// Broadcast notification via WebSocket
	BroadcastNotification(strconv.FormatInt(followerID, 10), ws.NotificationMessage{
		ID:            uuid.New().String(),
		Type:          notificationType,
		ActorID:       strconv.FormatInt(viewer.ID, 10),
		ActorName:     GetActorName(strconv.FormatInt(viewer.ID, 10)),
		ReferenceID:   follow.ID,
		ReferenceType: "follow",
		IsRead:        false,
		CreatedAt:     follow.CreatedAt.Format(time.RFC3339),
	})

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"message": "Follow request accepted"})
}

func DeclineFollowRequestHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	viewer, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	var req followActionRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request", http.StatusBadRequest)
		return
	}

	follow, err := repositories.GetFollowByID(strings.TrimSpace(req.FollowID))
	if err != nil {
		http.Error(w, "Follow request not found", http.StatusNotFound)
		return
	}

	if viewer.ID != follow.FolloweeID || follow.Status == nil || *follow.Status != "pending" {
		http.Error(w, "You cannot decline this request", http.StatusForbidden)
		return
	}

	if err := repositories.UpdateFollowStatus(follow.ID, "declined"); err != nil {
		http.Error(w, "Failed to decline request", http.StatusInternalServerError)
		return
	}

	actorID := viewer.ID
	referenceID := follow.ID
	referenceType := "follow"
	notificationType := "follow_declined"
	followerID := follow.FollowerID
	_ = repositories.CreateNotification(models.Notification{
		ID:            uuid.New().String(),
		UserID:        followerID,
		ActorID:       &actorID,
		Type:          &notificationType,
		ReferenceID:   &referenceID,
		ReferenceType: &referenceType,
		IsRead:        false,
		CreatedAt:     follow.CreatedAt,
	})

	// Broadcast notification via WebSocket
	BroadcastNotification(strconv.FormatInt(followerID, 10), ws.NotificationMessage{
		ID:            uuid.New().String(),
		Type:          notificationType,
		ActorID:       strconv.FormatInt(viewer.ID, 10),
		ActorName:     GetActorName(strconv.FormatInt(viewer.ID, 10)),
		ReferenceID:   follow.ID,
		ReferenceType: "follow",
		IsRead:        false,
		CreatedAt:     follow.CreatedAt.Format(time.RFC3339),
	})

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"message": "Follow request declined"})
}

func FollowersHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	identifier := strings.TrimSpace(r.URL.Query().Get("identifier"))
	if identifier == "" {
		user, err := GetUserFromRequest(r)
		if err != nil {
			http.Error(w, "Unauthorized", http.StatusUnauthorized)
			return
		}
		identifier = strconv.FormatInt(user.ID, 10)
	}

	target, err := repositories.GetUserByIdentifier(identifier)
	if err != nil {
		http.Error(w, "User not found", http.StatusNotFound)
		return
	}

	followers, err := repositories.ListFollowers(target.ID)
	if err != nil {
		http.Error(w, "Failed to load followers", http.StatusInternalServerError)
		return
	}

	var response []models.UserSummary
	for _, follower := range followers {
		response = append(response, userToSummary(follower, false))
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

func FollowingHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	identifier := strings.TrimSpace(r.URL.Query().Get("identifier"))
	if identifier == "" {
		user, err := GetUserFromRequest(r)
		if err != nil {
			http.Error(w, "Unauthorized", http.StatusUnauthorized)
			return
		}
		identifier = strconv.FormatInt(user.ID, 10)
	}

	target, err := repositories.GetUserByIdentifier(identifier)
	if err != nil {
		http.Error(w, "User not found", http.StatusNotFound)
		return
	}

	following, err := repositories.ListFollowing(target.ID)
	if err != nil {
		http.Error(w, "Failed to load following", http.StatusInternalServerError)
		return
	}

	var response []models.UserSummary
	for _, followed := range following {
		response = append(response, userToSummary(followed, false))
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

func FollowRequestsInboxHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	viewer, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	requests, err := repositories.ListPendingFollowRequests(viewer.ID)
	if err != nil {
		http.Error(w, "Failed to load follow requests", http.StatusInternalServerError)
		return
	}

	response := make([]models.FollowRequestItem, 0)
	for _, request := range requests {
		followerID := request.FollowerID
		follower, err := repositories.GetUserByID(followerID)
		if err != nil {
			continue
		}

		status := "pending"
		if request.Status != nil {
			status = *request.Status
		}

		response = append(response, models.FollowRequestItem{
			FollowID:  request.ID,
			Follower:  userToSummary(follower, false),
			CreatedAt: request.CreatedAt,
			Status:    status,
		})
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}
