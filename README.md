# Social Network

A Facebook-like social network built with Go, Next.js, and SQLite.

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Running with Docker](#running-with-docker)
  - [Running Locally](#running-locally)
- [Database](#database)
  - [Structure](#structure)
  - [How Migrations Work](#how-migrations-work)
  - [Migration Order](#migration-order)
  - [Adding a New Migration](#adding-a-new-migration)
  - [Rolling Back](#rolling-back)
- [Backend](#backend)
  - [Architecture](#architecture)
  - [API Routes](#api-routes)
  - [Authentication](#authentication)
  - [WebSockets](#websockets)
- [Frontend](#frontend)
  - [Pages](#pages)
  - [Environment Variables](#environment-variables)
- [Features In Detail](#features-in-detail)
  - [Authentication](#authentication-1)
  - [Followers](#followers)
  - [Profile](#profile)
  - [Posts](#posts)
  - [Groups](#groups)
  - [Chat](#chat)
  - [Notifications](#notifications)
- [Docker](#docker)
  - [Backend Container](#backend-container)
  - [Frontend Container](#frontend-container)

---

## Overview

A full-stack social network application that allows users to register, connect with others, create posts, join groups, chat in real time, and receive notifications.

---

## Features

- User registration and login with session-based authentication
- Public and private user profiles
- Follow / unfollow system with follow requests
- Posts with public, almost private, and private visibility
- Comments on posts
- Groups with invitations, join requests, and events
- Real-time private messaging and group chat via WebSockets
- Emoji support in chat
- Notification system for follow requests, group invites, and events

---

## Tech Stack

| Layer     | Technology          |
|-----------|---------------------|
| Backend   | Go                  |
| Frontend  | Next.js             |
| Database  | SQLite              |
| Real-time | WebSockets (Gorilla)|
| Migrations| golang-migrate      |
| Auth      | Sessions & Cookies  |
| Container | Docker              |

---

## Project Structure
```
social-network/
├── backend/
│   ├── cmd/
│   ├── pkg/
│   │   ├── db/
│   │   │   ├── migrations/
│   │   │   │   └── sqlite/
│   │   │   └── sqlite/
│   │   │       └── sqlite.go
│   │   ├── handlers/
│   │   ├── models/
│   │   ├── repositories/
│   │   ├── routes/
│   │   └── ws/
│   ├── go.mod
│   ├── go.sum
│   └── server.go
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   └── lib/
│   ├── package.json
│   └── next.config.js
├── docker-compose.yml
└── README.md
```

---

## Getting Started

### Prerequisites

- Go 1.21+
- Node.js 18+
- Docker and Docker Compose
- gcc (required for go-sqlite3)

### Installation
```bash
git clone https://learn.reboot01.com/git/mohkadhem/social-network.git
cd social-network
```

### Running with Docker
```bash
docker-compose up --build
```

The app will be available at:
- Frontend: 
- Backend: 

### Running Locally

**Backend:**
```bash
cd backend
go run server.go
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

---

## Database

This project uses **SQLite** as its database, managed via **golang-migrate** for automatic schema versioning and migrations.

### Structure
```
backend/pkg/db/
├── migrations/
│   └── sqlite/
│       ├── 000001_create_users_table.up.sql
│       ├── 000001_create_users_table.down.sql
│       ├── 000002_create_sessions_table.up.sql
│       ├── 000002_create_sessions_table.down.sql
│       └── ... (one pair per table)
└── sqlite/
    └── sqlite.go
```

### How Migrations Work

Migrations are versioned SQL files that define the database schema. Each migration has two files:
- `.up.sql` — creates or modifies a table
- `.down.sql` — rolls back the change

Migrations run **automatically** when the server starts. golang-migrate tracks which migrations have already been applied in a `schema_migrations` table inside the database, so only new migrations are ever executed.

The database file (`social-network.db`) is created automatically on first run if it does not exist.

### Migration Order

Migrations are applied in numerical order. The order is important due to foreign key dependencies:

1. users
2. sessions
3. follows
4. groups
5. group_members
6. posts
7. post_privacy_targets
8. comments
9. group_events
10. event_responses
11. messages
12. notifications

### Adding a New Migration

To add a new table or modify the schema, create a new numbered migration file pair in `backend/pkg/db/migrations/sqlite/`:
```
000014_create_likes_table.up.sql
000014_create_likes_table.down.sql
```

The migration will be applied automatically the next time the server starts.

### Rolling Back

To roll back the most recent migration, you can use the golang-migrate CLI:
```bash
migrate -path backend/pkg/db/migrations/sqlite -database "sqlite3://social-network.db" down 1
```

The `1` means roll back one step. Increase the number to roll back multiple migrations.

---

## Backend

### Architecture

The backend follows a layered architecture:
- **Handlers** — receive HTTP requests and send responses
- **Repositories** — handle all database queries
- **Models** — define the data structures
- **Routes** — map URLs to handlers
- **WS** — manage WebSocket connections

### API Routes

_(to be filled in as routes are built)_

### Authentication

Authentication is handled via sessions and cookies. On login, a session is created and stored in the database. A cookie containing the session token is sent to the client and validated on every protected request.

### WebSockets

WebSockets are used for real-time features including private chat, group chat, and live notifications. The Gorilla WebSocket library is used to manage connections.

---

## Frontend

### Pages

| Route              | Description                  |
|--------------------|------------------------------|
| `/`                | Home feed                    |
| `/login`           | Login page                   |
| `/register`        | Registration page            |
| `/profile/[id]`    | User profile page            |
| `/groups`          | Browse all groups            |
| `/groups/[id]`     | Group detail page            |
| `/chat`            | Private messages             |
| `/notifications`   | Notifications page           |

### Environment Variables

Create a `.env.local` file in the frontend directory:
```
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_WS_URL=ws://localhost:8080
```

---

## Features In Detail

### Authentication
- Register with email, password, name, date of birth, and optional avatar/nickname/about me
- Login with email and password
- Sessions persist until the user logs out
- Passwords are hashed with bcrypt

### Followers
- Send follow requests to other users
- Private profiles require the recipient to accept or decline
- Public profiles auto-accept follow requests
- Users can unfollow at any time

### Profile
- Displays user info, posts, followers, and following
- Toggle between public and private profile
- Private profiles are only visible to followers

### Posts
- Create posts with optional images (JPEG, PNG, GIF)
- Three privacy levels: public, almost private, private
- Comment on posts with optional images

### Groups
- Create groups with a title and description
- Invite members or accept join requests
- Group-only posts and comments
- Create events with RSVP options (going / not going)

### Chat
- Real-time private messaging via WebSockets
- Group chat rooms for group members
- Emoji support

### Notifications
- Follow requests (private profiles)
- Group invitations
- Group join requests (for group creators)
- New group events (for group members)
- Displayed on every page, separate from chat messages

---

## Docker

### Backend Container

Runs the Go server and handles all API requests and WebSocket connections.
```dockerfile
# built from backend/Dockerfile
# exposes port 8080
```

### Frontend Container

Serves the Next.js application to the browser.
```dockerfile
# built from frontend/Dockerfile
# exposes port 3000
```

Both containers are orchestrated via `docker-compose.yml`.

---
