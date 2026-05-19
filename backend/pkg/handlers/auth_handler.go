package handlers

import (
	"encoding/json"
	"io"
	"log"
	"net/http"
	"os"
	"regexp"
	"strings"
	"time"

	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"

	"social-network/pkg/models"
	"social-network/pkg/repositories"
)

// var errors = make(map[string]string)

func RegisterHandler(w http.ResponseWriter, r *http.Request) {
	log.Println("📝 RegisterHandler called")

	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	errors := make(map[string]string)

	// ✅ Parse multipart form (for avatar + fields)
	err := r.ParseMultipartForm(10 << 20) // 10MB
	if err != nil {
		http.Error(w, "Cannot parse form", http.StatusBadRequest)
		return
	}

	// ✅ Extract fields
	email := r.FormValue("email")
	password := r.FormValue("password")
	firstName := r.FormValue("first_name")
	lastName := r.FormValue("last_name")
	dobStr := r.FormValue("date_of_birth")
	nickname := r.FormValue("nickname")
	aboutMe := r.FormValue("about_me")

	email = strings.TrimSpace(strings.ToLower(email))
	firstName = strings.TrimSpace(firstName)
	lastName = strings.TrimSpace(lastName)
	nickname = strings.TrimSpace(nickname)

	// Email
	if email == "" {
		errors["email"] = "Email is required"
	} else {
		if len(email) > 20 {
			errors["email"] = "Must be at most 20 characters"
		} else {
			emailRegex := regexp.MustCompile(`^[^\s@]+@[^\s@]+\.[^\s@]+$`)
			if !emailRegex.MatchString(email) {
				errors["email"] = "Invalid email format"
			}
		}
	}

	hasNumber := regexp.MustCompile(`[0-9]`).MatchString(password)
	// Password
	if password == "" {
		errors["password"] = "Password is required"
	} else {
		if len(password) < 6 {
			errors["password"] = "Must be at least 6 characters"
		} else if !hasNumber {
			errors["password"] = "Must contain at least one number"
		}
	}

	// First name
	if firstName == "" {
		errors["first_name"] = "First name is required"
	} else if len(firstName) > 20 {
		errors["first_name"] = "Must be at most 20 characters"
	}

	// Last name
	if lastName == "" {
		errors["last_name"] = "Last name is required"
	} else if len(lastName) > 20 {
		errors["last_name"] = "Must be at most 20 characters"
	}

	// Nickname (optional)
	if nickname != "" && len(nickname) > 20 {
		errors["nickname"] = "Must be at most 20 characters"
	}

	// ✅ Parse date
	dob, err := time.Parse("2006-01-02", dobStr)
	if err != nil {
		errors["date_of_birth"] = "Invalid date format"
	}

	if dob.After(time.Now()) {
		errors["date_of_birth"] = "Date of birth cannot be in the future"
	}

	if len(errors) > 0 {
		log.Printf("⚠️ Registration validation failed: %+v\n", errors)
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]interface{}{
			"errors": errors,
		})
		return
	}

	// 🔐 Hash password
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		http.Error(w, "Failed to hash password", http.StatusInternalServerError)
		return
	}

	// 📸 Handle avatar (optional)
	var avatarPath *string
	file, handler, err := r.FormFile("avatar")
	if err == nil {
		defer file.Close()

		// create uploads dir if not exists
		os.MkdirAll("uploads/avatar", os.ModePerm)

		filename := uuid.New().String() + "_" + handler.Filename
		path := "uploads/avatar/" + filename

		dst, err := os.Create(path)
		if err == nil {
			defer dst.Close()
			io.Copy(dst, file)
			avatarPath = &path
		}
	}

	// 🧠 Optional fields handling
	var nickPtr *string
	if nickname != "" {
		nickPtr = &nickname
	}

	var aboutPtr *string
	if aboutMe != "" {
		aboutPtr = &aboutMe
	}

	// 🧱 Build user model
	user := models.User{
		Email:        email,
		PasswordHash: string(hashedPassword),
		FirstName:    firstName,
		LastName:     lastName,
		DateOfBirth:  dob,
		AvatarPath:   avatarPath,
		Nickname:     nickPtr,
		AboutMe:      aboutPtr,
		IsPublic:     true,
		CreatedAt:    time.Now(),
	}

	// 💾 Save to DB
	newUserID, err := repositories.CreateUser(user)
	if err != nil {
		if strings.Contains(err.Error(), "UNIQUE constraint failed") {
			log.Printf("❌ Registration conflict for email=%s nickname=%v: %v\n", email, nickPtr, err)
			http.Error(w, "User already exists", http.StatusConflict)
			return
		}

		log.Println("DB ERROR:", err)
		http.Error(w, "Failed to save user", http.StatusInternalServerError)
		return
	}

	log.Printf("✅ User created successfully: email=%s\n", email)

	// 📡 Notify all connected clients about the new user
	if GlobalHub != nil {
		type NewUserEvent struct {
			Type       string  `json:"type"`
			ID         int64   `json:"id"`
			FirstName  string  `json:"first_name"`
			LastName   string  `json:"last_name"`
			Nickname   *string `json:"nickname,omitempty"`
			AvatarPath *string `json:"avatar_path,omitempty"`
		}
		event := NewUserEvent{
			Type:       "new_user",
			ID:         newUserID,
			FirstName:  firstName,
			LastName:   lastName,
			Nickname:   nickPtr,
			AvatarPath: avatarPath,
		}
		if data, err := json.Marshal(event); err == nil {
			GlobalHub.BroadcastToAll(data)
		}
	}

	// ✅ Response
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(map[string]string{
		"message": "User created",
	})

	// json.NewEncoder(w).Encode(map[string]string{
	// 	"error": "Failed to save user",
	// })
}

func LoginHandler(w http.ResponseWriter, r *http.Request) {
	log.Println("📝 LoginHandler called")

	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var req struct {
		Identifier string `json:"identifier"` // email OR nickname
		Password   string `json:"password"`
	}

	err := json.NewDecoder(r.Body).Decode(&req)
	if err != nil {
		log.Printf("❌ Failed to decode request: %v\n", err)
		http.Error(w, "Invalid request", http.StatusBadRequest)
		return
	}

	identifier := strings.TrimSpace(req.Identifier)
	password := strings.TrimSpace(req.Password)

	log.Printf("🔐 Login attempt with identifier: %s\n", identifier)

	// ✅ validation
	if identifier == "" || password == "" {
		log.Println("⚠️ Missing identifier or password")
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{
			"error": "All fields are required",
		})
		return
	}

	// 🔍 find user (by email OR nickname)
	user, err := repositories.GetUserByEmailOrNickname(identifier)
	if err != nil {
		log.Printf("❌ User not found: %s, error: %v\n", identifier, err)
		w.WriteHeader(http.StatusUnauthorized)
		json.NewEncoder(w).Encode(map[string]string{
			"error": "Invalid credentials",
		})
		return
	}

	log.Printf("✅ User found: %s (ID: %d)\n", user.Email, user.ID)

	// 🔐 compare password
	err = bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(password))
	if err != nil {
		log.Printf("❌ Password mismatch for user: %s\n", identifier)
		w.WriteHeader(http.StatusUnauthorized)
		json.NewEncoder(w).Encode(map[string]string{
			"error": "Invalid credentials",
		})
		return
	}

	log.Println("✅ Password verified successfully")

	// 🎟️ create session
	token := uuid.New().String()
	expires := time.Now().Add(24 * time.Hour)

	session := models.Session{
		ID:        uuid.New().String(),
		UserID:    user.ID,
		Token:     token,
		ExpiresAt: &expires,
		CreatedAt: time.Now(),
	}

	err = repositories.CreateSession(session)
	if err != nil {
		log.Printf("❌ Failed to create session: %v\n", err)
		http.Error(w, "Failed to create session", http.StatusInternalServerError)
		return
	}

	log.Printf("✅ Session created: %s\n", session.ID)

	// 🍪 set cookie
	secureCookie := true
	sameSite := http.SameSiteNoneMode
	if strings.Contains(strings.ToLower(r.Host), "localhost") || strings.Contains(strings.ToLower(r.Host), "127.0.0.1") {
		secureCookie = false
		sameSite = http.SameSiteLaxMode
	}

	http.SetCookie(w, &http.Cookie{
		Name:     "session_token",
		Value:    token,
		Expires:  expires,
		HttpOnly: true,
		Path:     "/",

		SameSite: sameSite,
		Secure:   secureCookie,
	})

	log.Printf("🍪 Session cookie set for user: %s\n", user.Email)

	// ✅ success response
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{
		"message": "Login successful",
	})

	log.Printf("🎉 Login successful for user: %s\n", user.Email)

}

func LogoutHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	cookie, err := r.Cookie("session_token")
	if err != nil {
		http.Error(w, "No session found", http.StatusUnauthorized)
		return
	}

	// delete session from DB
	err = repositories.DeleteSessionByToken(cookie.Value)
	if err != nil {
		http.Error(w, "Failed to logout", http.StatusInternalServerError)
		return
	}

	// clear cookie
	http.SetCookie(w, &http.Cookie{
		Name:     "session_token",
		Value:    "",
		Path:     "/",
		MaxAge:   -1,
		HttpOnly: true,
	})

	w.WriteHeader(http.StatusOK)
	w.Write([]byte(`{"message":"logged out"}`))
}
