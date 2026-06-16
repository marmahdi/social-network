package routes

import (
	"net/http"
	"social-network/pkg/handlers"
	"social-network/pkg/ws"
	"strings"
)

func Routes(hub *ws.Hub) {
	// Set the WebSocket hub in handlers package
	handlers.WSHub = hub

	// AUTH
	http.HandleFunc("/api/register", handlers.RegisterHandler)
	http.HandleFunc("/api/login", handlers.LoginHandler)
	http.HandleFunc("/api/session", handlers.SessionHandler)
	http.HandleFunc("/api/current", handlers.CurrentUserHandler)
	http.HandleFunc("/api/users", handlers.AllUsersHandler)
	http.HandleFunc("/api/profile", handlers.ProfileHandler)
	http.HandleFunc("/api/profile/privacy", handlers.UpdatePrivacyHandler)
	http.HandleFunc("/api/logout", handlers.LogoutHandler)

	// SOCIAL GRAPH
	http.HandleFunc("/api/follow/request", handlers.SendFollowRequestHandler)
	http.HandleFunc("/api/follow/unfollow", handlers.UnfollowHandler)
	http.HandleFunc("/api/follow/requests/inbox", handlers.FollowRequestsInboxHandler)
	http.HandleFunc("/api/follow/requests/accept", handlers.AcceptFollowRequestHandler)
	http.HandleFunc("/api/follow/requests/decline", handlers.DeclineFollowRequestHandler)
	http.HandleFunc("/api/follow/status", handlers.CheckFollowStatusHandler)
	http.HandleFunc("/api/followers", handlers.FollowersHandler)
	http.HandleFunc("/api/following", handlers.FollowingHandler)

	// NOTIFICATIONS
	http.HandleFunc("/api/notifications", handlers.NotificationsHandler)
	http.HandleFunc("/api/notifications/unread-count", handlers.UnreadNotificationsCountHandler)
	http.HandleFunc("/api/notifications/read", handlers.MarkNotificationReadHandler)
	http.HandleFunc("/api/notifications/read-all", handlers.MarkAllNotificationsReadHandler)

	// GROUPS
	http.HandleFunc("/api/groups", handlers.GroupsHandler)
	http.HandleFunc("/api/groups/", handlers.GroupRouteHandler)
	http.HandleFunc("/api/events/", handlers.EventRouteHandler)

	// POSTS (base)
	http.HandleFunc("/api/posts", handlers.GetPostsHandler)
	http.HandleFunc("/api/posts/user", handlers.GetUserPostsHandler)

	// POSTS (dynamic routes)
	http.HandleFunc("/api/posts/", func(w http.ResponseWriter, r *http.Request) {
		postPath := strings.TrimPrefix(r.URL.Path, "/api/posts/")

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

		if r.Method == http.MethodDelete && postPath != "" && !strings.Contains(postPath, "/") {
			handlers.DeletePostHandler(w, r, postPath)
			return
		}

		http.NotFound(w, r)
	})

	// CREATE POST
	http.HandleFunc("/api/create", handlers.CreatePostHandler)

	// CHAT
	http.HandleFunc("/api/messages", handlers.GetConversationHandler)
	http.HandleFunc("/api/messages/contact", handlers.GetChatContactsHandler)
	http.HandleFunc("/api/messages/overview", handlers.ChatOverviewHandler)
	http.HandleFunc("/api/messages/read", handlers.MarkMessagesReadHandler)
	http.HandleFunc("/api/messages/unread-count", handlers.UnreadMessagesCountHandler)

	// WEBSOCKET
	http.HandleFunc("/ws", handlers.WSHandler)
}
