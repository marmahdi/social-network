package handlers

import (
	"database/sql"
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

func GroupsHandler(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodGet:
		ListGroupsHandler(w, r)
	case http.MethodPost:
		CreateGroupHandler(w, r)
	default:
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
	}
}

func GroupRouteHandler(w http.ResponseWriter, r *http.Request) {
	parts := strings.Split(strings.TrimPrefix(r.URL.Path, "/api/groups/"), "/")
	if len(parts) == 0 || strings.TrimSpace(parts[0]) == "" {
		http.NotFound(w, r)
		return
	}

	groupID := parts[0]
	if len(parts) == 1 {
		if r.Method == http.MethodGet {
			GetGroupHandler(w, r, groupID)
			return
		}
		if r.Method == http.MethodPut {
			UpdateGroupHandler(w, r, groupID)
			return
		}
		if r.Method == http.MethodDelete {
			DeleteGroupHandler(w, r, groupID)
			return
		}
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	switch parts[1] {
	case "members":
		if r.Method == http.MethodGet {
			ListGroupMembersHandler(w, r, groupID)
			return
		}
		if r.Method == http.MethodDelete && len(parts) == 3 {
			RemoveGroupMemberHandler(w, r, groupID, parts[2])
			return
		}
	case "membership":
		if r.Method == http.MethodDelete {
			LeaveGroupHandler(w, r, groupID)
			return
		}
	case "posts":
		if r.Method == http.MethodGet {
			GetGroupPostsHandler(w, r, groupID)
			return
		}
	case "join":
		if r.Method == http.MethodPost {
			RequestJoinGroupHandler(w, r, groupID)
			return
		}
		if r.Method == http.MethodDelete {
			CancelJoinRequestHandler(w, r, groupID)
			return
		}
	case "join-requests":
		if r.Method == http.MethodGet {
			ListGroupJoinRequestsHandler(w, r, groupID)
			return
		}
	case "join-requests-response":
		if r.Method == http.MethodPost {
			RespondGroupJoinRequestHandler(w, r, groupID)
			return
		}
	case "invite":
		if r.Method == http.MethodPost {
			InviteGroupMemberHandler(w, r, groupID)
			return
		}
	case "invite-response":
		if r.Method == http.MethodPost {
			RespondGroupInviteHandler(w, r, groupID)
			return
		}
	case "events":
		if r.Method == http.MethodGet {
			ListGroupEventsHandler(w, r, groupID)
			return
		}
		if r.Method == http.MethodPost {
			CreateGroupEventHandler(w, r, groupID)
			return
		}
	case "chat":
		if r.Method == http.MethodGet {
			GroupChatHistoryHandler(w, r, groupID)
			return
		}
	}

	http.NotFound(w, r)
}

func EventRouteHandler(w http.ResponseWriter, r *http.Request) {
	parts := strings.Split(strings.TrimPrefix(r.URL.Path, "/api/events/"), "/")
	if len(parts) == 1 && parts[0] != "" {
		if r.Method == http.MethodDelete {
			DeleteGroupEventHandler(w, r, parts[0])
			return
		}
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}
	if len(parts) != 2 || parts[0] == "" || parts[1] != "rsvp" {
		http.NotFound(w, r)
		return
	}
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}
	RespondGroupEventHandler(w, r, parts[0])
}

func ListGroupsHandler(w http.ResponseWriter, r *http.Request) {
	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	groups, err := repositories.ListGroupsForUser(user.ID)
	if err != nil {
		http.Error(w, "Failed to load groups", http.StatusInternalServerError)
		return
	}

	writeJSON(w, groups, http.StatusOK)
}

func CreateGroupHandler(w http.ResponseWriter, r *http.Request) {
	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	var req struct {
		Title       string `json:"title"`
		Description string `json:"description"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request", http.StatusBadRequest)
		return
	}

	title := strings.TrimSpace(req.Title)
	description := strings.TrimSpace(req.Description)
	if title == "" {
		http.Error(w, "Title required", http.StatusBadRequest)
		return
	}

	group := models.Group{
		ID:        uuid.New().String(),
		CreatorID: user.ID,
		Title:     &title,
		CreatedAt: time.Now(),
	}
	if description != "" {
		group.Description = &description
	}

	if err := repositories.CreateGroup(group); err != nil {
		http.Error(w, "Failed to create group", http.StatusInternalServerError)
		return
	}

	if _, err := repositories.CreateOrUpdateGroupMember(group.ID, user.ID, "accepted"); err != nil {
		http.Error(w, "Failed to add creator to group", http.StatusInternalServerError)
		return
	}

	writeJSON(w, map[string]interface{}{"message": "Group created", "group": group}, http.StatusCreated)
}

func GetGroupHandler(w http.ResponseWriter, r *http.Request, groupID string) {
	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	group, err := repositories.GetGroupWithMeta(groupID, user.ID)
	if err != nil {
		if err == sql.ErrNoRows {
			http.Error(w, "Group not found", http.StatusNotFound)
			return
		}
		http.Error(w, "Failed to load group", http.StatusInternalServerError)
		return
	}

	writeJSON(w, group, http.StatusOK)
}

func UpdateGroupHandler(w http.ResponseWriter, r *http.Request, groupID string) {
	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}
	if !isGroupCreator(groupID, user.ID) {
		http.Error(w, "Forbidden", http.StatusForbidden)
		return
	}

	var req struct {
		Title       string `json:"title"`
		Description string `json:"description"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request", http.StatusBadRequest)
		return
	}

	title := strings.TrimSpace(req.Title)
	description := strings.TrimSpace(req.Description)
	if title == "" {
		http.Error(w, "Title required", http.StatusBadRequest)
		return
	}

	if err := repositories.UpdateGroup(groupID, title, description); err != nil {
		http.Error(w, "Failed to update group", http.StatusInternalServerError)
		return
	}

	writeJSON(w, map[string]string{"message": "Group updated"}, http.StatusOK)
}

func DeleteGroupHandler(w http.ResponseWriter, r *http.Request, groupID string) {
	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	group, err := repositories.GetGroupByID(groupID)
	if err != nil {
		if err == sql.ErrNoRows {
			http.Error(w, "Group not found", http.StatusNotFound)
			return
		}
		http.Error(w, "Failed to load group", http.StatusInternalServerError)
		return
	}

	if group.CreatorID != user.ID {
		http.Error(w, "Forbidden", http.StatusForbidden)
		return
	}

	if err := repositories.DeleteGroup(groupID); err != nil {
		http.Error(w, "Failed to delete group", http.StatusInternalServerError)
		return
	}

	writeJSON(w, map[string]string{"message": "Group deleted"}, http.StatusOK)
}

func RequestJoinGroupHandler(w http.ResponseWriter, r *http.Request, groupID string) {
	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	group, err := repositories.GetGroupByID(groupID)
	if err != nil {
		http.Error(w, "Group not found", http.StatusNotFound)
		return
	}

	if group.CreatorID == user.ID {
		_, err = repositories.CreateOrUpdateGroupMember(groupID, user.ID, "accepted")
		if err != nil {
			http.Error(w, "Failed to join group", http.StatusInternalServerError)
			return
		}
		writeJSON(w, map[string]string{"message": "Already a group creator"}, http.StatusOK)
		return
	}

	member, err := repositories.CreateOrUpdateGroupMember(groupID, user.ID, "pending")
	if err != nil {
		http.Error(w, "Failed to request group access", http.StatusInternalServerError)
		return
	}

	notifyUser(group.CreatorID, user.ID, "group_join_request", member.ID, "group_member")
	writeJSON(w, map[string]string{"message": "Join request sent"}, http.StatusOK)
}

func CancelJoinRequestHandler(w http.ResponseWriter, r *http.Request, groupID string) {
	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	member, err := repositories.GetGroupMember(groupID, user.ID)
	if err != nil || member.Status == nil || *member.Status != "pending" {
		http.Error(w, "Pending request not found", http.StatusNotFound)
		return
	}

	if err := repositories.DeleteGroupMemberByID(member.ID); err != nil {
		http.Error(w, "Failed to cancel join request", http.StatusInternalServerError)
		return
	}

	writeJSON(w, map[string]string{"message": "Join request cancelled"}, http.StatusOK)
}

func ListGroupJoinRequestsHandler(w http.ResponseWriter, r *http.Request, groupID string) {
	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}
	if !isGroupCreator(groupID, user.ID) {
		http.Error(w, "Forbidden", http.StatusForbidden)
		return
	}

	requests, err := repositories.ListPendingGroupJoinRequests(groupID)
	if err != nil {
		http.Error(w, "Failed to load join requests", http.StatusInternalServerError)
		return
	}
	writeJSON(w, requests, http.StatusOK)
}

func ListGroupMembersHandler(w http.ResponseWriter, r *http.Request, groupID string) {
	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}
	if ok, err := repositories.IsAcceptedGroupMember(groupID, user.ID); err != nil || !ok {
		http.Error(w, "Forbidden", http.StatusForbidden)
		return
	}

	members, err := repositories.ListGroupMemberItems(groupID)
	if err != nil {
		http.Error(w, "Failed to load group members", http.StatusInternalServerError)
		return
	}

	writeJSON(w, members, http.StatusOK)
}

func RemoveGroupMemberHandler(w http.ResponseWriter, r *http.Request, groupID string, membershipID string) {
	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}
	if !isGroupCreator(groupID, user.ID) {
		http.Error(w, "Forbidden", http.StatusForbidden)
		return
	}

	member, err := repositories.GetGroupMemberByID(membershipID)
	if err != nil || member.GroupID != groupID {
		http.Error(w, "Member not found", http.StatusNotFound)
		return
	}

	group, err := repositories.GetGroupByID(groupID)
	if err != nil {
		http.Error(w, "Group not found", http.StatusNotFound)
		return
	}
	if member.UserID == group.CreatorID {
		http.Error(w, "Cannot remove group creator", http.StatusBadRequest)
		return
	}

	if err := repositories.DeleteGroupMemberByID(membershipID); err != nil {
		http.Error(w, "Failed to remove member", http.StatusInternalServerError)
		return
	}

	writeJSON(w, map[string]string{"message": "Member removed"}, http.StatusOK)
}

func LeaveGroupHandler(w http.ResponseWriter, r *http.Request, groupID string) {
	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	group, err := repositories.GetGroupByID(groupID)
	if err != nil {
		http.Error(w, "Group not found", http.StatusNotFound)
		return
	}
	if group.CreatorID == user.ID {
		http.Error(w, "Creator cannot leave group", http.StatusBadRequest)
		return
	}

	member, err := repositories.GetGroupMember(groupID, user.ID)
	if err != nil || member.Status == nil || *member.Status != "accepted" {
		http.Error(w, "Membership not found", http.StatusNotFound)
		return
	}

	if err := repositories.DeleteGroupMemberByID(member.ID); err != nil {
		http.Error(w, "Failed to leave group", http.StatusInternalServerError)
		return
	}

	writeJSON(w, map[string]string{"message": "Left group"}, http.StatusOK)
}

func RespondGroupJoinRequestHandler(w http.ResponseWriter, r *http.Request, groupID string) {
	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}
	if !isGroupCreator(groupID, user.ID) {
		http.Error(w, "Forbidden", http.StatusForbidden)
		return
	}

	var req struct {
		MembershipID string `json:"membership_id"`
		Accept       bool   `json:"accept"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || strings.TrimSpace(req.MembershipID) == "" {
		http.Error(w, "Invalid request", http.StatusBadRequest)
		return
	}

	member, err := repositories.GetGroupMemberByID(req.MembershipID)
	if err != nil || member.GroupID != groupID {
		http.Error(w, "Join request not found", http.StatusNotFound)
		return
	}

	status := "rejected"
	if req.Accept {
		status = "accepted"
	}
	if err := repositories.UpdateGroupMemberStatusByID(req.MembershipID, status); err != nil {
		http.Error(w, "Failed to update join request", http.StatusInternalServerError)
		return
	}

	writeJSON(w, map[string]string{"message": "Join request updated"}, http.StatusOK)
}

func InviteGroupMemberHandler(w http.ResponseWriter, r *http.Request, groupID string) {
	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}
	if ok, err := repositories.IsAcceptedGroupMember(groupID, user.ID); err != nil || !ok {
		http.Error(w, "Forbidden", http.StatusForbidden)
		return
	}

	var req struct {
		UserID int64 `json:"user_id"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.UserID == 0 {
		http.Error(w, "Invalid request", http.StatusBadRequest)
		return
	}

	if _, err := repositories.GetUserByID(req.UserID); err != nil {
		http.Error(w, "User not found", http.StatusNotFound)
		return
	}

	member, err := repositories.CreateOrUpdateGroupMember(groupID, req.UserID, "invited")
	if err != nil {
		http.Error(w, "Failed to invite user", http.StatusInternalServerError)
		return
	}

	notifyUser(req.UserID, user.ID, "group_invite", member.ID, "group_member")
	writeJSON(w, map[string]string{"message": "Invite sent"}, http.StatusOK)
}

func RespondGroupInviteHandler(w http.ResponseWriter, r *http.Request, groupID string) {
	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	var req struct {
		Accept bool `json:"accept"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request", http.StatusBadRequest)
		return
	}

	member, err := repositories.GetGroupMember(groupID, user.ID)
	if err != nil || member.Status == nil || *member.Status != "invited" {
		http.Error(w, "Invite not found", http.StatusNotFound)
		return
	}

	status := "declined"
	if req.Accept {
		status = "accepted"
	}
	if err := repositories.UpdateGroupMemberStatusByID(member.ID, status); err != nil {
		http.Error(w, "Failed to update invite", http.StatusInternalServerError)
		return
	}

	writeJSON(w, map[string]string{"message": "Invite updated"}, http.StatusOK)
}

func GetGroupPostsHandler(w http.ResponseWriter, r *http.Request, groupID string) {
	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}
	if ok, err := repositories.IsAcceptedGroupMember(groupID, user.ID); err != nil || !ok {
		http.Error(w, "Forbidden", http.StatusForbidden)
		return
	}

	posts, err := repositories.GetPostsByGroup(groupID)
	if err != nil {
		http.Error(w, "Failed to fetch group posts", http.StatusInternalServerError)
		return
	}
	writeJSON(w, buildFeedItems(posts), http.StatusOK)
}

func ListGroupEventsHandler(w http.ResponseWriter, r *http.Request, groupID string) {
	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}
	if ok, err := repositories.IsAcceptedGroupMember(groupID, user.ID); err != nil || !ok {
		http.Error(w, "Forbidden", http.StatusForbidden)
		return
	}

	events, err := repositories.ListGroupEvents(groupID, user.ID)
	if err != nil {
		http.Error(w, "Failed to load events", http.StatusInternalServerError)
		return
	}
	writeJSON(w, events, http.StatusOK)
}

func CreateGroupEventHandler(w http.ResponseWriter, r *http.Request, groupID string) {
	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}
	if ok, err := repositories.IsAcceptedGroupMember(groupID, user.ID); err != nil || !ok {
		http.Error(w, "Forbidden", http.StatusForbidden)
		return
	}

	var req struct {
		Title       string `json:"title"`
		Description string `json:"description"`
		EventTime   string `json:"event_time"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request", http.StatusBadRequest)
		return
	}

	title := strings.TrimSpace(req.Title)
	if title == "" {
		http.Error(w, "Title required", http.StatusBadRequest)
		return
	}

	var eventTime *time.Time
	if strings.TrimSpace(req.EventTime) != "" {
		parsed, err := time.Parse(time.RFC3339, req.EventTime)
		if err != nil {
			http.Error(w, "Invalid event time", http.StatusBadRequest)
			return
		}
		eventTime = &parsed
	}

	description := strings.TrimSpace(req.Description)
	event := models.GroupEvent{
		ID:        uuid.New().String(),
		GroupID:   groupID,
		CreatorID: user.ID,
		Title:     &title,
		EventTime: eventTime,
		CreatedAt: time.Now(),
	}
	if description != "" {
		event.Description = &description
	}

	if err := repositories.CreateGroupEvent(event); err != nil {
		http.Error(w, "Failed to create event", http.StatusInternalServerError)
		return
	}

	members, err := repositories.ListAcceptedGroupMembers(groupID)
	if err == nil {
		for _, member := range members {
			if member.UserID != user.ID {
				notifyUser(member.UserID, user.ID, "group_event_created", event.ID, "group_event")
			}
		}
	}

	writeJSON(w, map[string]interface{}{"message": "Event created", "event": event}, http.StatusCreated)
}

func DeleteGroupEventHandler(w http.ResponseWriter, r *http.Request, eventID string) {
	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	event, err := repositories.GetGroupEventByID(eventID)
	if err != nil {
		if err == sql.ErrNoRows {
			http.Error(w, "Event not found", http.StatusNotFound)
			return
		}
		http.Error(w, "Failed to load event", http.StatusInternalServerError)
		return
	}

	group, err := repositories.GetGroupByID(event.GroupID)
	if err != nil {
		http.Error(w, "Group not found", http.StatusNotFound)
		return
	}

	if event.CreatorID != user.ID && group.CreatorID != user.ID {
		http.Error(w, "Forbidden", http.StatusForbidden)
		return
	}

	if err := repositories.DeleteGroupEvent(eventID); err != nil {
		http.Error(w, "Failed to delete event", http.StatusInternalServerError)
		return
	}

	writeJSON(w, map[string]string{"message": "Event deleted"}, http.StatusOK)
}

func RespondGroupEventHandler(w http.ResponseWriter, r *http.Request, eventID string) {
	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	event, err := repositories.GetGroupEventByID(eventID)
	if err != nil {
		http.Error(w, "Event not found", http.StatusNotFound)
		return
	}
	if ok, err := repositories.IsAcceptedGroupMember(event.GroupID, user.ID); err != nil || !ok {
		http.Error(w, "Forbidden", http.StatusForbidden)
		return
	}

	var req struct {
		Response string `json:"response"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request", http.StatusBadRequest)
		return
	}

	response := strings.TrimSpace(req.Response)
	if response != "going" && response != "not_going" {
		http.Error(w, "Invalid RSVP response", http.StatusBadRequest)
		return
	}

	eventResponse, err := repositories.UpsertEventResponse(eventID, user.ID, response)
	if err != nil {
		http.Error(w, "Failed to save RSVP", http.StatusInternalServerError)
		return
	}

	writeJSON(w, map[string]interface{}{"message": "RSVP saved", "response": eventResponse}, http.StatusOK)
}

func GroupChatHistoryHandler(w http.ResponseWriter, r *http.Request, groupID string) {
	user, err := GetUserFromRequest(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}
	if ok, err := repositories.IsAcceptedGroupMember(groupID, user.ID); err != nil || !ok {
		http.Error(w, "Forbidden", http.StatusForbidden)
		return
	}

	msgs, err := repositories.GetGroupMessages(groupID)
	if err != nil {
		http.Error(w, "Failed to load messages", http.StatusInternalServerError)
		return
	}
	if msgs == nil {
		msgs = []repositories.GroupChatMessage{}
	}
	writeJSON(w, msgs, http.StatusOK)
}

func isGroupCreator(groupID string, userID int64) bool {
	group, err := repositories.GetGroupByID(groupID)
	return err == nil && group.CreatorID == userID
}

func notifyUser(userID int64, actorID int64, notificationType, referenceID, referenceType string) {
	notification := models.Notification{
		ID:            uuid.New().String(),
		UserID:        userID,
		ActorID:       &actorID,
		Type:          &notificationType,
		ReferenceID:   &referenceID,
		ReferenceType: &referenceType,
		IsRead:        false,
		CreatedAt:     time.Now(),
	}

	if err := repositories.CreateNotification(notification); err != nil {
		return
	}

	userIDString := formatInt(userID)
	actorIDString := formatInt(actorID)
	BroadcastNotification(userIDString, ws.NotificationMessage{
		ID:            notification.ID,
		Type:          notificationType,
		ActorID:       actorIDString,
		ActorName:     GetActorName(actorIDString),
		ReferenceID:   referenceID,
		ReferenceType: referenceType,
		IsRead:        false,
		CreatedAt:     notification.CreatedAt.Format(time.RFC3339),
	})
}

func writeJSON(w http.ResponseWriter, data interface{}, status int) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(data)
}

func formatInt(value int64) string {
	return strconv.FormatInt(value, 10)
}
