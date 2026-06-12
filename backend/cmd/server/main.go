package main

import (
	"log"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"social-network/pkg/db/sqlite"
	"social-network/pkg/handlers"
	"social-network/pkg/routes"
)

func enableCORS(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "http://localhost:3000")
		w.Header().Set("Access-Control-Allow-Methods", "POST, GET, PUT, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		w.Header().Set("Access-Control-Allow-Credentials", "true")

		if r.Method == "OPTIONS" {
			return
		}

		next.ServeHTTP(w, r)
	})
}

func main() {
	// DB_PATH env var takes priority (used in Docker).
	// Falls back to path relative to this source file for local dev.
	dbPath := os.Getenv("DB_PATH")
	if dbPath == "" {
		_, currentFile, _, ok := runtime.Caller(0)
		if !ok {
			log.Fatal("Failed to determine server path")
		}
		var err error
		dbPath, err = filepath.Abs(filepath.Join(filepath.Dir(currentFile), "..", "..", "social-network.db"))
		if err != nil {
			log.Fatalf("Failed to resolve database path: %v", err)
		}
	}

	log.Printf("Using database file: %s\n", dbPath)

	_, err := sqlite.InitDB(dbPath)
	if err != nil {
		log.Fatalf("Failed to initialize database: %v", err)
	}

	log.Println("Database is ready 🚀")

	handlers.InitHub()
	log.Println("WebSocket hub initialized 🔌")

	fs := http.FileServer(http.Dir("./uploads"))
	http.Handle("/uploads/", http.StripPrefix("/uploads/", fs))

	routes.Routes(handlers.GlobalHub)

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	addr := ":" + port
	log.Printf("🚀 Starting server on http://localhost:%s\n", port)

	err = http.ListenAndServe(addr, enableCORS(http.DefaultServeMux))
	if err != nil {
		log.Fatalf("❌ Server failed to start on %s: %v\n", addr, err)
	}
}
