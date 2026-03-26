package main

import (
	"log"
	"social-network/pkg/db/sqlite"
	// "net/http"
	
)

func main(){
	_, err := sqlite.InitDB("social-network.db")
	if err != nil {
		log.Fatalf("Failed to initialize database: %v", err)
	}

	log.Println("Database is ready 🚀")
}