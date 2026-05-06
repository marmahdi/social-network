// repositories/post_privacy_repo.go
package repositories

import (
	"social-network/pkg/db/sqlite"
	"social-network/pkg/models"
)

// SavePostPrivacyTargets inserts the allowed-user rows for a "private" post.
// Call this after CreatePost when privacy == "private".
func SavePostPrivacyTargets(targets []models.PostPrivacyTarget) error {
	db := sqlite.GetDB()

	tx, err := db.Begin()
	if err != nil {
		return err
	}

	stmt, err := tx.Prepare(`
		INSERT INTO post_privacy_targets (id, post_id, user_id)
		VALUES (?, ?, ?)
	`)
	if err != nil {
		tx.Rollback()
		return err
	}
	defer stmt.Close()

	for _, t := range targets {
		if _, err := stmt.Exec(t.ID, t.PostID, t.UserID); err != nil {
			tx.Rollback()
			return err
		}
	}

	return tx.Commit()
}

// IsUserAllowedToViewPost checks whether viewerID can see postID based on its privacy setting.
//
// Rules:
//   - "public"    → everyone can see it
//   - "followers" → only accepted followers of the author can see it
//   - "private"   → only users explicitly listed in post_privacy_targets can see it
//
// The post author always passes regardless of privacy.
func IsUserAllowedToViewPost(post models.Post, viewerID int64) (bool, error) {
	// Author always sees their own post
	if post.UserID == viewerID {
		return true, nil
	}

	switch post.Privacy {
	case "public":
		return true, nil

	case "followers":
		// viewer must be an accepted follower of the author
		follow, err := GetFollowByPair(viewerID, post.UserID)
		if err != nil {
			// sql.ErrNoRows → not following
			return false, nil
		}
		return follow.Status != nil && *follow.Status == "accepted", nil

	case "private":
		db := sqlite.GetDB()
		var count int
		err := db.QueryRow(`
			SELECT COUNT(*)
			FROM post_privacy_targets
			WHERE post_id = ? AND user_id = ?
		`, post.ID, viewerID).Scan(&count)
		if err != nil {
			return false, err
		}
		return count > 0, nil
	}

	// unknown privacy → deny
	return false, nil
}