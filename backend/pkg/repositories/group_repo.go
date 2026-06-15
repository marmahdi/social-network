package repositories //data layer for groups

import (
	"database/sql"
	"social-network/pkg/db/sqlite"
	"social-network/pkg/models"
	"time"

	"github.com/google/uuid"
)

func CreateGroup(group models.Group) error {
	db := sqlite.GetDB()

	_, err := db.Exec(`
		INSERT INTO groups (id, creator_id, title, description, created_at)
		VALUES (?, ?, ?, ?, ?)
	`, group.ID, group.CreatorID, group.Title, group.Description, group.CreatedAt)

	return err
}

func CreateOrUpdateGroupMember(groupID string, userID int64, status string) (models.GroupMember, error) {
	db := sqlite.GetDB()

	member, err := GetGroupMember(groupID, userID)
	if err == nil {
		_, err = db.Exec(`
			UPDATE group_members
			SET status = ?
			WHERE id = ?
		`, status, member.ID)
		member.Status = &status
		return member, err
	}
	if err != sql.ErrNoRows {
		return member, err
	}

	member = models.GroupMember{
		ID:        uuid.New().String(),
		GroupID:   groupID,
		UserID:    userID,
		Status:    &status,
		CreatedAt: time.Now(),
	}

	_, err = db.Exec(`
		INSERT INTO group_members (id, group_id, user_id, status, created_at)
		VALUES (?, ?, ?, ?, ?)
	`, member.ID, member.GroupID, member.UserID, status, member.CreatedAt)

	return member, err
}

func GetGroupByID(groupID string) (models.Group, error) {
	db := sqlite.GetDB()

	var group models.Group
	var title, description sql.NullString
	err := db.QueryRow(`
		SELECT id, creator_id, title, description, created_at
		FROM groups
		WHERE id = ?
	`, groupID).Scan(&group.ID, &group.CreatorID, &title, &description, &group.CreatedAt)
	if err != nil {
		return group, err
	}

	if title.Valid {
		group.Title = &title.String
	}
	if description.Valid {
		group.Description = &description.String
	}

	return group, nil
}

func UpdateGroup(groupID, title, description string) error {
	db := sqlite.GetDB()

	_, err := db.Exec(`
		UPDATE groups
		SET title = ?, description = ?
		WHERE id = ?
	`, title, description, groupID)

	return err
}

func DeleteGroup(groupID string) error {
	db := sqlite.GetDB()

	tx, err := db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	if _, err := tx.Exec(`
		DELETE FROM comments
		WHERE post_id IN (SELECT id FROM posts WHERE group_id = ?)
	`, groupID); err != nil {
		return err
	}

	if _, err := tx.Exec(`
		DELETE FROM post_privacy_targets
		WHERE post_id IN (SELECT id FROM posts WHERE group_id = ?)
	`, groupID); err != nil {
		return err
	}

	if _, err := tx.Exec(`DELETE FROM posts WHERE group_id = ?`, groupID); err != nil {
		return err
	}

	if _, err := tx.Exec(`
		DELETE FROM event_responses
		WHERE event_id IN (SELECT id FROM group_events WHERE group_id = ?)
	`, groupID); err != nil {
		return err
	}

	if _, err := tx.Exec(`DELETE FROM group_events WHERE group_id = ?`, groupID); err != nil {
		return err
	}

	if _, err := tx.Exec(`DELETE FROM messages WHERE group_id = ?`, groupID); err != nil {
		return err
	}

	if _, err := tx.Exec(`DELETE FROM group_members WHERE group_id = ?`, groupID); err != nil {
		return err
	}

	if _, err := tx.Exec(`DELETE FROM groups WHERE id = ?`, groupID); err != nil {
		return err
	}

	return tx.Commit()
}

func ListGroupsForUser(userID int64) ([]models.GroupWithMeta, error) {
	db := sqlite.GetDB()

	rows, err := db.Query(`
		SELECT
			g.id, g.creator_id, g.title, g.description, g.created_at,
			u.first_name, u.last_name,
			gm.status,
			(
				SELECT COUNT(*)
				FROM group_members accepted
				WHERE accepted.group_id = g.id AND accepted.status = 'accepted'
			) AS member_count
		FROM groups g
		JOIN users u ON u.id = g.creator_id
		LEFT JOIN group_members gm ON gm.group_id = g.id AND gm.user_id = ?
		ORDER BY g.created_at DESC
	`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var groups []models.GroupWithMeta
	for rows.Next() {
		group, err := scanGroupWithMeta(rows, userID)
		if err != nil {
			return nil, err
		}
		groups = append(groups, group)
	}

	return groups, nil
}

func GetGroupWithMeta(groupID string, viewerID int64) (models.GroupWithMeta, error) {
	db := sqlite.GetDB()

	row := db.QueryRow(`
		SELECT
			g.id, g.creator_id, g.title, g.description, g.created_at,
			u.first_name, u.last_name,
			gm.status,
			(
				SELECT COUNT(*)
				FROM group_members accepted
				WHERE accepted.group_id = g.id AND accepted.status = 'accepted'
			) AS member_count
		FROM groups g
		JOIN users u ON u.id = g.creator_id
		LEFT JOIN group_members gm ON gm.group_id = g.id AND gm.user_id = ?
		WHERE g.id = ?
	`, viewerID, groupID)

	return scanGroupWithMeta(row, viewerID)
}

func scanGroupWithMeta(row interface{ Scan(...interface{}) error }, viewerID int64) (models.GroupWithMeta, error) {
	var group models.GroupWithMeta
	var title, description, memberStatus sql.NullString
	err := row.Scan(
		&group.ID,
		&group.CreatorID,
		&title,
		&description,
		&group.CreatedAt,
		&group.CreatorFirstName,
		&group.CreatorLastName,
		&memberStatus,
		&group.MemberCount,
	)
	if err != nil {
		return group, err
	}
	if title.Valid {
		group.Title = &title.String
	}
	if description.Valid {
		group.Description = &description.String
	}
	if memberStatus.Valid {
		group.MemberStatus = &memberStatus.String
	}
	group.IsCreator = group.CreatorID == viewerID
	group.RelationshipStatus = "none"
	if group.IsCreator {
		group.RelationshipStatus = "creator"
	} else if memberStatus.Valid {
		switch memberStatus.String {
		case "accepted":
			group.RelationshipStatus = "member"
		case "pending":
			group.RelationshipStatus = "pending_request"
		case "invited":
			group.RelationshipStatus = "invited"
		}
	}
	return group, nil
}

func GetGroupMember(groupID string, userID int64) (models.GroupMember, error) {
	db := sqlite.GetDB()

	var member models.GroupMember
	var status sql.NullString
	err := db.QueryRow(`
		SELECT id, group_id, user_id, status, created_at
		FROM group_members
		WHERE group_id = ? AND user_id = ?
	`, groupID, userID).Scan(&member.ID, &member.GroupID, &member.UserID, &status, &member.CreatedAt)
	if err != nil {
		return member, err
	}
	if status.Valid {
		member.Status = &status.String
	}
	return member, nil
}

func IsAcceptedGroupMember(groupID string, userID int64) (bool, error) {
	member, err := GetGroupMember(groupID, userID)
	if err != nil {
		if err == sql.ErrNoRows {
			return false, nil
		}
		return false, err
	}
	return member.Status != nil && *member.Status == "accepted", nil
}

func ListPendingGroupJoinRequests(groupID string) ([]models.GroupJoinRequestItem, error) {
	db := sqlite.GetDB()

	rows, err := db.Query(`
		SELECT gm.id, gm.created_at,
		       u.id, u.first_name, u.last_name, u.avatar_path, u.nickname,
		       u.about_me, u.is_public, u.created_at
		FROM group_members gm
		JOIN users u ON u.id = gm.user_id
		WHERE gm.group_id = ? AND gm.status = 'pending'
		ORDER BY gm.created_at DESC
	`, groupID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var requests []models.GroupJoinRequestItem
	for rows.Next() {
		var item models.GroupJoinRequestItem
		if err := rows.Scan(
			&item.MembershipID,
			&item.CreatedAt,
			&item.User.ID,
			&item.User.FirstName,
			&item.User.LastName,
			&item.User.AvatarPath,
			&item.User.Nickname,
			&item.User.AboutMe,
			&item.User.IsPublic,
			&item.User.CreatedAt,
		); err != nil {
			return nil, err
		}
		requests = append(requests, item)
	}

	return requests, nil
}

func UpdateGroupMemberStatusByID(membershipID, status string) error {
	db := sqlite.GetDB()

	_, err := db.Exec(`
		UPDATE group_members
		SET status = ?
		WHERE id = ?
	`, status, membershipID)

	return err
}

func DeleteGroupMemberByID(membershipID string) error {
	db := sqlite.GetDB()

	_, err := db.Exec(`
		DELETE FROM group_members
		WHERE id = ?
	`, membershipID)

	return err
}

func GetGroupMemberByID(membershipID string) (models.GroupMember, error) {
	db := sqlite.GetDB()

	var member models.GroupMember
	var status sql.NullString
	err := db.QueryRow(`
		SELECT id, group_id, user_id, status, created_at
		FROM group_members
		WHERE id = ?
	`, membershipID).Scan(&member.ID, &member.GroupID, &member.UserID, &status, &member.CreatedAt)
	if err != nil {
		return member, err
	}
	if status.Valid {
		member.Status = &status.String
	}
	return member, nil
}

func ListAcceptedGroupMembers(groupID string) ([]models.GroupMember, error) {
	db := sqlite.GetDB()

	rows, err := db.Query(`
		SELECT id, group_id, user_id, status, created_at
		FROM group_members
		WHERE group_id = ? AND status = 'accepted'
	`, groupID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var members []models.GroupMember
	for rows.Next() {
		var member models.GroupMember
		var status sql.NullString
		if err := rows.Scan(&member.ID, &member.GroupID, &member.UserID, &status, &member.CreatedAt); err != nil {
			return nil, err
		}
		if status.Valid {
			member.Status = &status.String
		}
		members = append(members, member)
	}

	return members, nil
}

func ListGroupMemberItems(groupID string) ([]models.GroupMemberItem, error) {
	db := sqlite.GetDB()

	rows, err := db.Query(`
		SELECT gm.id, gm.status, gm.created_at,
		       u.id, u.first_name, u.last_name, u.avatar_path, u.nickname,
		       u.about_me, u.is_public, u.created_at,
		       CASE WHEN g.creator_id = u.id THEN 'creator' ELSE 'member' END AS role
		FROM group_members gm
		JOIN users u ON u.id = gm.user_id
		JOIN groups g ON g.id = gm.group_id
		WHERE gm.group_id = ? AND gm.status IN ('accepted', 'invited')
		ORDER BY
			CASE WHEN g.creator_id = u.id THEN 0 ELSE 1 END,
			gm.created_at ASC
	`, groupID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var members []models.GroupMemberItem
	for rows.Next() {
		var item models.GroupMemberItem
		if err := rows.Scan(
			&item.MembershipID,
			&item.Status,
			&item.CreatedAt,
			&item.User.ID,
			&item.User.FirstName,
			&item.User.LastName,
			&item.User.AvatarPath,
			&item.User.Nickname,
			&item.User.AboutMe,
			&item.User.IsPublic,
			&item.User.CreatedAt,
			&item.Role,
		); err != nil {
			return nil, err
		}
		members = append(members, item)
	}

	return members, nil
}

func GetAcceptedGroupMemberIDs(groupID string) ([]int64, error) {
	db := sqlite.GetDB()
	rows, err := db.Query(`
		SELECT user_id FROM group_members
		WHERE group_id = ? AND status = 'accepted'
	`, groupID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var ids []int64
	for rows.Next() {
		var id int64
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		ids = append(ids, id)
	}
	return ids, nil
}

func CreateGroupEvent(event models.GroupEvent) error {
	db := sqlite.GetDB()

	_, err := db.Exec(`
		INSERT INTO group_events (id, group_id, creator_id, title, description, event_time, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?)
	`, event.ID, event.GroupID, event.CreatorID, event.Title, event.Description, event.EventTime, event.CreatedAt)

	return err
}

func ListGroupEvents(groupID string, viewerID int64) ([]models.GroupEventWithResponse, error) {
	db := sqlite.GetDB()

	rows, err := db.Query(`
		SELECT
			e.id, e.group_id, e.creator_id, e.title, e.description, e.event_time, e.created_at,
			u.first_name, u.last_name,
			er.response,
			(SELECT COUNT(*) FROM event_responses r WHERE r.event_id = e.id AND r.response = 'going') AS going_count,
			(SELECT COUNT(*) FROM event_responses r WHERE r.event_id = e.id AND r.response = 'not_going') AS not_going_count
		FROM group_events e
		JOIN users u ON u.id = e.creator_id
		LEFT JOIN event_responses er ON er.event_id = e.id AND er.user_id = ?
		WHERE e.group_id = ?
		ORDER BY e.event_time ASC, e.created_at DESC
	`, viewerID, groupID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var events []models.GroupEventWithResponse
	for rows.Next() {
		var event models.GroupEventWithResponse
		var title, description, response sql.NullString
		var eventTime sql.NullTime
		if err := rows.Scan(
			&event.ID,
			&event.GroupID,
			&event.CreatorID,
			&title,
			&description,
			&eventTime,
			&event.CreatedAt,
			&event.CreatorFirstName,
			&event.CreatorLastName,
			&response,
			&event.GoingCount,
			&event.NotGoingCount,
		); err != nil {
			return nil, err
		}
		if title.Valid {
			event.Title = &title.String
		}
		if description.Valid {
			event.Description = &description.String
		}
		if eventTime.Valid {
			event.EventTime = &eventTime.Time
		}
		if response.Valid {
			event.MyResponse = &response.String
		}
		events = append(events, event)
	}

	return events, nil
}

func GetGroupEventByID(eventID string) (models.GroupEvent, error) {
	db := sqlite.GetDB()

	var event models.GroupEvent
	var title, description sql.NullString
	var eventTime sql.NullTime
	err := db.QueryRow(`
		SELECT id, group_id, creator_id, title, description, event_time, created_at
		FROM group_events
		WHERE id = ?
	`, eventID).Scan(&event.ID, &event.GroupID, &event.CreatorID, &title, &description, &eventTime, &event.CreatedAt)
	if err != nil {
		return event, err
	}
	if title.Valid {
		event.Title = &title.String
	}
	if description.Valid {
		event.Description = &description.String
	}
	if eventTime.Valid {
		event.EventTime = &eventTime.Time
	}
	return event, nil
}

func DeleteGroupEvent(eventID string) error {
	db := sqlite.GetDB()

	tx, err := db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	if _, err := tx.Exec(`DELETE FROM event_responses WHERE event_id = ?`, eventID); err != nil {
		return err
	}

	if _, err := tx.Exec(`DELETE FROM group_events WHERE id = ?`, eventID); err != nil {
		return err
	}

	return tx.Commit()
}

func UpsertEventResponse(eventID string, userID int64, response string) (models.EventResponse, error) {
	db := sqlite.GetDB()

	var existing models.EventResponse
	var existingResponse sql.NullString
	err := db.QueryRow(`
		SELECT id, event_id, user_id, response, created_at
		FROM event_responses
		WHERE event_id = ? AND user_id = ?
	`, eventID, userID).Scan(&existing.ID, &existing.EventID, &existing.UserID, &existingResponse, &existing.CreatedAt)
	if err == nil {
		_, err = db.Exec(`
			UPDATE event_responses
			SET response = ?
			WHERE id = ?
		`, response, existing.ID)
		existing.Response = &response
		return existing, err
	}
	if err != sql.ErrNoRows {
		return existing, err
	}

	eventResponse := models.EventResponse{
		ID:        uuid.New().String(),
		EventID:   eventID,
		UserID:    userID,
		Response:  &response,
		CreatedAt: time.Now(),
	}

	_, err = db.Exec(`
		INSERT INTO event_responses (id, event_id, user_id, response, created_at)
		VALUES (?, ?, ?, ?, ?)
	`, eventResponse.ID, eventResponse.EventID, eventResponse.UserID, response, eventResponse.CreatedAt)

	return eventResponse, err
}
