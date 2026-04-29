package repositories

import (
	"database/sql"
	"social-network/pkg/db/sqlite"
	"social-network/pkg/models"
)

func CreateSession(session models.Session) error {
	db := sqlite.GetDB()

	query := `
	INSERT INTO sessions (id, user_id, token, expires_at, created_at)
	VALUES (?, ?, ?, ?, ?)
	`

	_, err := db.Exec(
		query,
		session.ID,
		session.UserID,
		session.Token,
		session.ExpiresAt,
		session.CreatedAt,
	)

	return err
}

func GetSessionByToken(token string) (models.Session, error) {
	db := sqlite.GetDB()

	var session models.Session

	query := `
	SELECT id, user_id, token, expires_at, created_at
	FROM sessions
	WHERE token = ?
	LIMIT 1
	`

	err := db.QueryRow(query, token).Scan(
		&session.ID,
		&session.UserID,
		&session.Token,
		&session.ExpiresAt,
		&session.CreatedAt,
	)

	if err != nil {
		if err == sql.ErrNoRows {
			return session, err
		}
		return session, err
	}

	return session, nil
}

func DeleteSessionByToken(token string) error {
	db := sqlite.GetDB()

	_, err := db.Exec(`
		DELETE FROM sessions WHERE token = ?
	`, token)

	return err
}

func DeleteExpiredSessions() error {
	db := sqlite.GetDB()

	_, err := db.Exec(`
		DELETE FROM sessions
		WHERE expires_at < CURRENT_TIMESTAMP
	`)

	return err
}