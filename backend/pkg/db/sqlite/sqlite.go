package sqlite

import (
	"database/sql"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"runtime"
	"strings"

	"github.com/golang-migrate/migrate/v4"
	"github.com/golang-migrate/migrate/v4/database/sqlite3"
	_ "github.com/golang-migrate/migrate/v4/source/file"
	_ "github.com/mattn/go-sqlite3"
)

var DB *sql.DB

func GetDB() *sql.DB {
	return DB
}

func InitDB(dbPath string) (*sql.DB, error) {
	var err error
	DB, err = sql.Open("sqlite3", dbPath)
	if err != nil {
		return nil, fmt.Errorf("error opening database: %w", err)
	}

	if err = DB.Ping(); err != nil {
		return nil, fmt.Errorf("error connecting to database: %w", err)
	}

	if _, err := DB.Exec("PRAGMA foreign_keys = ON"); err != nil {
		return nil, fmt.Errorf("failed to enable foreign keys: %w", err)
	}

	if err = runMigrations(DB); err != nil {
		return nil, fmt.Errorf("error running migrations: %w", err)
	}

	log.Println("Database initialised successfully")
	return DB, nil
}

func runMigrations(db *sql.DB) error {
	driver, err := sqlite3.WithInstance(db, &sqlite3.Config{})
	if err != nil {
		return fmt.Errorf("error creating migration driver: %w", err)
	}

	// MIGRATIONS_PATH env var takes priority (used in Docker).
	// Falls back to path relative to this source file for local dev.
	path := os.Getenv("MIGRATIONS_PATH")
	if path == "" {
		_, currentFile, _, ok := runtime.Caller(0)
		if !ok {
			return fmt.Errorf("failed to determine migrations path")
		}
		path, err = filepath.Abs(filepath.Join(filepath.Dir(currentFile), "..", "migrations", "sqlite"))
		if err != nil {
			return fmt.Errorf("failed to get absolute path: %w", err)
		}
	}

	path = filepath.ToSlash(path)
	path = strings.ReplaceAll(path, " ", "%20")

	m, err := migrate.NewWithDatabaseInstance(
		"file://"+path,
		"sqlite3",
		driver,
	)
	if err != nil {
		return fmt.Errorf("error creating migrate instance: %w", err)
	}

	if err = m.Up(); err != nil && err != migrate.ErrNoChange {
		return fmt.Errorf("error running migrations: %w", err)
	}

	log.Println("Migrations applied successfully")
	return nil
}
