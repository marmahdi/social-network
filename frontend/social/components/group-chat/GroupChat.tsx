"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./group-chat.module.css";
import EmojiPicker from "@/components/emoji-picker/EmojiPicker";

type Me = {
  id: number;
  first_name: string;
  last_name: string;
};

type GroupMessage = {
  id: string;
  sender_id: number;
  sender_first_name: string;
  sender_last_name: string;
  sender_avatar?: string | null;
  group_id: string;
  content: string;
  created_at: string;
};

type WSGroupChat = {
  type: "chat";
  group_id: string;
  sender_id: number;
  sender_first_name: string;
  sender_last_name: string;
  sender_avatar?: string | null;
  content: string;
  id?: string;
  created_at?: string;
};

interface Props {
  groupId: string;
}

export default function GroupChat({ groupId }: Props) {
  const [me, setMe] = useState<Me | null>(null);
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [input, setInput] = useState("");
  const [wsReady, setWsReady] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const meRef = useRef<Me | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const scrollModeRef = useRef<"instant" | "smooth">("instant");

  useEffect(() => {
    meRef.current = me;
  }, [me]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: scrollModeRef.current });
  }, [messages]);

  useEffect(() => {
    let ws: WebSocket;

    const init = async () => {
      // Fetch current user
      const meRes = await fetch("http://localhost:8080/api/current", {
        credentials: "include",
      });
      if (!meRes.ok) return;
      const meData = await meRes.json();
      const currentUser: Me = {
        id: meData.id,
        first_name: meData.first_name,
        last_name: meData.last_name,
      };
      setMe(currentUser);
      meRef.current = currentUser;

      // Load history
      const histRes = await fetch(
        `http://localhost:8080/api/groups/${groupId}/chat`,
        { credentials: "include" },
      );
      if (histRes.ok) {
        const data = await histRes.json();
        scrollModeRef.current = "instant";
        setMessages(Array.isArray(data) ? data : []);
      }

      // Open WS
      ws = new WebSocket("ws://localhost:8080/ws");
      wsRef.current = ws;

      ws.onopen = () => setWsReady(true);
      ws.onclose = () => setWsReady(false);
      ws.onerror = () => setWsReady(false);

      ws.onmessage = (event) => {
        let msg: { type: string; group_id?: string };
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }

        if (msg.type !== "chat" || msg.group_id !== groupId) return;

        const chat = msg as WSGroupChat;
        scrollModeRef.current = "smooth";
        setMessages((prev) => {
          if (chat.id && prev.some((m) => m.id === chat.id)) return prev;
          return [
            ...prev,
            {
              id: chat.id ?? crypto.randomUUID(),
              sender_id: chat.sender_id,
              sender_first_name: chat.sender_first_name,
              sender_last_name: chat.sender_last_name,
              sender_avatar: chat.sender_avatar,
              group_id: chat.group_id,
              content: chat.content,
              created_at: chat.created_at ?? new Date().toISOString(),
            },
          ];
        });
      };
    };

    init();

    return () => {
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [groupId]);

  const sendMessage = () => {
    const ws = wsRef.current;
    const text = input.trim();
    if (!ws || ws.readyState !== WebSocket.OPEN || !text) return;

    ws.send(
      JSON.stringify({
        type: "chat",
        group_id: groupId,
        content: text,
      }),
    );
    setInput("");
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span>Group Chat</span>
        <small className={wsReady ? styles.connected : styles.disconnected}>
          {wsReady ? "connected" : "disconnected"}
        </small>
      </div>

      <div className={styles.messages}>
        {messages.length === 0 && (
          <small className={styles.empty}>No messages yet. Say hello!</small>
        )}
        {messages.map((m, i) => {
          const mine = me && m.sender_id === me.id;
          return (
            <div
              key={m.id || `${m.created_at}-${i}`}
              className={mine ? `${styles.bubble} ${styles.mine}` : `${styles.bubble} ${styles.theirs}`}
            >
              {!mine && (
                <div className={styles.senderName}>
                  {m.sender_first_name} {m.sender_last_name}
                </div>
              )}
              <div>{m.content}</div>
              <small>{new Date(m.created_at).toLocaleString()}</small>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      <div className={styles.inputRow}>
        <div className={styles.emojiWrap}>
          <button
            type="button"
            className={styles.emojiTrigger}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() => setShowEmoji((v) => !v)}
          >
            😊
          </button>
          {showEmoji && (
            <EmojiPicker
              onSelect={(e) => setInput((v) => v + e)}
              onClose={() => setShowEmoji(false)}
            />
          )}
        </div>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Message the group…"
          className={styles.input}
        />
        <button
          onClick={sendMessage}
          disabled={!wsReady || !input.trim()}
          className={styles.sendButton}
        >
          Send
        </button>
      </div>
    </div>
  );
}
