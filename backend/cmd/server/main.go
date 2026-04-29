package main

import (
	"log"
	"net/http"
	"social-network/pkg/db/sqlite"
	"social-network/pkg/routes"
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
	_, err := sqlite.InitDB("social-network.db")
	if err != nil {
		log.Fatalf("Failed to initialize database: %v", err)
	}

	log.Println("Database is ready 🚀")

	fs := http.FileServer(http.Dir("./uploads"))
	http.Handle("/uploads/", http.StripPrefix("/uploads/", fs))
	
	routes.Routes()

	http.ListenAndServe(":8080", enableCORS(http.DefaultServeMux))
}
