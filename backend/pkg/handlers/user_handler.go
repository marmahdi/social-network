package handlers

import (
	"encoding/json"
	"net/http"
	"social-network/pkg/models"
	"social-network/pkg/repositories"
)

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
