package handlers

import (
	"encoding/json"
	"net/http"
	"strings"

	"social-network/pkg/repositories"
)

// CheckFollowStatusHandler returns the follow status between two users
// Query params: identifier (of the target user to check relationship with)
// Response: { status: "following" | "pending" | "not_following", is_public: bool }
func CheckFollowStatusHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	viewer, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	identifier := strings.TrimSpace(r.URL.Query().Get("identifier"))
	if identifier == "" {
		http.Error(w, "Missing identifier parameter", http.StatusBadRequest)
		return
	}

	target, err := repositories.GetUserByIdentifier(identifier)
	if err != nil {
		http.Error(w, "User not found", http.StatusNotFound)
		return
	}

	if viewer.ID == target.ID {
		// User viewing their own profile
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]interface{}{
			"status":    "self",
			"is_public": target.IsPublic,
		})
		return
	}

	follow, err := repositories.GetFollowByPair(viewer.ID, target.ID)
	if err != nil {
		// No follow relationship exists
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]interface{}{
			"status":    "not_following",
			"is_public": target.IsPublic,
		})
		return
	}

	status := "not_following"
	if follow.Status != nil {
		status = *follow.Status
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"status":    status,
		"follow_id": follow.ID,
		"is_public": target.IsPublic,
	})
}
