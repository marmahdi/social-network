package handlers

import (
	"database/sql"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"

	"social-network/pkg/models"
	"social-network/pkg/repositories"
)

const maxPostTitleLength = 50
const maxPostBodyLength = 500

func CreatePostHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	if err := r.ParseMultipartForm(10 << 20); err != nil {
		http.Error(w, "Invalid form data", http.StatusBadRequest)
		return
	}

	title := strings.TrimSpace(r.FormValue("title"))
	body := strings.TrimSpace(r.FormValue("body"))
	privacy := strings.TrimSpace(r.FormValue("privacy"))
	groupID := strings.TrimSpace(r.FormValue("group_id"))

	if title == "" {
		http.Error(w, "Title required", http.StatusBadRequest)
		return
	}
	if utf8.RuneCountInString(title) > maxPostTitleLength {
		http.Error(w, "Title must be 50 characters or fewer", http.StatusBadRequest)
		return
	}
	if utf8.RuneCountInString(body) > maxPostBodyLength {
		http.Error(w, "Post must be 500 characters or fewer", http.StatusBadRequest)
		return
	}

	// Validate & normalise privacy value
	switch privacy {
	case "public", "followers", "private":
		// valid
	default:
		privacy = "public"
	}

	var groupIDPtr *string
	if groupID != "" {
		isMember, err := repositories.IsAcceptedGroupMember(groupID, user.ID)
		if err != nil || !isMember {
			http.Error(w, "Forbidden", http.StatusForbidden)
			return
		}
		groupIDPtr = &groupID
		privacy = "group"
	}

	// -------------------------------------------------------
	// Parse allowed_users (only meaningful when privacy=private)
	// -------------------------------------------------------
	var allowedUserIDs []int64
	if privacy == "private" {
		for _, raw := range r.Form["allowed_users"] {
			id, err := strconv.ParseInt(strings.TrimSpace(raw), 10, 64)
			if err != nil {
				continue
			}
			allowedUserIDs = append(allowedUserIDs, id)
		}
	}

	// -------------------------------------------------------
	// Optional media upload
	// -------------------------------------------------------
	var mediaPath *string

	if file, handler, err := r.FormFile("media"); err == nil {
		defer file.Close()

		os.MkdirAll("uploads/posts", os.ModePerm)
		filename := uuid.New().String() + "_" + handler.Filename
		path := "uploads/posts/" + filename

		if dst, err := os.Create(path); err == nil {
			defer dst.Close()
			io.Copy(dst, file)
			mediaPath = &path
		}
	}

	// -------------------------------------------------------
	// Persist post
	// -------------------------------------------------------
	post := models.Post{
		ID:        uuid.New().String(),
		UserID:    user.ID,
		GroupID:   groupIDPtr,
		Title:     title,
		Content:   body,
		ImagePath: mediaPath,
		Privacy:   privacy,
		CreatedAt: time.Now(),
	}

	if err := repositories.CreatePost(post); err != nil {
		http.Error(w, "Failed to create post", http.StatusInternalServerError)
		return
	}

	// -------------------------------------------------------
	// Persist privacy targets (private posts only)
	// -------------------------------------------------------
	if privacy == "private" && len(allowedUserIDs) > 0 {
		var targets []models.PostPrivacyTarget
		for _, uid := range allowedUserIDs {
			targets = append(targets, models.PostPrivacyTarget{
				ID:     uuid.New().String(),
				PostID: post.ID,
				UserID: uid,
			})
		}

		if err := repositories.SavePostPrivacyTargets(targets); err != nil {
			// Non-fatal: post was created; log and continue
			// (you could also choose to rollback / delete the post here)
			http.Error(w, "Post created but failed to save privacy targets", http.StatusInternalServerError)
			return
		}
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "Post created",
		"post_id": post.ID,
	})
}

func GetPostsHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	// Identify the viewer (unauthenticated users only see public posts via SQL filter)
	viewer, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	posts, err := repositories.GetFeedForUser(viewer.ID)
	if err != nil {
		http.Error(w, "Failed to fetch posts", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(buildFeedItems(posts))
}

func GetUserPostsHandler(w http.ResponseWriter, r *http.Request) {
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

	var targetUser models.User
	if identifier == "" {
		targetUser = viewer
	} else {
		targetUser, err = repositories.GetUserByIdentifier(identifier)
		if err != nil {
			http.Error(w, "User not found", http.StatusNotFound)
			return
		}
	}

	// Privacy gate: only allowed if viewer can see this profile
	// (self, public profile, or accepted follower)
	if targetUser.ID != viewer.ID && !targetUser.IsPublic {
		follow, err := repositories.GetFollowByPair(viewer.ID, targetUser.ID)
		if err != nil || follow.Status == nil || *follow.Status != "accepted" {
			http.Error(w, "Forbidden", http.StatusForbidden)
			return
		}
	}

	posts, err := repositories.GetPostsByUser(targetUser.ID, viewer.ID)
	if err != nil {
		http.Error(w, "Failed to fetch posts", http.StatusInternalServerError)
		return
	}

	var response []models.FeedItem
	for _, post := range posts {
		response = append(response, models.FeedItem{
			ID:        post.ID,
			Title:     post.Title,
			Content:   post.Content,
			ImagePath: post.ImagePath,
			Privacy:   post.Privacy,
			CreatedAt: post.CreatedAt.Format("2006-01-02 15:04:05"),

			UserID:     targetUser.ID,
			FirstName:  targetUser.FirstName,
			LastName:   targetUser.LastName,
			AvatarPath: targetUser.AvatarPath,
		})
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

func DeletePostHandler(w http.ResponseWriter, r *http.Request, postID string) {
	if r.Method != http.MethodDelete {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	postID = strings.TrimSpace(postID)
	if postID == "" {
		http.Error(w, "Post ID required", http.StatusBadRequest)
		return
	}

	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	post, err := repositories.GetPostByID(postID)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			http.Error(w, "Post not found", http.StatusNotFound)
			return
		}
		http.Error(w, "Failed to load post", http.StatusInternalServerError)
		return
	}

	canDelete := post.UserID == user.ID
	if !canDelete && post.GroupID != nil && *post.GroupID != "" {
		group, err := repositories.GetGroupByID(*post.GroupID)
		canDelete = err == nil && group.CreatorID == user.ID
	}

	if !canDelete {
		http.Error(w, "Forbidden", http.StatusForbidden)
		return
	}

	if err := repositories.DeletePostByID(post.ID); err != nil {
		http.Error(w, "Failed to delete post", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"message": "Post deleted"})
}

func buildFeedItems(posts []models.Post) []models.FeedItem {
	userCache := map[int64]models.User{}
	var response []models.FeedItem

	for _, post := range posts {
		author, ok := userCache[post.UserID]
		if !ok {
			var err error
			author, err = repositories.GetUserByID(post.UserID)
			if err != nil {
				continue
			}
			userCache[post.UserID] = author
		}

		var groupTitle *string
		var groupCreatorID *int64
		if post.GroupID != nil && *post.GroupID != "" {
			group, err := repositories.GetGroupByID(*post.GroupID)
			if err == nil {
				groupTitle = group.Title
				groupCreatorID = &group.CreatorID
			}
		}

		response = append(response, models.FeedItem{
			ID:             post.ID,
			GroupID:        post.GroupID,
			GroupTitle:     groupTitle,
			GroupCreatorID: groupCreatorID,
			Title:          post.Title,
			Content:        post.Content,
			ImagePath:      post.ImagePath,
			Privacy:        post.Privacy,
			CreatedAt:      post.CreatedAt.Format("2006-01-02 15:04:05"),

			UserID:     author.ID,
			FirstName:  author.FirstName,
			LastName:   author.LastName,
			AvatarPath: author.AvatarPath,
		})
	}

	return response
}

func canViewPost(userID int64, post models.Post) bool {
	if post.GroupID != nil && *post.GroupID != "" {
		ok, err := repositories.IsAcceptedGroupMember(*post.GroupID, userID)
		return err == nil && ok
	}
	if post.UserID == userID || post.Privacy == "public" {
		return true
	}
	if post.Privacy == "followers" {
		follow, err := repositories.GetFollowByPair(userID, post.UserID)
		return err == nil && follow.Status != nil && *follow.Status == "accepted"
	}
	if post.Privacy == "private" {
		posts, err := repositories.GetFeedForUser(userID)
		if err != nil {
			return false
		}
		for _, visible := range posts {
			if visible.ID == post.ID {
				return true
			}
		}
	}
	return false
}
