"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import styles from "./chat-nav-badge.module.css";

type WSChatMsg = {
  type: string;
  sender_id?: number;
  recipient_id?: number;
  group_id?: string;
};

export default function ChatNavBadge() {
  const pathname = usePathname();
  const [count, setCount] = useState(0);
  const meIdRef = useRef<number | null>(null);
  const pathnameRef = useRef(pathname);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  const fetchCount = async () => {
    try {
      const res = await fetch(
        "http://localhost:8080/api/messages/unread-count",
        { credentials: "include" },
      );
      if (!res.ok) return;
      const data = await res.json();
      setCount(data.count || 0);
    } catch {
      // ignore network errors
    }
  };

  // Authoritative refresh from the server on mount and whenever the route
  // changes (e.g. after reading messages in /chat and navigating away).
  useEffect(() => {
    fetchCount();
  }, [pathname]);

  // Live updates: bump the count when a DM arrives while away from /chat.
  useEffect(() => {
    let ws: WebSocket | null = null;

    const init = async () => {
      const meRes = await fetch("http://localhost:8080/api/current", {
        credentials: "include",
      });
      if (!meRes.ok) return;
      const me = await meRes.json();
      meIdRef.current = me.id;

      ws = new WebSocket("ws://localhost:8080/ws");
      ws.onmessage = (event) => {
        let msg: WSChatMsg;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }

        if (msg.type !== "chat" || msg.group_id) return;

        const myId = meIdRef.current;
        if (myId == null) return;

        // A direct message addressed to me from someone else
        if (msg.recipient_id === myId && msg.sender_id !== myId) {
          // The /chat page manages its own read state; just refresh there.
          if (pathnameRef.current.startsWith("/chat")) {
            fetchCount();
          } else {
            setCount((c) => c + 1);
          }
        }
      };
    };

    init();

    return () => {
      ws?.close();
    };
  }, []);

  if (count <= 0) return null;

  return <span className={styles.badge}>{count > 99 ? "99+" : count}</span>;
}
