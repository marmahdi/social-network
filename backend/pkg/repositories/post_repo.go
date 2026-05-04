package repositories

import (
	"social-network/pkg/db/sqlite"
	"social-network/pkg/models"
)

func CreatePost(post models.Post) error {
	db := sqlite.GetDB()

	_, err := db.Exec(`
	INSERT INTO posts (
		id, user_id, title, content, image_path, privacy, created_at
	) VALUES (?, ?, ?, ?, ?, ?, ?)
	`,
		post.ID,
		post.UserID,
		post.Title,
		post.Content,
		post.ImagePath,
		post.Privacy,
		post.CreatedAt,
	)

	// if err != nil {
	// 	return 0, err
	// }

	return err
}

func GetAllPosts() ([]models.Post, error) {
	db := sqlite.GetDB()

	rows, err := db.Query(`
		SELECT id, user_id, title, content, image_path, created_at
		FROM posts
		ORDER BY created_at DESC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var posts []models.Post

	for rows.Next() {
		var p models.Post

		err := rows.Scan(
			&p.ID,
			&p.UserID,
			&p.Title,
			&p.Content,
			&p.ImagePath,
			&p.CreatedAt,
		)
		if err != nil {
			return nil, err
		}

		posts = append(posts, p)
	}

	return posts, nil
}

func GetPostsByUser(userID int64) ([]models.Post, error) {
	db := sqlite.GetDB()

	rows, err := db.Query(`
		SELECT id, user_id, title, content, image_path, created_at
		FROM posts
		WHERE user_id = ?
		ORDER BY created_at DESC
	`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var posts []models.Post

	for rows.Next() {
		var p models.Post

		err := rows.Scan(
			&p.ID,
			&p.UserID,
			&p.Title,
			&p.Content,
			&p.ImagePath,
			&p.CreatedAt,
		)
		if err != nil {
			return nil, err
		}

		posts = append(posts, p)
	}

	return posts, nil
}

func CountPostsByUser(userID int64) (int, error) {
	db := sqlite.GetDB()

	var count int
	err := db.QueryRow(`
		SELECT COUNT(*)
		FROM posts
		WHERE user_id = ?
	`, userID).Scan(&count)

	return count, err
}