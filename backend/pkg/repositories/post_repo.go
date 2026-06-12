package repositories

import (
	"database/sql"
	"social-network/pkg/db/sqlite"
	"social-network/pkg/models"
)

func CreatePost(post models.Post) error {
	db := sqlite.GetDB()

	_, err := db.Exec(`
		INSERT INTO posts (
			id, user_id, group_id, title, content, image_path, privacy, created_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
	`,
		post.ID,
		post.UserID,
		post.GroupID,
		post.Title,
		post.Content,
		post.ImagePath,
		post.Privacy,
		post.CreatedAt,
	)

	return err
}

// GetAllPosts returns every post (used internally; prefer GetFeedForUser for API responses).
func GetAllPosts() ([]models.Post, error) {
	db := sqlite.GetDB()

	rows, err := db.Query(`
		SELECT id, user_id, group_id, title, content, image_path, privacy, created_at
		FROM posts
		ORDER BY created_at DESC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	return scanPosts(rows)
}

// GetFeedForUser returns all posts visible to viewerID, applying per-row privacy rules.
//
//   - public   → always included
//   - followers → included only when viewer is an accepted follower of the author
//   - private  → included only when viewer is explicitly listed in post_privacy_targets
//
// The author always sees their own posts regardless of privacy.
func GetFeedForUser(viewerID int64) ([]models.Post, error) {
	db := sqlite.GetDB()

	rows, err := db.Query(`
		SELECT p.id, p.user_id, p.group_id, p.title, p.content, p.image_path, p.privacy, p.created_at
		FROM posts p
		WHERE
			(
				p.group_id IS NULL
				AND (
					-- author always sees their own posts
					p.user_id = ?

					-- public posts are visible to everyone
					OR p.privacy = 'public'

					-- followers-only: viewer must be an accepted follower of the author
					OR (
						p.privacy = 'followers'
						AND EXISTS (
							SELECT 1 FROM follows f
							WHERE f.follower_id = ?
							  AND f.followee_id = p.user_id
							  AND f.status = 'accepted'
						)
					)

					-- private: viewer must be in the explicit allow-list
					OR (
						p.privacy = 'private'
						AND EXISTS (
							SELECT 1 FROM post_privacy_targets t
							WHERE t.post_id = p.id
							  AND t.user_id = ?
						)
					)
				)
			)

			OR (
				p.group_id IS NOT NULL
				AND EXISTS (
					SELECT 1 FROM group_members gm
					WHERE gm.group_id = p.group_id
					  AND gm.user_id = ?
					  AND gm.status = 'accepted'
				)
			)
		ORDER BY p.created_at DESC
	`, viewerID, viewerID, viewerID, viewerID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	return scanPosts(rows)
}

func GetPostsByUser(userID int64, viewerID int64) ([]models.Post, error) {
	db := sqlite.GetDB()

	rows, err := db.Query(`
		SELECT id, user_id, group_id, title, content, image_path, privacy, created_at
		FROM posts
		WHERE user_id = ?
		AND group_id IS NULL
		AND (
			-- author always sees their own posts
			user_id = ?

			-- public posts
			OR privacy = 'public'

			-- followers-only
			OR (
				privacy = 'followers'
				AND EXISTS (
					SELECT 1 FROM follows f
					WHERE f.follower_id = ?
					  AND f.followee_id = ?
					  AND f.status = 'accepted'
				)
			)

			-- private: viewer must be in the explicit allow-list
			OR (
				privacy = 'private'
				AND EXISTS (
					SELECT 1 FROM post_privacy_targets t
					WHERE t.post_id = posts.id
					  AND t.user_id = ?
				)
			)
		)
		ORDER BY created_at DESC
	`, userID, viewerID, viewerID, userID, viewerID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	return scanPosts(rows)
}

func CountPostsByUser(userID int64, viewerID int64) (int, error) {
	db := sqlite.GetDB()

	var count int
	err := db.QueryRow(`
		SELECT COUNT(*)
		FROM posts
		WHERE user_id = ?
		AND group_id IS NULL
		AND (
			user_id = ?
			OR privacy = 'public'
			OR (
				privacy = 'followers'
				AND EXISTS (
					SELECT 1 FROM follows f
					WHERE f.follower_id = ? AND f.followee_id = ? AND f.status = 'accepted'
				)
			)
			OR (
				privacy = 'private'
				AND EXISTS (
					SELECT 1 FROM post_privacy_targets t
					WHERE t.post_id = posts.id AND t.user_id = ?
				)
			)
		)
	`, userID, viewerID, viewerID, userID, viewerID).Scan(&count)

	return count, err
}

func GetPostByID(postID string) (models.Post, error) {
	db := sqlite.GetDB()

	rows, err := db.Query(`
		SELECT id, user_id, group_id, title, content, image_path, privacy, created_at
		FROM posts
		WHERE id = ?
		LIMIT 1
	`, postID)
	if err != nil {
		return models.Post{}, err
	}
	defer rows.Close()

	posts, err := scanPosts(rows)
	if err != nil {
		return models.Post{}, err
	}
	if len(posts) == 0 {
		return models.Post{}, sql.ErrNoRows
	}

	return posts[0], nil
}

func DeletePostByID(postID string) error {
	db := sqlite.GetDB()

	tx, err := db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	if _, err := tx.Exec(`DELETE FROM comments WHERE post_id = ?`, postID); err != nil {
		return err
	}

	if _, err := tx.Exec(`DELETE FROM post_privacy_targets WHERE post_id = ?`, postID); err != nil {
		return err
	}

	if _, err := tx.Exec(`DELETE FROM posts WHERE id = ?`, postID); err != nil {
		return err
	}

	return tx.Commit()
}

func GetPostsByGroup(groupID string) ([]models.Post, error) {
	db := sqlite.GetDB()

	rows, err := db.Query(`
		SELECT id, user_id, group_id, title, content, image_path, privacy, created_at
		FROM posts
		WHERE group_id = ?
		ORDER BY created_at DESC
	`, groupID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	return scanPosts(rows)
}

// scanPosts is a shared helper – note it now also scans the privacy column.
func scanPosts(rows interface {
	Next() bool
	Scan(...interface{}) error
	Close() error
}) ([]models.Post, error) {
	var posts []models.Post

	for rows.Next() {
		var p models.Post

		if err := rows.Scan(
			&p.ID,
			&p.UserID,
			&p.GroupID,
			&p.Title,
			&p.Content,
			&p.ImagePath,
			&p.Privacy,
			&p.CreatedAt,
		); err != nil {
			return nil, err
		}

		posts = append(posts, p)
	}

	return posts, nil
}
