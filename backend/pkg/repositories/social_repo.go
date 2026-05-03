package repositories

import (
	"database/sql"
	"social-network/pkg/db/sqlite"
	"social-network/pkg/models"
	"strconv"
	"time"

	"github.com/google/uuid"
)

func scanUsers(rows *sql.Rows) ([]models.User, error) {
	var users []models.User

	for rows.Next() {
		var user models.User
		if err := rows.Scan(
			&user.ID,
			&user.Email,
			&user.PasswordHash,
			&user.FirstName,
			&user.LastName,
			&user.DateOfBirth,
			&user.AvatarPath,
			&user.Nickname,
			&user.AboutMe,
			&user.IsPublic,
			&user.CreatedAt,
		); err != nil {
			return nil, err
		}

		users = append(users, user)
	}

	return users, nil
}

func GetFollowByPair(followerID, followeeID int64) (models.Follow, error) {
	db := sqlite.GetDB()

	var follow models.Follow
	var status sql.NullString

	err := db.QueryRow(`
		SELECT id, follower_id, followee_id, status, created_at
		FROM follows
		WHERE follower_id = ? AND followee_id = ?
		LIMIT 1
	`, strconv.FormatInt(followerID, 10), strconv.FormatInt(followeeID, 10)).Scan(
		&follow.ID,
		&follow.FollowerID,
		&follow.FolloweeID,
		&status,
		&follow.CreatedAt,
	)

	if err != nil {
		return follow, err
	}

	if status.Valid {
		follow.Status = &status.String
	}

	return follow, nil
}

func GetFollowByID(followID string) (models.Follow, error) {
	db := sqlite.GetDB()

	var follow models.Follow
	var status sql.NullString

	err := db.QueryRow(`
		SELECT id, follower_id, followee_id, status, created_at
		FROM follows
		WHERE id = ?
		LIMIT 1
	`, followID).Scan(
		&follow.ID,
		&follow.FollowerID,
		&follow.FolloweeID,
		&status,
		&follow.CreatedAt,
	)

	if err != nil {
		return follow, err
	}

	if status.Valid {
		follow.Status = &status.String
	}

	return follow, nil
}

func CreateOrUpdateFollow(followerID, followeeID int64, status string) (models.Follow, error) {
	db := sqlite.GetDB()

	existing, err := GetFollowByPair(followerID, followeeID)
	if err == nil {
		if existing.Status != nil && *existing.Status == status {
			return existing, nil
		}

		_, err = db.Exec(`
			UPDATE follows
			SET status = ?
			WHERE id = ?
		`, status, existing.ID)
		if err != nil {
			return existing, err
		}

		existing.Status = &status
		return existing, nil
	}

	if err != sql.ErrNoRows {
		return existing, err
	}

	follow := models.Follow{
		ID:         uuid.New().String(),
		FollowerID: followerID,
		FolloweeID: followeeID,
		Status:     &status,
		CreatedAt:  time.Now(),
	}

	_, err = db.Exec(`
		INSERT INTO follows (id, follower_id, followee_id, status, created_at)
		VALUES (?, ?, ?, ?, ?)
	`, follow.ID, follow.FollowerID, follow.FolloweeID, status, follow.CreatedAt)

	return follow, err
}

func UpdateFollowStatus(followID, status string) error {
	db := sqlite.GetDB()

	_, err := db.Exec(`
		UPDATE follows
		SET status = ?
		WHERE id = ?
	`, status, followID)

	return err
}

func DeleteFollowByPair(followerID, followeeID int64) error {
	db := sqlite.GetDB()

	_, err := db.Exec(`
		DELETE FROM follows
		WHERE follower_id = ? AND followee_id = ?
	`, strconv.FormatInt(followerID, 10), strconv.FormatInt(followeeID, 10))

	return err
}

func ListFollowers(userID int64) ([]models.User, error) {
	db := sqlite.GetDB()

	rows, err := db.Query(`
		SELECT u.id, u.email, u.password_hash, u.first_name, u.last_name,
		       u.date_of_birth, u.avatar_path, u.nickname, u.about_me,
		       u.is_public, u.created_at
		FROM follows f
		JOIN users u ON u.id = CAST(f.follower_id AS INTEGER)
		WHERE CAST(f.followee_id AS INTEGER) = ? AND f.status = 'accepted'
		ORDER BY f.created_at DESC
	`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	return scanUsers(rows)
}

func ListFollowing(userID int64) ([]models.User, error) {
	db := sqlite.GetDB()

	rows, err := db.Query(`
		SELECT u.id, u.email, u.password_hash, u.first_name, u.last_name,
		       u.date_of_birth, u.avatar_path, u.nickname, u.about_me,
		       u.is_public, u.created_at
		FROM follows f
		JOIN users u ON u.id = CAST(f.followee_id AS INTEGER)
		WHERE CAST(f.follower_id AS INTEGER) = ? AND f.status = 'accepted'
		ORDER BY f.created_at DESC
	`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	return scanUsers(rows)
}

func ListPendingFollowRequests(userID int64) ([]models.Follow, error) {
	db := sqlite.GetDB()

	rows, err := db.Query(`
		SELECT id, follower_id, followee_id, status, created_at
		FROM follows
		WHERE followee_id = ? AND status = 'pending'
		ORDER BY created_at DESC
	`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var requests []models.Follow
	for rows.Next() {
		var follow models.Follow
		var status sql.NullString
		if err := rows.Scan(&follow.ID, &follow.FollowerID, &follow.FolloweeID, &status, &follow.CreatedAt); err != nil {
			return nil, err
		}
		if status.Valid {
			follow.Status = &status.String
		}
		requests = append(requests, follow)
	}

	return requests, nil
}

func CreateNotification(notification models.Notification) error {
	db := sqlite.GetDB()

	var actorArg interface{}
	if notification.ActorID != nil {
		actorArg = *notification.ActorID
	}

	var referenceIDArg interface{}
	if notification.ReferenceID != nil {
		referenceIDArg = *notification.ReferenceID
	}

	var referenceTypeArg interface{}
	if notification.ReferenceType != nil {
		referenceTypeArg = *notification.ReferenceType
	}

	var notificationTypeArg interface{}
	if notification.Type != nil {
		notificationTypeArg = *notification.Type
	}

	_, err := db.Exec(`
		INSERT INTO notifications (
			id, user_id, actor_id, type, reference_id, reference_type, is_read, created_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
	`, notification.ID, notification.UserID, actorArg, notificationTypeArg, referenceIDArg, referenceTypeArg, notification.IsRead, notification.CreatedAt)

	return err
}

func ListNotifications(userID int64) ([]models.Notification, error) {
	db := sqlite.GetDB()

	rows, err := db.Query(`
		SELECT id, user_id, actor_id, type, reference_id, reference_type, is_read, created_at
		FROM notifications
		WHERE user_id = ?
		ORDER BY created_at DESC
	`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var notifications []models.Notification
	for rows.Next() {
		var notification models.Notification
		var referenceID, referenceType, notificationType sql.NullString
		var actorID sql.NullInt64
		if err := rows.Scan(
			&notification.ID,
			&notification.UserID,
			&actorID,
			&notificationType,
			&referenceID,
			&referenceType,
			&notification.IsRead,
			&notification.CreatedAt,
		); err != nil {
			return nil, err
		}
		if actorID.Valid {
			notification.ActorID = &actorID.Int64
		}
		if notificationType.Valid {
			typeValue := notificationType.String
			notification.Type = &typeValue
		}
		if referenceID.Valid {
			notification.ReferenceID = &referenceID.String
		}
		if referenceType.Valid {
			notification.ReferenceType = &referenceType.String
		}
		notifications = append(notifications, notification)
	}

	return notifications, nil
}

func CountUnreadNotifications(userID int64) (int, error) {
	db := sqlite.GetDB()

	var count int
	err := db.QueryRow(`
		SELECT COUNT(*)
		FROM notifications
		WHERE user_id = ? AND is_read = 0
	`, userID).Scan(&count)

	return count, err
}

func MarkNotificationRead(notificationID string) error {
	db := sqlite.GetDB()

	_, err := db.Exec(`
		UPDATE notifications
		SET is_read = 1
		WHERE id = ?
	`, notificationID)

	return err
}

func MarkAllNotificationsRead(userID int64) error {
	db := sqlite.GetDB()

	_, err := db.Exec(`
		UPDATE notifications
		SET is_read = 1
		WHERE user_id = ?
	`, userID)

	return err
}
