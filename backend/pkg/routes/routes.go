package routes

import (
	"net/http"
	"social-network/pkg/handlers"
)

func Routes() {
	http.HandleFunc("/api/register", handlers.RegisterHandler)
	http.HandleFunc("/api/login", handlers.LoginHandler)
	http.HandleFunc("/api/session", handlers.SessionHandler)
	http.HandleFunc("/api/current", handlers.CurrentUserHandler)
	http.HandleFunc("/api/create", handlers.CreatePostHandler)
	http.HandleFunc("/api/posts", handlers.GetPostsHandler)
	http.HandleFunc("/api/logout", handlers.LogoutHandler)
}
