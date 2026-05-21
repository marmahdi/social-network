"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./notificationBell.module.css";

type CurrentUser = {
  id: number;
  first_name: string;
  last_name: string;
  nickname?: string | null;
  avatar_path?: string | null;
};

type NotificationItem = {
  id: string;
  type: string;
  actor?: {
    first_name: string;
    last_name: string;
  } | null;
  actor_id?: string | null;
  actor_name?: string | null;
  reference_id?: string | null;
  reference_type?: string | null;
  is_read: boolean;
  created_at: string;
};

type SocketMessage = {
  type?: string;
  payload?: NotificationItem;
};

function timeLabel(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function NotificationBell() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [backendHost] = useState(() =>
    typeof window === "undefined" ? "localhost" : window.location.hostname,
  );
  const panelRef = useRef<HTMLDivElement | null>(null);
  const socketRef = useRef<WebSocket | null>(null);

  const refreshNotifications = async () => {
    const [notificationsRes, unreadRes] = await Promise.all([
      fetch("/api/notifications", { credentials: "include" }),
      fetch("/api/notifications/unread-count", { credentials: "include" }),
    ]);

    if (notificationsRes.ok) {
      const items = await notificationsRes.json();
      setNotifications(Array.isArray(items) ? items : []);
    }

    if (unreadRes.ok) {
      const data = await unreadRes.json();
      setUnreadCount(data.count || 0);
    }
  };

  useEffect(() => {
    const loadCurrentUser = async () => {
      try {
        const sessionRes = await fetch("/api/session", {
          credentials: "include",
        });

        if (!sessionRes.ok) {
          setLoading(false);
          return;
        }

        const currentRes = await fetch("/api/current", {
          credentials: "include",
        });

        if (!currentRes.ok) {
          setLoading(false);
          return;
        }

        const currentUser = await currentRes.json();
        setUser(currentUser);
        await refreshNotifications();
      } finally {
        setLoading(false);
      }
    };

    loadCurrentUser();
  }, []);

  useEffect(() => {
    if (!user?.id) return;

    const protocol = window.location.protocol === "https:" ? "wss" : "ws";
    const socket = new WebSocket(
      `${protocol}://${backendHost}:8080/ws?user_id=${user.id}`,
    );

    socketRef.current = socket;

    socket.onmessage = (event) => {
      try {
        const message: SocketMessage = JSON.parse(event.data);
        if (message.type !== "notification" || !message.payload) return;

        const incoming = message.payload;
        setNotifications((prev) => [incoming, ...prev]);
        setUnreadCount((prev) => prev + 1);
      } catch {
        // Ignore malformed messages.
      }
    };

    socket.onclose = () => {
      socketRef.current = null;
    };

    return () => {
      socket.close();
      socketRef.current = null;
    };
  }, [backendHost, user?.id]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (!panelRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }

    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isOpen]);

  const markNotificationRead = async (notificationId: string) => {
    const res = await fetch("/api/notifications/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ notification_id: notificationId }),
    });

    if (res.ok) {
      await refreshNotifications();
    }
  };

  const markAllRead = async () => {
    const res = await fetch("/api/notifications/read-all", {
      method: "POST",
      credentials: "include",
    });

    if (res.ok) {
      await refreshNotifications();
    }
  };

  if (loading || !user) return null;

  return (
    <div className={styles.wrapper} ref={panelRef}>
      <button
        className={styles.bellButton}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Open notifications"
      >
        <span className={styles.bellIcon}>◉</span>
        {unreadCount > 0 && <span className={styles.badge}>{unreadCount}</span>}
      </button>

      {isOpen && (
        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <h3>Notifications</h3>
              <p>{unreadCount > 0 ? `${unreadCount} unread` : "All caught up"}</p>
            </div>

            <button className={styles.linkButton} onClick={markAllRead}>
              Mark all read
            </button>
          </div>

          <div className={styles.list}>
            {notifications.length === 0 ? (
              <div className={styles.emptyState}>No notifications yet.</div>
            ) : (
              notifications.map((item) => (
                <button
                  key={item.id}
                  className={`${styles.notificationItem} ${item.is_read ? styles.notificationRead : ""}`}
                  onClick={() => markNotificationRead(item.id)}
                >
                  <div className={styles.dot} />
                  <div className={styles.notificationBody}>
                    <strong>
                      {item.actor_name ||
                        (item.actor
                          ? `${item.actor.first_name} ${item.actor.last_name}`
                          : "Someone")}
                    </strong>
                    <p>
                      {item.type.replaceAll("_", " ")}
                      {" • "}
                      {timeLabel(item.created_at)}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
