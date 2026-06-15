"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  CalendarDays,
  CalendarPlus,
  LogOut,
  MessageCircle,
  Settings,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import styles from "../groups.module.css";
import GroupChat from "@/components/group-chat/GroupChat";

type Group = {
  id: string;
  creator_id: number;
  title?: string | null;
  description?: string | null;
  creator_first_name: string;
  creator_last_name: string;
  member_status?: string | null;
  member_count: number;
  is_creator: boolean;
  created_at?: string;
};

type User = {
  id: number;
  first_name: string;
  last_name: string;
  nickname?: string | null;
  avatar_path?: string | null;
};

type CurrentUser = {
  id: number;
};

type JoinRequest = {
  membership_id: string;
  user: User;
  created_at: string;
};

type EventItem = {
  id: string;
  creator_id: number;
  title?: string | null;
  description?: string | null;
  event_time?: string | null;
  creator_first_name: string;
  creator_last_name: string;
  my_response?: string | null;
  going_count: number;
  not_going_count: number;
};

type Post = {
  id: string;
  user_id?: number;
  title: string;
  content: string;
  image_path?: string | null;
  created_at: string;
  first_name: string;
  last_name: string;
  avatar_path?: string | null;
};

type Comment = {
  id: string;
  post_id: string;
  user_id: number;
  content?: string;
  image_path?: string | null;
  created_at: string;
  first_name: string;
  last_name: string;
  avatar_path?: string | null;
};

type GroupMember = {
  membership_id: string;
  user: User;
  status: string;
  role: "creator" | "member";
  created_at: string;
};

type GroupTab = "posts" | "chat" | "events" | "members" | "settings";
type MemberPanel = "members" | "pending" | null;

function userInitials(user: User) {
  return `${user.first_name?.[0] || ""}${user.last_name?.[0] || ""}`.toUpperCase();
}

function postInitials(post: Post) {
  return `${post.first_name?.[0] || ""}${post.last_name?.[0] || ""}`.toUpperCase();
}

function formatPostDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function GroupDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const groupId = params.id;
  const commentFileRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const [group, setGroup] = useState<Group | null>(null);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [joinRequests, setJoinRequests] = useState<JoinRequest[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [openComments, setOpenComments] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, Comment[]>>({});
  const [newComment, setNewComment] = useState<Record<string, string>>({});
  const [selectedCommentFile, setSelectedCommentFile] = useState<Record<string, File | null>>({});
  const [inviteUserId, setInviteUserId] = useState("");
  const [eventTitle, setEventTitle] = useState("");
  const [eventDescription, setEventDescription] = useState("");
  const [eventTime, setEventTime] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [eventOpen, setEventOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<GroupTab>("posts");
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [eventDeleteId, setEventDeleteId] = useState<string | null>(null);
  const [memberPanel, setMemberPanel] = useState<MemberPanel>(null);
  const [userSearch, setUserSearch] = useState("");
  const [error, setError] = useState("");
  const [nowMs, setNowMs] = useState(0);
  const [loading, setLoading] = useState(true);

  const isMember = group?.member_status === "accepted";
  const isInvited = group?.member_status === "invited";

  const loadGroup = async () => {
    const res = await fetch(`http://localhost:8080/api/groups/${groupId}`, {
      credentials: "include",
    });

    if (res.status === 401) {
      router.push("/login");
      return null;
    }
    if (!res.ok) {
      setError("Failed to load group");
      return null;
    }

    const data = await res.json();
    setGroup(data);
    setEditTitle(data.title || "");
    setEditDescription(data.description || "");
    return data as Group;
  };

  const loadCurrentUser = async () => {
    const res = await fetch("http://localhost:8080/api/current", {
      credentials: "include",
    });

    if (res.ok) {
      setCurrentUser(await res.json());
    }
  };

  const loadMemberData = async () => {
    const [eventsRes, postsRes, usersRes, membersRes] = await Promise.all([
      fetch(`http://localhost:8080/api/groups/${groupId}/events`, {
        credentials: "include",
      }),
      fetch(`http://localhost:8080/api/groups/${groupId}/posts`, {
        credentials: "include",
      }),
      fetch("http://localhost:8080/api/users", { credentials: "include" }),
      fetch(`http://localhost:8080/api/groups/${groupId}/members`, {
        credentials: "include",
      }),
    ]);

    if (eventsRes.ok) {
      const data = await eventsRes.json();
      setEvents(Array.isArray(data) ? data : []);
    }
    if (postsRes.ok) {
      const data = await postsRes.json();
      setPosts(Array.isArray(data) ? data : []);
    }
    if (usersRes.ok) {
      const data = await usersRes.json();
      setUsers(Array.isArray(data) ? data : []);
    }
    if (membersRes.ok) {
      const data = await membersRes.json();
      setMembers(Array.isArray(data) ? data : []);
    }
  };

  const loadJoinRequests = async () => {
    const res = await fetch(
      `http://localhost:8080/api/groups/${groupId}/join-requests`,
      { credentials: "include" },
    );

    if (res.ok) {
      const data = await res.json();
      setJoinRequests(Array.isArray(data) ? data : []);
    }
  };

  useEffect(() => {
    const init = async () => {
      const loadedGroup = await loadGroup();
      await loadCurrentUser();
      if (loadedGroup?.member_status === "accepted") await loadMemberData();
      if (loadedGroup?.is_creator) await loadJoinRequests();
      setNowMs(Date.now());
      setLoading(false);
    };

    init();
  }, [groupId]);

  const requestJoin = async () => {
    const res = await fetch(`http://localhost:8080/api/groups/${groupId}/join`, {
      method: "POST",
      credentials: "include",
    });
    if (res.ok) await loadGroup();
  };

  const cancelJoinRequest = async () => {
    const res = await fetch(`http://localhost:8080/api/groups/${groupId}/join`, {
      method: "DELETE",
      credentials: "include",
    });

    if (res.ok) await loadGroup();
  };

  const respondInvite = async (accept: boolean) => {
    const res = await fetch(
      `http://localhost:8080/api/groups/${groupId}/invite-response`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ accept }),
      },
    );
    if (res.ok) {
      const loadedGroup = await loadGroup();
      if (accept || loadedGroup?.member_status === "accepted") {
        await loadMemberData();
      }
    }
  };

  const respondJoinRequest = async (membershipId: string, accept: boolean) => {
    const res = await fetch(
      `http://localhost:8080/api/groups/${groupId}/join-requests-response`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ membership_id: membershipId, accept }),
      },
    );
    if (res.ok) {
      await loadJoinRequests();
      if (accept) await loadMemberData();
    }
  };

  const inviteUser = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!inviteUserId) return;

    const res = await fetch(`http://localhost:8080/api/groups/${groupId}/invite`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ user_id: Number(inviteUserId) }),
    });

    if (res.ok) {
      setInviteUserId("");
      setUserSearch("");
      setInviteOpen(false);
      await loadMemberData();
    }
  };

  const createEvent = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!eventTitle.trim()) return;

    const res = await fetch(`http://localhost:8080/api/groups/${groupId}/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        title: eventTitle,
        description: eventDescription,
        event_time: eventTime ? new Date(eventTime).toISOString() : "",
      }),
    });

    if (res.ok) {
      setEventTitle("");
      setEventDescription("");
      setEventTime("");
      setEventOpen(false);
      await loadMemberData();
    }
  };

  const goToGroupPost = () => {
    router.push(`/post?group_id=${encodeURIComponent(groupId)}`);
  };

  const rsvp = async (eventId: string, response: "going" | "not_going") => {
    const res = await fetch(`http://localhost:8080/api/events/${eventId}/rsvp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ response }),
    });

    if (res.ok) await loadMemberData();
  };

  const deleteEvent = async (eventId: string) => {
    if (eventDeleteId !== eventId) {
      setEventDeleteId(eventId);
      return;
    }

    const res = await fetch(`http://localhost:8080/api/events/${eventId}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (res.ok) {
      setEventDeleteId(null);
      await loadMemberData();
      return;
    }

    setError("Failed to delete event");
  };

  const updateGroup = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (!editTitle.trim()) {
      setError("Group name required");
      return;
    }

    try {
      const res = await fetch(`http://localhost:8080/api/groups/${groupId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: editTitle,
          description: editDescription,
        }),
      });

      if (!res.ok) {
        setError("Failed to update group");
        return;
      }
    } catch {
      setError("Failed to update group");
      return;
    }

    await loadGroup();
  };

  const removeMember = async (membershipId: string) => {
    const res = await fetch(
      `http://localhost:8080/api/groups/${groupId}/members/${membershipId}`,
      {
        method: "DELETE",
        credentials: "include",
      },
    );

    if (res.ok) {
      await loadMemberData();
    }
  };

  const leaveGroup = async () => {
    const res = await fetch(`http://localhost:8080/api/groups/${groupId}/membership`, {
      method: "DELETE",
      credentials: "include",
    });

    if (res.ok) router.push("/groups");
  };

  const deleteGroup = async () => {
    if (!deleteConfirmOpen) {
      setDeleteConfirmOpen(true);
      return;
    }

    const res = await fetch(`http://localhost:8080/api/groups/${groupId}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (res.ok) {
      router.push("/groups");
      return;
    }

    setError("Failed to delete group");
  };

  const toggleComments = async (postId: string) => {
    if (openComments === postId) {
      setOpenComments(null);
      return;
    }

    setOpenComments(postId);

    if (!comments[postId]) {
      const res = await fetch(`http://localhost:8080/api/posts/${postId}/comments`, {
        credentials: "include",
      });
      if (!res.ok) return;
      const data = await res.json();
      setComments((prev) => ({ ...prev, [postId]: Array.isArray(data) ? data : [] }));
    }
  };

  const submitComment = async (postId: string) => {
    const content = newComment[postId] || "";
    const file = selectedCommentFile[postId];
    if (!content.trim() && !file) return;

    const formData = new FormData();
    formData.append("content", content);
    if (file) formData.append("media", file);

    const res = await fetch(`http://localhost:8080/api/posts/${postId}/comments`, {
      method: "POST",
      credentials: "include",
      body: formData,
    });
    if (!res.ok) return;

    const data = await res.json();
    setComments((prev) => ({
      ...prev,
      [postId]: [...(prev[postId] || []), data],
    }));
    setNewComment((prev) => ({ ...prev, [postId]: "" }));
    setSelectedCommentFile((prev) => ({ ...prev, [postId]: null }));
    if (commentFileRefs.current[postId]) {
      commentFileRefs.current[postId]!.value = "";
    }
  };

  const deletePost = async (postId: string) => {
    const res = await fetch(`http://localhost:8080/api/posts/${postId}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (!res.ok) return;

    setPosts((prev) => prev.filter((post) => post.id !== postId));
    setComments((prev) => {
      const next = { ...prev };
      delete next[postId];
      return next;
    });
    if (openComments === postId) setOpenComments(null);
  };

  const canDeletePost = (post: Post) =>
    Boolean(group?.is_creator || (currentUser && post.user_id === currentUser.id));

  const acceptedMembers = members.filter((member) => member.status === "accepted");
  const pendingInvites = members.filter((member) => member.status === "invited");
  const upcomingEvents = events.filter((event) => {
    if (!event.event_time) return true;
    return new Date(event.event_time).getTime() >= nowMs;
  });
  const pastEvents = events.filter((event) => {
    if (!event.event_time) return false;
    return new Date(event.event_time).getTime() < nowMs;
  });
  const inviteCandidates = users.filter((user) => {
    const query = userSearch.trim().toLowerCase();
    const alreadyInGroup = members.some((member) => member.user.id === user.id);
    const label = `${user.first_name} ${user.last_name} ${user.nickname || ""}`.toLowerCase();
    return !alreadyInGroup && (!query || label.includes(query));
  });
  const memberPreview = acceptedMembers.slice(0, 5);
  const memberPlaceholders = Array.from({
    length: Math.max(0, 5 - memberPreview.length),
  });

  if (loading) return <p className={styles.loadingText}>Loading...</p>;
  if (!group) return <p className={styles.loadingText}>{error || "Group not found"}</p>;

  const membershipLabel = group.is_creator
    ? "Creator"
    : group.member_status === "accepted"
      ? "Member"
      : group.member_status === "pending"
        ? "Pending Request"
        : group.member_status === "invited"
          ? "Invited"
          : "";

  return (
    <div className={styles.detailPage}>
      <div className={styles.orbExtra} />
      <Link className={styles.backLink} href="/groups">
        Back to groups
      </Link>

      <header className={styles.groupCover}>
        <div className={styles.groupCoverMark}>
          {(group.title || "G").slice(0, 1).toUpperCase()}
        </div>

        <div className={styles.groupCoverBody}>
          <span className={styles.groupEyebrow}>Community group</span>
          <h1>{group.title || "Untitled group"}</h1>
          {group.description && <p>{group.description}</p>}
          <div className={styles.groupStatsRow}>
            <span><Users size={15} /> Members: {acceptedMembers.length || group.member_count}</span>
            <span>Posts: {posts.length}</span>
            <span><CalendarDays size={15} /> Events: {events.length}</span>
          </div>
        </div>

        <div className={styles.actionRow}>
          {isMember && !group.is_creator && (
            <button className={styles.subtleDangerButton} onClick={leaveGroup}>
              <LogOut size={16} />
              Leave Group
            </button>
          )}
        </div>
      </header>

      {isMember && (
        <nav className={styles.groupTabs} aria-label="Group sections">
          <button
            className={activeTab === "posts" ? styles.activeTab : ""}
            onClick={() => setActiveTab("posts")}
          >
            Posts
          </button>
          <button
            className={activeTab === "chat" ? styles.activeTab : ""}
            onClick={() => setActiveTab("chat")}
          >
            <MessageCircle size={16} />
            Chat
          </button>
          <button
            className={activeTab === "events" ? styles.activeTab : ""}
            onClick={() => setActiveTab("events")}
          >
            <CalendarDays size={16} />
            Events
          </button>
          <button
            className={activeTab === "members" ? styles.activeTab : ""}
            onClick={() => setActiveTab("members")}
          >
            <Users size={16} />
            Members
          </button>
          <button
            className={activeTab === "settings" ? styles.activeTab : ""}
            onClick={() => setActiveTab("settings")}
          >
            <Settings size={16} />
            Settings
          </button>
        </nav>
      )}

      {!isMember ? (
        <section className={`${styles.detailPanel} ${styles.accessPanel}`}>
          <h2>You are not a member of this group.</h2>
          <p className={styles.emptyState}>
            Request to join before viewing group posts, members, events, or chat.
          </p>
          <div className={styles.actionRow}>
            {!group.member_status && (
              <button onClick={requestJoin}>Request to Join</button>
            )}
            {group.member_status === "pending" && (
              <>
                <span className={styles.status}>Pending Request</span>
                <button
                  className={styles.subtleDangerButton}
                  onClick={cancelJoinRequest}
                >
                  Cancel Request
                </button>
              </>
            )}
            {isInvited && (
              <>
                <button onClick={() => respondInvite(true)}>Accept invite</button>
                <button
                  className={styles.sidebarButtonSecondary}
                  onClick={() => respondInvite(false)}
                >
                  Decline invite
                </button>
              </>
            )}
            <Link className={styles.backLink} href="/groups">
              Back to Groups
            </Link>
          </div>
        </section>
      ) : (
        <div className={styles.detailLayout}>
          <main className={styles.sectionStack}>
            {activeTab === "chat" && (
              <section className={`${styles.detailPanel} ${styles.chatPanel}`}>
                <div className={styles.panelHeader}>
                  <div>
                    <p>Talk with accepted members of this group.</p>
                  </div>
                </div>
                <GroupChat groupId={groupId} />
              </section>
            )}

            {activeTab === "events" && (
            <section className={styles.detailPanel}>
              <div className={styles.panelHeader}>
                <div>
                  <h2><CalendarDays size={18} /> Events</h2>
                  <p>
                    {upcomingEvents.length} upcoming · {pastEvents.length} past
                  </p>
                </div>
                <button onClick={() => setEventOpen(true)}>
                  <CalendarPlus size={16} />
                  Create Event
                </button>
              </div>
              <div className={styles.eventList}>
                {events.length === 0 && (
                  <p className={styles.emptyState}>No events yet.</p>
                )}
                {events.map((item) => (
                  <article className={styles.eventItem} key={item.id}>
                    <div className={styles.eventCardHeader}>
                      <div>
                        <h3>{item.title || "Untitled event"}</h3>
                        <p className={styles.eventMeta}>
                          {item.event_time
                            ? new Date(item.event_time).toLocaleString()
                            : "Time not set"}
                        </p>
                      </div>
                      <div className={styles.eventHeaderActions}>
                        <CalendarDays size={22} />
                        {(group.is_creator || currentUser?.id === item.creator_id) && (
                          <button
                            type="button"
                            className={styles.btnDelete}
                            onClick={() => deleteEvent(item.id)}
                            title="Delete event"
                          >
                            <Trash2 size={16} />
                            <span>{eventDeleteId === item.id ? "Confirm" : "Delete"}</span>
                          </button>
                        )}
                      </div>
                    </div>
                    {eventDeleteId === item.id && (
                      <p className={styles.warningText}>
                        This will remove the event and all RSVP responses.
                      </p>
                    )}
                    {item.description && <p>{item.description}</p>}
                    <p className={styles.eventMeta}>
                      {item.going_count} going · {item.not_going_count} not going
                    </p>
                    <div className={styles.rsvpRow}>
                      <button
                        className={item.my_response === "going" ? styles.selectedAction : ""}
                        onClick={() => rsvp(item.id, "going")}
                      >
                        Going{item.my_response === "going" ? " selected" : ""}
                      </button>
                      <button
                        className={item.my_response === "not_going" ? styles.selectedAction : ""}
                        onClick={() => rsvp(item.id, "not_going")}
                      >
                        Not going
                        {item.my_response === "not_going" ? " selected" : ""}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
            )}

            {activeTab === "posts" && (
            <section className={`${styles.detailPanel} ${styles.postsPanel}`}>
              <h2>Posts</h2>
              <button className={styles.composerButton} onClick={goToGroupPost}>
                Post to Group
              </button>
              <div className={styles.postList}>
                {posts.length === 0 && (
                  <p className={styles.emptyState}>No group posts yet.</p>
                )}
                {posts.map((post) => (
                  <article className={styles.postItem} key={post.id}>
                    <div className={styles.postAuthor}>
                      {post.avatar_path ? (
                        <img
                          src={`http://localhost:8080/${post.avatar_path}`}
                          className={styles.avatarImg}
                          alt={`${post.first_name} ${post.last_name}`}
                        />
                      ) : (
                        <div className={styles.avatarFallback}>
                          {postInitials(post)}
                        </div>
                      )}
                      <div>
                        <div className={styles.authorName}>
                          {post.first_name} {post.last_name}
                        </div>
                        <div className={styles.postTimestamp}>
                          {formatPostDate(post.created_at)}
                        </div>
                      </div>
                      <span className={styles.groupPostBadge}>
                        {group.title || "Group Post"}
                      </span>
                    </div>
                    <h3 className={styles.postTitle}>{post.title}</h3>
                    <p className={styles.postContent}>{post.content}</p>
                    {post.image_path && (
                      <img
                        src={`http://localhost:8080/${post.image_path}`}
                        className={styles.postImage}
                        alt="post media"
                      />
                    )}
                    <div className={styles.postFooter}>
                      <button
                        className={`${styles.btnComment} ${
                          openComments === post.id ? styles.active : ""
                        }`}
                        onClick={() => toggleComments(post.id)}
                      >
                        Comments
                      </button>
                      {canDeletePost(post) && (
                        <button
                          className={styles.btnDelete}
                          onClick={() => deletePost(post.id)}
                          title="Delete post"
                        >
                          <Trash2 size={16} />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>

                    {openComments === post.id && (
                      <div className={styles.commentsSection}>
                        {(comments[post.id] || []).map((comment) => (
                          <div className={styles.comment} key={comment.id}>
                            <div className={styles.commentAuthor}>
                              {comment.avatar_path ? (
                                <img
                                  src={`http://localhost:8080/${comment.avatar_path}`}
                                  className={styles.commentAvatarImg}
                                  alt={`${comment.first_name} ${comment.last_name}`}
                                />
                              ) : (
                                <div className={styles.commentAvatarFallback}>
                                  {comment.first_name?.[0]}
                                  {comment.last_name?.[0]}
                                </div>
                              )}
                              <span className={styles.commentName}>
                                {comment.first_name} {comment.last_name}
                              </span>
                            </div>
                            {comment.content && (
                              <p className={styles.commentBody}>{comment.content}</p>
                            )}
                            {comment.image_path && (
                              <img
                                src={`http://localhost:8080/${comment.image_path}`}
                                className={styles.commentImage}
                                alt="comment media"
                              />
                            )}
                            <small className={styles.commentTimestamp}>
                              {new Date(comment.created_at).toLocaleString()}
                            </small>
                          </div>
                        ))}

                        <div className={styles.commentInputRow}>
                          <input
                            className={styles.commentInputField}
                            value={newComment[post.id] || ""}
                            onChange={(event) =>
                              setNewComment((prev) => ({
                                ...prev,
                                [post.id]: event.target.value,
                              }))
                            }
                            placeholder="Write a comment..."
                            onKeyDown={(event) => {
                              if (event.key === "Enter" && !event.shiftKey) {
                                event.preventDefault();
                                submitComment(post.id);
                              }
                            }}
                          />
                          <div className={styles.commentInputActions}>
                            <div className={styles.fileInputWrapper}>
                              <input
                                type="file"
                                accept="image/*,image/gif"
                                ref={(element) => {
                                  commentFileRefs.current[post.id] = element;
                                }}
                                onChange={(event) =>
                                  setSelectedCommentFile((prev) => ({
                                    ...prev,
                                    [post.id]: event.target.files?.[0] || null,
                                  }))
                                }
                              />
                            </div>
                            <button
                              className={styles.btnSend}
                              onClick={() => submitComment(post.id)}
                            >
                              Send
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                    <p className={styles.postMeta}>
                      {post.first_name} {post.last_name} ·{" "}
                      {new Date(post.created_at).toLocaleString()}
                    </p>
                  </article>
                ))}
              </div>
            </section>
            )}

            {activeTab === "members" && (
              <section className={styles.detailPanel}>
                <div className={styles.panelHeader}>
                  <div>
                    <h2><Users size={18} /> Members</h2>
                    <p>{acceptedMembers.length} people in this group</p>
                  </div>
                </div>

                <section className={styles.membersSummaryCard}>
                  <div className={styles.avatarPreviewStack}>
                    {memberPreview.map((member) => (
                      <span className={styles.memberPreviewAvatar} key={member.membership_id}>
                        {member.user.avatar_path ? (
                          <img
                            src={`http://localhost:8080/${member.user.avatar_path}`}
                            alt={`${member.user.first_name} ${member.user.last_name}`}
                          />
                        ) : (
                          userInitials(member.user)
                        )}
                      </span>
                    ))}
                    {memberPlaceholders.map((_, index) => (
                      <span
                        className={`${styles.memberPreviewAvatar} ${styles.memberPreviewPlaceholder}`}
                        key={`placeholder-${index}`}
                      />
                    ))}
                  </div>
                  <div className={styles.membersSummaryCopy}>
                    <h3>{acceptedMembers.length} members</h3>
                    <p>
                      Invite people, review member status, and manage pending group access.
                    </p>
                  </div>
                  <div className={styles.membersSummaryActions}>
                    <button onClick={() => setInviteOpen(true)}>
                      <UserPlus size={16} />
                      Invite Members
                    </button>
                    <button
                      className={styles.sidebarButtonSecondary}
                      onClick={() => setMemberPanel(memberPanel === "members" ? null : "members")}
                    >
                      <Users size={16} />
                      View Members
                    </button>
                    {group.is_creator && (
                      <button
                        className={styles.sidebarButtonSecondary}
                        onClick={() => setMemberPanel(memberPanel === "pending" ? null : "pending")}
                      >
                        View Pending
                      </button>
                    )}
                  </div>
                </section>

                {memberPanel === "members" && (
                  <div className={styles.memberSection}>
                    <h3>All Members</h3>
                    <div className={styles.memberGrid}>
                      {acceptedMembers.map((member) => (
                        <div className={styles.memberRow} key={member.membership_id}>
                          <div className={styles.memberAvatar}>
                            {member.user.avatar_path ? (
                              <img
                                src={`http://localhost:8080/${member.user.avatar_path}`}
                                alt={`${member.user.first_name} ${member.user.last_name}`}
                              />
                            ) : (
                              <span>{userInitials(member.user)}</span>
                            )}
                          </div>
                          <div className={styles.memberInfo}>
                            <strong>
                              {member.user.first_name} {member.user.last_name}
                            </strong>
                            {member.user.nickname && <small>@{member.user.nickname}</small>}
                          </div>
                          <span className={styles.roleBadge}>{member.role}</span>
                          {group.is_creator && member.role !== "creator" && (
                            <button
                              className={styles.removeMemberButton}
                              onClick={() => removeMember(member.membership_id)}
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {memberPanel === "pending" && group.is_creator && (
                  <div className={styles.pendingMemberGrid}>
                    <section className={styles.memberSection}>
                      <h3>Pending Invites</h3>
                      {pendingInvites.length === 0 ? (
                        <p className={styles.emptyState}>No pending invites.</p>
                      ) : (
                        <div className={styles.memberList}>
                          {pendingInvites.map((member) => (
                            <div className={styles.memberRow} key={member.membership_id}>
                              <div className={styles.memberAvatar}>
                                {member.user.avatar_path ? (
                                  <img
                                    src={`http://localhost:8080/${member.user.avatar_path}`}
                                    alt={`${member.user.first_name} ${member.user.last_name}`}
                                  />
                                ) : (
                                  <span>{userInitials(member.user)}</span>
                                )}
                              </div>
                              <div className={styles.memberInfo}>
                                <strong>
                                  {member.user.first_name} {member.user.last_name}
                                </strong>
                                <small>Invited</small>
                              </div>
                              <button
                                className={styles.subtleDangerButton}
                                onClick={() => removeMember(member.membership_id)}
                              >
                                Cancel Invite
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                    <section className={styles.memberSection}>
                      <h3>Join Requests</h3>
                      <div className={styles.requestList}>
                        {joinRequests.length === 0 && (
                          <p className={styles.emptyState}>No pending requests.</p>
                        )}
                        {joinRequests.map((request) => (
                          <div className={styles.requestItem} key={request.membership_id}>
                            <div className={styles.memberRow}>
                              <div className={styles.memberAvatar}>
                                {request.user.avatar_path ? (
                                  <img
                                    src={`http://localhost:8080/${request.user.avatar_path}`}
                                    alt={`${request.user.first_name} ${request.user.last_name}`}
                                  />
                                ) : (
                                  <span>{userInitials(request.user)}</span>
                                )}
                              </div>
                              <div className={styles.memberInfo}>
                                <strong>
                                  {request.user.first_name} {request.user.last_name}
                                </strong>
                                <small>Requested access</small>
                              </div>
                            </div>
                            <div className={styles.requestActions}>
                              <button
                                onClick={() =>
                                  respondJoinRequest(request.membership_id, true)
                                }
                              >
                                Accept
                              </button>
                              <button
                                onClick={() =>
                                  respondJoinRequest(request.membership_id, false)
                                }
                              >
                                Reject
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  </div>
                )}
              </section>
            )}

            {activeTab === "settings" && (
              <section className={styles.detailPanel}>
                <div className={styles.panelHeader}>
                  <div>
                    <h2>Settings</h2>
                    <p>Membership status, activity, and creator controls.</p>
                  </div>
                </div>

                <div className={styles.settingsStack}>
                  <section className={styles.settingsCard}>
                    <h3>Membership info</h3>
                    <dl className={styles.infoList}>
                      <div>
                        <dt>Your role</dt>
                        <dd>{group.is_creator ? "Creator" : "Member"}</dd>
                      </div>
                      <div>
                        <dt>Status</dt>
                        <dd>{membershipLabel || "Member"}</dd>
                      </div>
                      {group.is_creator && pendingInvites.length > 0 && (
                        <div>
                          <dt>Pending invites</dt>
                          <dd>{pendingInvites.length}</dd>
                        </div>
                      )}
                      {group.is_creator && joinRequests.length > 0 && (
                        <div>
                          <dt>Join requests</dt>
                          <dd>{joinRequests.length}</dd>
                        </div>
                      )}
                    </dl>
                  </section>

                  <section className={styles.settingsCard}>
                    <h3>Group activity</h3>
                    <dl className={styles.infoList}>
                      <div>
                        <dt>Posts</dt>
                        <dd>{posts.length}</dd>
                      </div>
                      <div>
                        <dt>Members</dt>
                        <dd>{acceptedMembers.length}</dd>
                      </div>
                      <div>
                        <dt>Events</dt>
                        <dd>{events.length}</dd>
                      </div>
                    </dl>
                  </section>

                  {group.is_creator && (
                    <form className={`${styles.settingsCard} ${styles.settingsForm}`} onSubmit={updateGroup}>
                      <h3>Edit Group</h3>
                      <input
                        value={editTitle}
                        onChange={(event) => setEditTitle(event.target.value)}
                        placeholder="Group name"
                      />
                      <textarea
                        value={editDescription}
                        onChange={(event) => setEditDescription(event.target.value)}
                        placeholder="Group description"
                      />
                      {error && <span className={styles.errorText}>{error}</span>}
                      <button type="submit">Save Changes</button>
                    </form>
                  )}

                  <section className={styles.settingsCard}>
                    <h3>Leave Group</h3>
                    {group.is_creator ? (
                      <p className={styles.settingsHelp}>
                        Creators cannot leave from here because this project does not
                        support ownership transfer yet. Delete the group instead if it
                        should be removed.
                      </p>
                    ) : (
                      <>
                        <p className={styles.settingsHelp}>
                          Leaving removes your access to group posts, events, and chat.
                        </p>
                        <button
                          type="button"
                          className={styles.subtleDangerButton}
                          onClick={leaveGroup}
                        >
                          <LogOut size={16} />
                          Leave Group
                        </button>
                      </>
                    )}
                  </section>

                  {group.is_creator && (
                    <section className={`${styles.settingsCard} ${styles.dangerZone}`}>
                      <h3>Delete Group</h3>
                      <p>
                        Deleting this group removes its posts, events, memberships,
                        invites, requests, and group chat history.
                      </p>
                      {deleteConfirmOpen && (
                        <p className={styles.warningText}>
                          Click confirm to permanently delete this group.
                        </p>
                      )}
                      <div className={styles.dangerActions}>
                        <button
                          type="button"
                          className={styles.subtleDangerButton}
                          onClick={deleteGroup}
                        >
                          <Trash2 size={16} />
                          {deleteConfirmOpen ? "Confirm Delete Group" : "Delete Group"}
                        </button>
                        {deleteConfirmOpen && (
                          <button
                            type="button"
                            className={styles.sidebarButtonSecondary}
                            onClick={() => setDeleteConfirmOpen(false)}
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </section>
                  )}
                </div>
              </section>
            )}
          </main>
        </div>
      )}

      {inviteOpen && (
        <div className={styles.inviteModalOverlay}>
          <div className={styles.inviteModal}>
            <div className={styles.inviteModalHeader}>
              <div>
                <h2>Invite Members</h2>
                <p>Select a user to invite to this group.</p>
              </div>
              <button type="button" onClick={() => setInviteOpen(false)}>
                Close
              </button>
            </div>

            <form className={styles.inviteModalForm} onSubmit={inviteUser}>
              <input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search users"
              />

              <div className={styles.inviteUserList}>
                {inviteCandidates.length === 0 && (
                  <p className={styles.emptyState}>No users available to invite.</p>
                )}
                {inviteCandidates.map((user) => (
                  <button
                    type="button"
                    className={`${styles.inviteUserRow} ${
                      inviteUserId === String(user.id) ? styles.selectedInviteUser : ""
                    }`}
                    key={user.id}
                    onClick={() => setInviteUserId(String(user.id))}
                  >
                    <span className={styles.memberAvatar}>
                      {user.avatar_path ? (
                        <img
                          src={`http://localhost:8080/${user.avatar_path}`}
                          alt={`${user.first_name} ${user.last_name}`}
                        />
                      ) : (
                        <span>{userInitials(user)}</span>
                      )}
                    </span>
                    <span className={styles.memberInfo}>
                      <strong>
                        {user.first_name} {user.last_name}
                      </strong>
                      {user.nickname && <small>@{user.nickname}</small>}
                    </span>
                  </button>
                ))}
              </div>

              <button type="submit" disabled={!inviteUserId}>
                <UserPlus size={16} />
                Send invite
              </button>
            </form>
          </div>
        </div>
      )}

      {eventOpen && (
        <div className={styles.inviteModalOverlay}>
          <div className={styles.inviteModal}>
            <div className={styles.inviteModalHeader}>
              <div>
                <h2>Create Event</h2>
                <p>Add an event for this group.</p>
              </div>
              <button type="button" onClick={() => setEventOpen(false)}>
                Close
              </button>
            </div>

            <form className={styles.inviteModalForm} onSubmit={createEvent}>
              <input
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                placeholder="Event title"
              />
              <label className={styles.eventDateField}>
                <span>
                  <CalendarDays size={16} />
                  Date and time
                </span>
                <input
                  type="datetime-local"
                  value={eventTime}
                  onChange={(e) => setEventTime(e.target.value)}
                />
              </label>
              <textarea
                value={eventDescription}
                onChange={(e) => setEventDescription(e.target.value)}
                placeholder="Description"
              />
              <button type="submit">
                <CalendarPlus size={16} />
                Create event
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
