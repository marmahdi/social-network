package handlers

import (
	"encoding/json"
	"io"
	"net/http"
	"os"
	"social-network/pkg/models"
	"social-network/pkg/repositories"
	"strings"
	"time"

	"github.com/google/uuid"
)

func CreateCommentHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	pathParts := strings.Split(r.URL.Path, "/")
	postID := pathParts[3]

	post, err := repositories.GetPostByID(postID)
	if err != nil {
		http.Error(w, "Post not found", http.StatusNotFound)
		return
	}
	if !canViewPost(user.ID, post) {
		http.Error(w, "Forbidden", http.StatusForbidden)
		return
	}

	// ✅ IMPORTANT: multipart form
	err = r.ParseMultipartForm(10 << 20)
	if err != nil {
		http.Error(w, "Invalid form data", http.StatusBadRequest)
		return
	}

	content := strings.TrimSpace(r.FormValue("content"))

	// -----------------------------
	// 📸 HANDLE IMAGE / GIF
	// -----------------------------
	var mediaPath *string

	file, handler, err := r.FormFile("media")
	if err == nil {
		defer file.Close()

		os.MkdirAll("uploads/comments", os.ModePerm)

		filename := uuid.New().String() + "_" + handler.Filename
		path := "uploads/comments/" + filename

		dst, err := os.Create(path)
		if err == nil {
			defer dst.Close()
			io.Copy(dst, file)
			mediaPath = &path
		}
	}

	if content == "" && mediaPath == nil {
		http.Error(w, "Comment cannot be empty", http.StatusBadRequest)
		return
	}

	comment := models.Comment{
		ID:        uuid.New().String(),
		PostID:    postID,
		UserID:    user.ID,
		Content:   &content,
		ImagePath: mediaPath,
		CreatedAt: time.Now(),
	}

	err = repositories.CreateComment(comment)
	if err != nil {
		http.Error(w, "Failed to create comment", http.StatusInternalServerError)
		return
	}

	// return enriched response (same as posts style)
	json.NewEncoder(w).Encode(models.CommentWithUser{
		Comment:    comment,
		FirstName:  user.FirstName,
		LastName:   user.LastName,
		AvatarPath: user.AvatarPath,
	})
}

// GET /api/posts/{id}/comments
func GetCommentsByPost(w http.ResponseWriter, r *http.Request) {
	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	pathParts := strings.Split(r.URL.Path, "/")
	if len(pathParts) < 5 {
		http.Error(w, "Invalid URL", http.StatusBadRequest)
		return
	}

	postID := pathParts[3]
	post, err := repositories.GetPostByID(postID)
	if err != nil {
		http.Error(w, "Post not found", http.StatusNotFound)
		return
	}
	if !canViewPost(user.ID, post) {
		http.Error(w, "Forbidden", http.StatusForbidden)
		return
	}

	comments, err := repositories.GetCommentsByPostID(postID)
	if err != nil {
		http.Error(w, "Failed to fetch comments", http.StatusInternalServerError)
		return
	}

	// SAME PATTERN AS POSTS 👇
	userCache := map[int64]models.User{}
	var response []models.CommentWithUser

	for _, c := range comments {

		user, ok := userCache[c.UserID]
		if !ok {
			user, err = repositories.GetUserByID(c.UserID)
			if err != nil {
				continue
			}
			userCache[c.UserID] = user
		}

		response = append(response, models.CommentWithUser{
			Comment:    c,
			FirstName:  user.FirstName,
			LastName:   user.LastName,
			AvatarPath: user.AvatarPath,
		})
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}
