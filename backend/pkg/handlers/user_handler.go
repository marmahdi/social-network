package handlers

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"social-network/pkg/models"
	"social-network/pkg/repositories"
	"strconv"
	"strings"
)

func userToSummary(user models.User, includeAbout bool) models.UserSummary {
	summary := models.UserSummary{
		ID:         user.ID,
		FirstName:  user.FirstName,
		LastName:   user.LastName,
		AvatarPath: user.AvatarPath,
		Nickname:   user.Nickname,
		IsPublic:   user.IsPublic,
		CreatedAt:  user.CreatedAt,
	}

	if includeAbout {
		summary.AboutMe = user.AboutMe
	}

	return summary
}

func relationshipState(viewerID, targetID int64) (string, error) {
	if viewerID == targetID {
		return "self", nil
	}

	relationship, err := repositories.GetFollowByPair(viewerID, targetID)
	if err != nil {
		if err == sql.ErrNoRows {
			return "none", nil
		}
		return "none", err
	}

	if relationship.Status == nil {
		return "none", nil
	}

	return *relationship.Status, nil
}

func canViewProfile(viewer *models.User, target models.User, relation string) bool {
	if viewer != nil && viewer.ID == target.ID {
		return true
	}

	if target.IsPublic {
		return true
	}

	return relation == "accepted"
}

func GetUserFromRequest(r *http.Request) (models.User, error) {
	cookie, err := r.Cookie("session_token")
	if err != nil {
		return models.User{}, err
	}

	session, err := repositories.GetSessionByToken(cookie.Value)
	if err != nil {
		return models.User{}, err
	}

	user, err := repositories.GetUserByID(session.UserID)
	if err != nil {
		return models.User{}, err
	}

	return user, nil
}

func CurrentUserHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	json.NewEncoder(w).Encode(map[string]interface{}{
		"id":            user.ID,
		"email":         user.Email,
		"first_name":    user.FirstName,
		"last_name":     user.LastName,
		"date_of_birth": user.DateOfBirth,
		"avatar_path":   user.AvatarPath,
		"nickname":      user.Nickname,
		"about_me":      user.AboutMe,
		"is_public":     user.IsPublic,
		"created_at":    user.CreatedAt,
	})
}

func AllUsersHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	me, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	users, err := repositories.GetAllUsersBasic(me.ID)
	if err != nil {
		http.Error(w, "Failed to load users", http.StatusInternalServerError)
		return
	}

	online := map[int64]bool{}
	if GlobalHub != nil {
		online = GlobalHub.OnlineUserIDs()
	}

	type UserInfo struct {
		ID         int64   `json:"id"`
		FirstName  string  `json:"first_name"`
		LastName   string  `json:"last_name"`
		Nickname   *string `json:"nickname,omitempty"`
		AvatarPath *string `json:"avatar_path,omitempty"`
		IsOnline   bool    `json:"is_online"`
	}

	result := make([]UserInfo, 0, len(users))
	for _, u := range users {
		result = append(result, UserInfo{
			ID:         u.ID,
			FirstName:  u.FirstName,
			LastName:   u.LastName,
			Nickname:   u.Nickname,
			AvatarPath: u.AvatarPath,
			IsOnline:   online[u.ID],
		})
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(result)
}

func ProfileHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	identifier := strings.TrimSpace(r.URL.Query().Get("identifier"))

	var viewer *models.User
	if currentViewer, err := GetUserFromRequest(r); err == nil {
		viewer = &currentViewer
	}

	if identifier == "" {
		if viewer == nil {
			http.Error(w, "Unauthorized", http.StatusUnauthorized)
			return
		}
		identifier = strconv.FormatInt(viewer.ID, 10)
	}

	target, err := repositories.GetUserByIdentifier(identifier)
	if err != nil {
		http.Error(w, "Profile not found", http.StatusNotFound)
		return
	}

	relation := "none"
	if viewer != nil {
		relation, err = relationshipState(viewer.ID, target.ID)
		if err != nil {
			http.Error(w, "Failed to resolve relationship", http.StatusInternalServerError)
			return
		}
	}

	canViewFull := canViewProfile(viewer, target, relation)

	// Always compute counts safely
	followers, err := repositories.ListFollowers(target.ID)
	if err != nil {
		http.Error(w, "Failed to load followers", http.StatusInternalServerError)
		return
	}

	following, err := repositories.ListFollowing(target.ID)
	if err != nil {
		http.Error(w, "Failed to load following", http.StatusInternalServerError)
		return
	}

	// was: repositories.CountPostsByUser(target.ID)
	var viewerID int64
	if viewer != nil {
		viewerID = viewer.ID
	}
	postsCount, _ := repositories.CountPostsByUser(target.ID, viewerID)

	// base response ALWAYS safe
	response := models.ProfileResponse{
		User:           userToSummary(target, canViewFull),
		Relationship:   relation,
		CanView:        canViewFull,
		CanFollow:      viewer != nil && viewer.ID != target.ID && relation != "accepted" && relation != "pending",
		IsSelf:         viewer != nil && viewer.ID == target.ID,
		FollowerCount:  len(followers),
		FollowingCount: len(following),
		PostsCount:     postsCount,
	}

	safeUser := target

	if canViewFull {
		for _, f := range followers {
			response.Followers = append(response.Followers, userToSummary(f, false))
		}
		for _, f := range following {
			response.Following = append(response.Following, userToSummary(f, false))
		}

		response.ProfileInfo = &safeUser

	} else {
		// restricted view: DO NOT expose users list
		response.Followers = []models.UserSummary{}
		response.Following = []models.UserSummary{}
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

func UpdatePrivacyHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	var req struct {
		IsPublic bool `json:"is_public"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request", http.StatusBadRequest)
		return
	}

	err = repositories.UpdateUserPrivacy(user.ID, req.IsPublic)
	if err != nil {
		http.Error(w, "Failed to update privacy", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
}
