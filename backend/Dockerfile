# syntax=docker/dockerfile:1

# ── Build ──────────────────────────────────────────────────────────────────
FROM golang:alpine AS builder

# go-sqlite3 requires CGO (C compiler)
RUN apk add --no-cache gcc musl-dev

WORKDIR /app

# Cache dependency downloads separately from source changes
COPY go.mod go.sum ./
RUN go mod download

COPY . .

RUN CGO_ENABLED=1 GOOS=linux go build -o server ./cmd/server

# ── Runtime ────────────────────────────────────────────────────────────────
FROM alpine:latest AS runner

RUN apk add --no-cache ca-certificates

WORKDIR /app

# Server binary
COPY --from=builder /app/server .

# Migrations must be present at the path the binary expects
COPY --from=builder /app/pkg/db/migrations ./pkg/db/migrations

# Pre-create upload directories so the file server starts cleanly
RUN mkdir -p uploads/avatar uploads/posts uploads/comments

EXPOSE 8080

CMD ["./server"]
