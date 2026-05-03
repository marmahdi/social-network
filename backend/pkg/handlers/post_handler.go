package handlers

import (
	"encoding/json"
	"io"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/google/uuid"

	"social-network/pkg/models"
	"social-network/pkg/repositories"
)

func CreatePostHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	// ✅ get logged-in user
	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	// ✅ parse multipart (text + file)
	err = r.ParseMultipartForm(10 << 20) // 10MB
	if err != nil {
		http.Error(w, "Invalid form data", http.StatusBadRequest)
		return
	}

	title := strings.TrimSpace(r.FormValue("title"))
	body := strings.TrimSpace(r.FormValue("body"))

	if title == "" {
		http.Error(w, "Title required", http.StatusBadRequest)
		return
	}

	// -----------------------------
	// 📸 HANDLE MEDIA (optional)
	// -----------------------------
	var mediaPath *string

	file, handler, err := r.FormFile("media")
	if err == nil {
		defer file.Close()

		os.MkdirAll("uploads/posts", os.ModePerm)

		filename := uuid.New().String() + "_" + handler.Filename
		path := "uploads/posts/" + filename

		dst, err := os.Create(path)
		if err == nil {
			defer dst.Close()
			io.Copy(dst, file)
			mediaPath = &path
		}
	}

	// -----------------------------
	// 🧱 CREATE POST MODEL
	// -----------------------------
	post := models.Post{
		ID:        uuid.New().String(),
		UserID:    user.ID,
		Title:     title,
		Content:   body,
		ImagePath: mediaPath,
		Privacy:   "public",
		CreatedAt: time.Now(),
	}

	// -----------------------------
	// 💾 SAVE TO DB
	// -----------------------------
	err = repositories.CreatePost(post)
	if err != nil {
		http.Error(w, "Failed to create post", http.StatusInternalServerError)
		return
	}

	// -----------------------------
	// ✅ RESPONSE
	// -----------------------------
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "Post created",
	})
}

func GetPostsHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	posts, err := repositories.GetAllPosts()
	if err != nil {
		http.Error(w, "Failed to fetch posts", http.StatusInternalServerError)
		return
	}

	var response []models.FeedItem

	// simple in-memory cache to avoid duplicate DB calls
	userCache := map[int64]models.User{}

	for _, post := range posts {

		// 🔥 reuse GetUserByID safely
		user, ok := userCache[post.UserID]
		if !ok {
			user, err = repositories.GetUserByID(post.UserID)
			if err != nil {
				continue // skip broken user
			}
			userCache[post.UserID] = user
		}

		response = append(response, models.FeedItem{
			ID:        post.ID,
			Title:     post.Title,
			Content:   post.Content,
			ImagePath: post.ImagePath,
			CreatedAt: post.CreatedAt.Format("2006-01-02 15:04:05"),

			UserID:     user.ID,
			FirstName:  user.FirstName,
			LastName:   user.LastName,
			AvatarPath: user.AvatarPath,
		})
	}

	json.NewEncoder(w).Encode(response)
}

func GetUserPostsHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	// optional identifier (?identifier=username or id)
	identifier := r.URL.Query().Get("identifier")

	var user models.User
	var err error

	if identifier == "" {
		// fallback: current user
		user, err = GetUserFromRequest(r)
	} else {
		// resolve user by identifier (reuse your existing logic)
		user, err = repositories.GetUserByIdentifier(identifier)
	}

	if err != nil {
		http.Error(w, "User not found", http.StatusNotFound)
		return
	}

	posts, err := repositories.GetPostsByUserID(user.ID)
	if err != nil {
		http.Error(w, "Failed to fetch posts", http.StatusInternalServerError)
		return
	}

	json.NewEncoder(w).Encode(posts)
}