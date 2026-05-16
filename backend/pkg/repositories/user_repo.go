package repositories

import (
	"database/sql"
	"social-network/pkg/db/sqlite"
	"social-network/pkg/models"
	"strconv"
	"strings"
)

func CreateUser(user models.User) (int64, error) {
	db := sqlite.GetDB()

	query := `
	INSERT INTO users (
		email, password_hash, first_name, last_name,
		date_of_birth, avatar_path, nickname, about_me,
		is_public, created_at
	) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`

	result, err := db.Exec(
		query,
		user.Email,
		user.PasswordHash,
		user.FirstName,
		user.LastName,
		user.DateOfBirth,
		user.AvatarPath,
		user.Nickname,
		user.AboutMe,
		user.IsPublic,
		user.CreatedAt,
	)
	if err != nil {
		return 0, err
	}

	id, err := result.LastInsertId()
	if err != nil {
		return 0, err
	}

	return id, nil
}

func GetUserByEmailOrNickname(identifier string) (models.User, error) {
	db := sqlite.GetDB()

	var user models.User

	query := `
	SELECT id, email, password_hash, first_name, last_name,
	       date_of_birth, avatar_path, nickname, about_me,
	       is_public, created_at
	FROM users
	WHERE email = ? OR nickname = ?
	LIMIT 1
	`

	err := db.QueryRow(query, identifier, identifier).Scan(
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
	)

	return user, err
}

func GetUserByID(id int64) (models.User, error) {
	db := sqlite.GetDB()

	var user models.User

	err := db.QueryRow(`
		SELECT id, email, password_hash, first_name, last_name,
		       date_of_birth, avatar_path, nickname, about_me,
		       is_public, created_at
		FROM users
		WHERE id = ?
	`, id).Scan(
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
	)

	return user, err
}

func GetUserByIdentifier(identifier string) (models.User, error) {
	identifier = strings.TrimSpace(identifier)
	if identifier == "" {
		return models.User{}, sql.ErrNoRows
	}

	if id, err := strconv.ParseInt(identifier, 10, 64); err == nil {
		return GetUserByID(id)
	}

	return GetUserByEmailOrNickname(identifier)
}

type UserSummary struct {
	ID         int64
	FirstName  string
	LastName   string
	Nickname   *string
	AvatarPath *string
}

func GetAllUsersBasic(excludeID int64) ([]UserSummary, error) {
	db := sqlite.GetDB()

	rows, err := db.Query(`
		SELECT id, first_name, last_name, nickname, avatar_path
		FROM users
		WHERE id != ?
		ORDER BY first_name COLLATE NOCASE, last_name COLLATE NOCASE
	`, excludeID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var users []UserSummary
	for rows.Next() {
		var u UserSummary
		if err := rows.Scan(&u.ID, &u.FirstName, &u.LastName, &u.Nickname, &u.AvatarPath); err != nil {
			return nil, err
		}
		users = append(users, u)
	}
	return users, nil
}

func UpdateUserPrivacy(userID int64, isPublic bool) error {
	db := sqlite.GetDB()

	_, err := db.Exec(`
		UPDATE users
		SET is_public = ?
		WHERE id = ?
	`, isPublic, userID)

	return err
}