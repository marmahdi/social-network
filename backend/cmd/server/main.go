package main

import (
	"log"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"social-network/pkg/db/sqlite"
	"social-network/pkg/routes"
	"social-network/pkg/ws"
)

func enableCORS(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "http://localhost:3000")
		w.Header().Set("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		w.Header().Set("Access-Control-Allow-Credentials", "true")

		if r.Method == "OPTIONS" {
			return
		}

		next.ServeHTTP(w, r)
	})
}

func main() {
	_, currentFile, _, ok := runtime.Caller(0)
	if !ok {
		log.Fatal("Failed to determine server path")
	}

	dbPath, err := filepath.Abs(filepath.Join(filepath.Dir(currentFile), "..", "..", "social-network.db"))
	if err != nil {
		log.Fatalf("Failed to resolve database path: %v", err)
	}

	log.Printf("Using database file: %s\n", dbPath)

	_, err = sqlite.InitDB(dbPath)
	if err != nil {
		log.Fatalf("Failed to initialize database: %v", err)
	}

	log.Println("Database is ready 🚀")

	// Initialize WebSocket hub
	hub := ws.NewHub()
	go hub.Run()
	log.Println("WebSocket hub initialized 🔌")

	fs := http.FileServer(http.Dir("./uploads"))
	http.Handle("/uploads/", http.StripPrefix("/uploads/", fs))

	routes.Routes(hub)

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
