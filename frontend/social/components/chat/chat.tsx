"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./chat.module.css";

type CurrentUser = {
  id: number;
  first_name: string;
  last_name: string;
};

type Contact = {
  id: number;
  first_name: string;
  last_name: string;
  nickname?: string | null;
  avatar_path?: string | null;
  is_online?: boolean;
};

type Message = {
  id?: string;
  sender_id: number;
  recipient_id: number | null;
  content: string | null;
  created_at: string;
};

type WSChat = {
  type: "chat";
  sender_id: number;
  recipient_id: number;
  content: string;
  id?: string;
  created_at?: string;
};

type WSPresence = {
  type: "presence";
  user_id: number;
  online: boolean;
};

type WSIncoming = WSChat | WSPresence | { type: string };

export default function Chat() {
  const router = useRouter();

  const [me, setMe] = useState<CurrentUser | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [activePeer, setActivePeer] = useState<Contact | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [wsReady, setWsReady] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const activePeerRef = useRef<Contact | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    activePeerRef.current = activePeer;
  }, [activePeer]);

  useEffect(() => {
    const init = async () => {
      const meRes = await fetch("http://localhost:8080/api/current", {
        credentials: "include",
      });
      if (!meRes.ok) {
        router.push("/login");
        return;
      }
      const meData = await meRes.json();
      setMe({
        id: meData.id,
        first_name: meData.first_name,
        last_name: meData.last_name,
      });

      const usersRes = await fetch("http://localhost:8080/api/users", {
        credentials: "include",
      });
      if (usersRes.ok) {
        const data = await usersRes.json();
        setContacts(Array.isArray(data) ? data : []);
      }

      const ws = new WebSocket("ws://localhost:8080/ws");
      wsRef.current = ws;

      ws.onopen = () => setWsReady(true);
      ws.onclose = () => setWsReady(false);
      ws.onerror = () => setWsReady(false);

      ws.onmessage = (event) => {
        let msg: WSIncoming;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }

        if (msg.type === "presence") {
          const p = msg as WSPresence;
          setContacts((prev) =>
            prev.map((c) =>
              c.id === p.user_id ? { ...c, is_online: p.online } : c,
            ),
          );
          setActivePeer((prev) =>
            prev && prev.id === p.user_id
              ? { ...prev, is_online: p.online }
              : prev,
          );
          return;
        }

        if (msg.type !== "chat") return;
        const chat = msg as WSChat;

        const peer = activePeerRef.current;
        if (!peer) return;

        const involvesActive =
          (chat.sender_id === peer.id && chat.recipient_id === meData.id) ||
          (chat.sender_id === meData.id && chat.recipient_id === peer.id);

        if (!involvesActive) return;

        setMessages((prev) => {
          if (chat.id && prev.some((p) => p.id === chat.id)) return prev;
          return [
            ...prev,
            {
              id: chat.id,
              sender_id: chat.sender_id,
              recipient_id: chat.recipient_id,
              content: chat.content,
              created_at: chat.created_at || new Date().toISOString(),
            },
          ];
        });
      };

      setLoading(false);
    };

    init();

    return () => {
      wsRef.current?.close();
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const openConversation = async (peer: Contact) => {
    setActivePeer(peer);
    setMessages([]);

    const res = await fetch(
      `http://localhost:8080/api/messages?with=${peer.id}`,
      { credentials: "include" },
    );
    if (!res.ok) return;
    const data = await res.json();
    const history: Message[] = Array.isArray(data) ? data : [];

    setMessages((prev) => {
      const historyIds = new Set(
        history.map((m) => m.id).filter(Boolean) as string[],
      );
      const extras = prev.filter((m) => m.id && !historyIds.has(m.id));
      return [...history, ...extras];
    });
  };

  const sendMessage = () => {
    const ws = wsRef.current;
    const text = input.trim();
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    if (!activePeer || !me || !text) return;

    const payload: WSChat = {
      type: "chat",
      sender_id: me.id,
      recipient_id: activePeer.id,
      content: text,
    };
    ws.send(JSON.stringify(payload));
    setInput("");
  };

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  if (loading) return <p className={styles.loading}>Loading...</p>;

  return (
    <div className={styles.container}>
      {/* SIDEBAR */}
      <div className={styles.sidebar}>
        <h3 className={styles.sidebarTitle}>Users</h3>

        <div className={styles.contactList}>
          {contacts.length === 0 && (
            <small className={styles.empty}>No other users yet.</small>
          )}
          {contacts.map((c) => {
            const active = activePeer?.id === c.id;
            const className = active
              ? `${styles.contact} ${styles.contactActive}`
              : styles.contact;
            return (
              <button
                key={c.id}
                onClick={() => openConversation(c)}
                className={className}
              >
                <div className={styles.avatarWrap}>
                  {c.avatar_path ? (
                    <img
                      src={`http://localhost:8080/${c.avatar_path}`}
                      className={styles.avatar}
                    />
                  ) : (
                    <div className={styles.avatarFallback}>
                      {c.first_name?.[0]}
                      {c.last_name?.[0]}
                    </div>
                  )}
                  <span
                    className={
                      c.is_online ? styles.dotOnline : styles.dotOffline
                    }
                  />
                </div>
                <div className={styles.contactName}>
                  <span>
                    {c.first_name} {c.last_name}
                  </span>
                  {c.nickname ? (
                    <small>@{c.nickname}</small>
                  ) : (
                    <small>{c.is_online ? "online" : "offline"}</small>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* CONVERSATION */}
      <div className={styles.conversation}>
        <div className={styles.conversationHeader}>
          <span className={styles.peerName}>
            {activePeer ? (
              <>
                {activePeer.first_name} {activePeer.last_name}
                <small
                  className={
                    activePeer.is_online
                      ? styles.peerStatusOnline
                      : styles.peerStatusOffline
                  }
                >
                  {activePeer.is_online ? "● online" : "○ offline"}
                </small>
              </>
            ) : (
              "Select a conversation"
            )}
          </span>
          <small
            className={
              wsReady ? styles.statusConnected : styles.statusDisconnected
            }
          >
            {wsReady ? "connected" : "disconnected"}
          </small>
        </div>

        <div className={styles.messages}>
          {activePeer && messages.length === 0 && (
            <small className={styles.empty}>No messages yet.</small>
          )}
          {messages.map((m, i) => {
            const mine = me && m.sender_id === me.id;
            const className = mine
              ? `${styles.bubble} ${styles.bubbleMine}`
              : `${styles.bubble} ${styles.bubbleTheirs}`;
            return (
              <div key={m.id || `${m.created_at}-${i}`} className={className}>
                <div>{m.content}</div>
                <small>{new Date(m.created_at).toLocaleString()}</small>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        {activePeer && (
          <div className={styles.inputRow}>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onInputKeyDown}
              placeholder="Type a message…"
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
        )}
      </div>
    </div>
  );
}
