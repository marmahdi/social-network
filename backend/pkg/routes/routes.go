package routes

import (
	"net/http"
	"social-network/pkg/handlers"
	"strings"
)

func Routes() {

	// AUTH
	http.HandleFunc("/api/register", handlers.RegisterHandler)
	http.HandleFunc("/api/login", handlers.LoginHandler)
	http.HandleFunc("/api/session", handlers.SessionHandler)
	http.HandleFunc("/api/current", handlers.CurrentUserHandler)
	http.HandleFunc("/api/logout", handlers.LogoutHandler)

	// POSTS (base)
	http.HandleFunc("/api/posts", handlers.GetPostsHandler)

	// POSTS (dynamic routes)
	http.HandleFunc("/api/posts/", func(w http.ResponseWriter, r *http.Request) {

		if strings.HasSuffix(r.URL.Path, "/comments") {

			switch r.Method {

			case http.MethodGet:
				handlers.GetCommentsByPost(w, r)
				return

			case http.MethodPost:
				handlers.CreateCommentHandler(w, r)
				return
			}
		}

		http.NotFound(w, r)
	})

	// CREATE POST
	http.HandleFunc("/api/create", handlers.CreatePostHandler)
}
