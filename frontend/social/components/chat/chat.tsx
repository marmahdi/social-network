"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./chat.module.css";
import EmojiPicker from "@/components/emoji-picker/EmojiPicker";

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
  group_id?: string;
  content: string;
  id?: string;
  created_at?: string;
};

type WSPresence = {
  type: "presence";
  user_id: number;
  online: boolean;
};

type WSTyping = {
  type: "typing";
  sender_id: number;
  recipient_id?: number;
  group_id?: string;
};

type WSIncoming =
  | WSChat
  | WSPresence
  | WSNewUser
  | WSTyping
  | { type: string };

type WSNewUser = {
  type: "new_user";
  id: number;
  first_name: string;
  last_name: string;
  nickname?: string | null;
  avatar_path?: string | null;
};

type ChatOverviewItem = {
  user_id: number;
  last_message: string;
  unread: number;
};

async function fetchOverview(): Promise<ChatOverviewItem[]> {
  const res = await fetch("http://localhost:8080/api/messages/overview", {
    credentials: "include",
  });
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

async function fetchUsers(): Promise<Contact[]> {
  const res = await fetch("http://localhost:8080/api/users", {
    credentials: "include",
  });
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

export default function Chat() {
  const router = useRouter();

  const [me, setMe] = useState<CurrentUser | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [activePeer, setActivePeer] = useState<Contact | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [wsReady, setWsReady] = useState(false);
  const [unread, setUnread] = useState<Record<number, number>>({});
  // tracks when each contact last sent/received a message so we can sort them
  const [lastActivity, setLastActivity] = useState<Record<number, number>>({});
  const [showEmoji, setShowEmoji] = useState(false);
  const [peerTyping, setPeerTyping] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const activePeerRef = useRef<Contact | null>(null);
  const meRef = useRef<CurrentUser | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const scrollModeRef = useRef<"instant" | "smooth">("instant");
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSentRef = useRef(0);

  useEffect(() => {
    activePeerRef.current = activePeer;
  }, [activePeer]);

  useEffect(() => {
    meRef.current = me;
  }, [me]);

  // Scroll to bottom whenever messages change, using the mode set by the caller
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: scrollModeRef.current,
    });
  }, [messages]);

  // Initial load: fetch current user + contacts + open WS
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
      const currentUser: CurrentUser = {
        id: meData.id,
        first_name: meData.first_name,
        last_name: meData.last_name,
      };
      setMe(currentUser);
      meRef.current = currentUser;

      const initial = await fetchUsers();
      setContacts(initial);

      // Seed ordering + unread badges from the server so they survive reloads
      // and reflect messages received while this page was closed.
      const overview = await fetchOverview();
      const activityInit: Record<number, number> = {};
      const unreadInit: Record<number, number> = {};
      for (const o of overview) {
        const t = new Date(o.last_message).getTime();
        if (!Number.isNaN(t)) activityInit[o.user_id] = t;
        if (o.unread > 0) unreadInit[o.user_id] = o.unread;
      }
      setLastActivity(activityInit);
      setUnread(unreadInit);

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

        // New user registered → add to contact list instantly
        if (msg.type === "new_user") {
          const u = msg as WSNewUser;
          setContacts((prev) => {
            if (prev.some((c) => c.id === u.id)) return prev;
            return [
              ...prev,
              {
                id: u.id,
                first_name: u.first_name,
                last_name: u.last_name,
                nickname: u.nickname,
                avatar_path: u.avatar_path,
                is_online: false,
              },
            ];
          });
          return;
        }

        // Presence update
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

        // Typing indicator from the peer in the active conversation
        if (msg.type === "typing") {
          const t = msg as WSTyping;
          if (t.group_id) return; // group typing handled elsewhere
          const peer = activePeerRef.current;
          if (!peer || t.sender_id !== peer.id) return;

          setPeerTyping(true);
          if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
          typingTimeoutRef.current = setTimeout(() => {
            setPeerTyping(false);
          }, 3000);
          return;
        }

        if (msg.type !== "chat") return;
        const chat = msg as WSChat;
        // ignore group messages — handled by GroupChat component
        if (chat.group_id) return;
        const peer = activePeerRef.current;
        const currentMe = meRef.current;
        if (!currentMe) return;

        // A real message from the peer means they're no longer typing
        if (chat.sender_id !== currentMe.id) {
          if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
          setPeerTyping(false);
        }

        const involvesActive =
          peer &&
          ((chat.sender_id === peer.id &&
            chat.recipient_id === currentMe.id) ||
            (chat.sender_id === currentMe.id &&
              chat.recipient_id === peer.id));

        // Bubble the contact to the top
        const otherId =
          chat.sender_id === currentMe.id
            ? chat.recipient_id
            : chat.sender_id;
        setLastActivity((prev) => ({ ...prev, [otherId]: Date.now() }));

        if (involvesActive) {
          // Add to current conversation with smooth scroll
          scrollModeRef.current = "smooth";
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

          // Viewing this conversation → mark the incoming message read on the server
          if (chat.sender_id !== currentMe.id) {
            markConversationRead(chat.sender_id);
          }
        } else if (chat.sender_id !== currentMe.id) {
          setUnread((prev) => ({
            ...prev,
            [chat.sender_id]: (prev[chat.sender_id] ?? 0) + 1,
          }));
        }
      };

      setLoading(false);
    };

    init();

    return () => {
      wsRef.current?.close();
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, []);

  // Tell the server a conversation has been read (clears persisted unread)
  const markConversationRead = (peerId: number) => {
    fetch("http://localhost:8080/api/messages/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ with: peerId }),
    }).catch(() => {});
  };

  // Throttled "I'm typing" signal — at most once every 2s. The receiver
  // auto-clears after 3s of silence, so no explicit "stopped" event is needed.
  const notifyTyping = () => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || !activePeer) return;

    const now = Date.now();
    if (now - lastTypingSentRef.current < 2000) return;
    lastTypingSentRef.current = now;

    ws.send(
      JSON.stringify({ type: "typing", recipient_id: activePeer.id }),
    );
  };

  const openConversation = async (peer: Contact) => {
    setActivePeer(peer);
    setMessages([]);
    setPeerTyping(false);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    lastTypingSentRef.current = 0;

    // Clear unread badge for this contact (locally + on the server)
    setUnread((prev) => {
      const next = { ...prev };
      delete next[peer.id];
      return next;
    });
    markConversationRead(peer.id);

    const res = await fetch(
      `http://localhost:8080/api/messages?with=${peer.id}`,
      { credentials: "include" },
    );
    if (!res.ok) return;
    const data = await res.json();
    const history: Message[] = Array.isArray(data) ? data : [];

    // Use instant scroll so history lands at bottom immediately
    scrollModeRef.current = "instant";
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

  // Sort
  const sortedContacts = [...contacts].sort((a, b) => {
    const aTime = lastActivity[a.id] ?? 0;
    const bTime = lastActivity[b.id] ?? 0;
    if (bTime !== aTime) return bTime - aTime;
    return `${a.first_name} ${a.last_name}`.localeCompare(
      `${b.first_name} ${b.last_name}`,
    );
  });

  return (
    <div className={styles.container}>
      {/* SIDEBAR */}
      <div className={styles.sidebar}>
        <h3 className={styles.sidebarTitle}>Users</h3>

        <div className={styles.contactList}>
          {sortedContacts.length === 0 && (
            <small className={styles.empty}>No other users yet.</small>
          )}
          {sortedContacts.map((c) => {
            const active = activePeer?.id === c.id;
            const badge = unread[c.id] ?? 0;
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
                {badge > 0 && (
                  <span className={styles.unreadBadge}>
                    {badge > 99 ? "99+" : badge}
                  </span>
                )}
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

        {activePeer && peerTyping && (
          <div className={styles.typingIndicator}>
            {activePeer.first_name} is typing
            <span className={styles.typingDots}>
              <span>.</span>
              <span>.</span>
              <span>.</span>
            </span>
          </div>
        )}

        {activePeer && (
          <div className={styles.inputRow}>
            <div className={styles.emojiWrap}>
              <button
                type="button"
                className={styles.emojiTrigger}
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
              onChange={(e) => {
                setInput(e.target.value);
                notifyTyping();
              }}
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
