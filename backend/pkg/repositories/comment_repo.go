package repositories

import (
	"social-network/pkg/db/sqlite"
	"social-network/pkg/models"
)

func CreateComment(c models.Comment) error {
	db := sqlite.GetDB()

	query := `
		INSERT INTO comments (id, post_id, user_id, content, image_path, created_at)
		VALUES (?, ?, ?, ?, ?, ?)
	`

	_, err := db.Exec(
		query,
		c.ID,
		c.PostID,
		c.UserID,
		c.Content,
		c.ImagePath,
		c.CreatedAt,
	)

	return err
}

func GetCommentsByPostID(postID string) ([]models.Comment, error) {
	db := sqlite.GetDB()

	query := `
		SELECT id, post_id, user_id, content, image_path, created_at
		FROM comments
		WHERE post_id = ?
		ORDER BY created_at ASC
	`

	rows, err := db.Query(query, postID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var comments []models.Comment

	for rows.Next() {
		var c models.Comment

		err := rows.Scan(
			&c.ID,
			&c.PostID,
			&c.UserID,
			&c.Content,
			&c.ImagePath,
			&c.CreatedAt,
		)
		if err != nil {
			return nil, err
		}

		comments = append(comments, c)
	}

	return comments, nil
}