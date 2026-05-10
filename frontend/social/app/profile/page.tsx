"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import styles from "./profile.module.css";

type UserSummary = {
  id: number;
  first_name: string;
  last_name: string;
  avatar_path?: string | null;
  nickname?: string | null;
  about_me?: string | null;
  is_public: boolean;
  created_at: string;
};

type UserFull = {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  date_of_birth: string;
  avatar_path?: string | null;
  nickname?: string | null;
  about_me?: string | null;
  is_public: boolean;
  created_at: string;
};

type ProfileResponse = {
  user: UserSummary;
  followers: UserSummary[];
  following: UserSummary[];
  relationship: string;
  can_view: boolean;
  can_follow: boolean;
  is_self: boolean;
  follower_count: number;
  following_count: number;
  posts_count: number;
  profile_info: UserFull;
};

type FollowRequestItem = {
  follow_id: string;
  follower: UserSummary;
  created_at: string;
  status: string;
};

type NotificationItem = {
  id: string;
  type: string;
  actor?: UserSummary | null;
  reference_id?: string | null;
  reference_type?: string | null;
  is_read: boolean;
  created_at: string;
};

function avatarFallback(user: UserSummary) {
  return (
    `${user.first_name?.[0] || ""}${user.last_name?.[0] || ""}`.toUpperCase() ||
    "U"
  );
}

export function timeLabel(value: string) {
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

export default function ProfilePage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialIdentifier = useMemo(
    () => searchParams?.get("identifier") || "",
    [searchParams],
  );

  const [activeList, setActiveList] = useState<
    "followers" | "following" | "posts" | "info" | null
  >(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [updatingPrivacy, setUpdatingPrivacy] = useState(false);
  const [query, setQuery] = useState(initialIdentifier);
  const [activeIdentifier, setActiveIdentifier] = useState(initialIdentifier);
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [requests, setRequests] = useState<FollowRequestItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeTab, setActiveTab] = useState<"notifications" | "requests">(
    "notifications",
  );
  const [loading, setLoading] = useState(true);
  const [panelLoading, setPanelLoading] = useState(true);
  const [error, setError] = useState("");

  const toArray = <T,>(value: unknown): T[] =>
    Array.isArray(value) ? value : [];

  useEffect(() => {
    const checkSession = async () => {
      const res = await fetch("/api/session", { credentials: "include" });
      if (!res.ok) {
        router.push("/login");
        return;
      }

      setLoading(false);
    };

    checkSession();
  }, [router]);

  useEffect(() => {
    if (loading) return;

    const loadProfile = async () => {
      setError("");
      const url = activeIdentifier
        ? `/api/profile?identifier=${encodeURIComponent(activeIdentifier)}`
        : "/api/profile";

      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) {
        const message = await res.text();
        setError(message || "Failed to load profile");
        return;
      }

      const data: ProfileResponse = await res.json();
      setProfile({
        ...data,
        followers: toArray<UserSummary>(data.followers),
        following: toArray<UserSummary>(data.following),
      });
    };

    loadProfile();
  }, [activeIdentifier, loading]);

  useEffect(() => {
    if (loading) return;

    const loadPanel = async () => {
      setPanelLoading(true);

      const [notificationsRes, requestsRes, unreadRes] = await Promise.all([
        fetch("/api/notifications", { credentials: "include" }),
        fetch("/api/follow/requests/inbox", { credentials: "include" }),
        fetch("/api/notifications/unread-count", { credentials: "include" }),
      ]);

      if (notificationsRes.ok) {
        setNotifications(
          toArray<NotificationItem>(await notificationsRes.json()),
        );
      }

      if (requestsRes.ok) {
        setRequests(toArray<FollowRequestItem>(await requestsRes.json()));
      }

      if (unreadRes.ok) {
        const unreadData = await unreadRes.json();
        setUnreadCount(unreadData.count || 0);
      }

      setPanelLoading(false);
    };

    loadPanel();
  }, [loading]);

  useEffect(() => {
    setActiveList(null); // close everything when switching profile
    setPosts([]);
  }, [activeIdentifier]);

  useEffect(() => {
    if (activeList === "posts") {
      loadPosts();
    }
  }, [activeList]);

  const submitSearch = async (e: React.FormEvent) => {
    e.preventDefault();

    const nextIdentifier = query.trim();
    setActiveIdentifier(nextIdentifier);

    const nextUrl = nextIdentifier
      ? `/profile?identifier=${encodeURIComponent(nextIdentifier)}`
      : "/profile";
    router.replace(nextUrl);
  };

  const refreshData = async () => {
    const url = activeIdentifier
      ? `/api/profile?identifier=${encodeURIComponent(activeIdentifier)}`
      : "/api/profile";

    const [profileRes, notificationsRes, requestsRes, unreadRes] =
      await Promise.all([
        fetch(url, { credentials: "include" }),
        fetch("/api/notifications", { credentials: "include" }),
        fetch("/api/follow/requests/inbox", { credentials: "include" }),
        fetch("/api/notifications/unread-count", { credentials: "include" }),
      ]);

    if (profileRes.ok) {
      const data: ProfileResponse = await profileRes.json();

      setProfile({
        ...data,
        followers: toArray<UserSummary>(data.followers),
        following: toArray<UserSummary>(data.following),
      });
    }
    if (notificationsRes.ok) {
      setNotifications(
        toArray<NotificationItem>(await notificationsRes.json()),
      );
    }
    if (requestsRes.ok) {
      setRequests(toArray<FollowRequestItem>(await requestsRes.json()));
    }
    if (unreadRes.ok) {
      const unreadData = await unreadRes.json();
      setUnreadCount(unreadData.count || 0);
    }
  };

  const followAction = async (
    endpoint: string,
    payload: Record<string, string>,
  ) => {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const message = await res.text();
      setError(message || "Action failed");
      return false;
    }

    await refreshData();
    return true;
  };

  const markNotificationRead = async (notificationId: string) => {
    const res = await fetch("/api/notifications/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ notification_id: notificationId }),
    });

    if (res.ok) {
      await refreshData();
    }
  };

  const togglePrivacy = async () => {
    if (!profile || !profile.is_self) return;

    setUpdatingPrivacy(true);

    const res = await fetch("/api/profile/privacy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        is_public: !profile.user.is_public,
      }),
    });

    if (!res.ok) {
      const message = await res.text();
      setError(message || "Failed to update privacy");
      setUpdatingPrivacy(false);
      return;
    }

    await refreshData(); // reuse your existing refresh
    setUpdatingPrivacy(false);
  };

  const loadPosts = async () => {
    const identifier = activeIdentifier || "";

    const url = identifier
      ? `/api/posts/user?identifier=${encodeURIComponent(identifier)}`
      : "/api/posts/user";

    const res = await fetch(url, { credentials: "include" });

    if (res.ok) {
      const data = await res.json();
      setPosts(Array.isArray(data) ? data : []);
    }
  };

  if (loading) {
    return <div className={styles.page}>Loading...</div>;
  }

  const targetUser = profile?.user;
  const canFollow = Boolean(profile?.can_follow);
  const relationship = profile?.relationship || "none";
  const isSelf = Boolean(profile?.is_self);
  const isFollowing =
    relationship === "accepted" || relationship === "following";
  const isPending = relationship === "pending";

  return (
    <div className={styles.feedContainer}>
      {/* Orb — third one needs a real element since CSS only does ::before / ::after */}
      <div className={styles.orbExtra} />

      <div className={styles.topBar}>
        <div className={styles.topActions}>
          <form className={styles.searchForm} onSubmit={submitSearch}>
            <input
              className={styles.searchInput}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by nickname, email, or ID"
            />
            <button className={styles.searchButton} type="submit">
              Open Profile
            </button>
          </form>
        </div>
      </div>

      <div className={styles.layout}>
        <section className={styles.profileCard}>
          <div className={styles.profileHeader}>
            <div className={styles.avatarBubble}>
              {targetUser?.avatar_path ? (
                <img
                  src={`http://localhost:8080/${targetUser.avatar_path}`}
                  alt="avatar"
                  className={styles.avatarImage}
                />
              ) : (
                avatarFallback(
                  targetUser || {
                    id: 0,
                    first_name: "U",
                    last_name: "",
                    is_public: true,
                    created_at: new Date().toISOString(),
                  },
                )
              )}
            </div>

            <div className={styles.profileCopy}>
              <div className={styles.badgeRow}>
                <span
                  className={
                    profile?.user.is_public
                      ? styles.publicBadge
                      : styles.privateBadge
                  }
                >
                  {profile?.user.is_public
                    ? "Public profile"
                    : "Private profile"}
                </span>

                {isSelf && <span className={styles.selfBadge}>You</span>}
                {isPending && (
                  <span className={styles.pendingBadge}>Request pending</span>
                )}

                {/* 🔥 NEW TOGGLE */}
                {isSelf && (
                  <button
                    className={styles.ghostButton}
                    onClick={togglePrivacy}
                    disabled={updatingPrivacy}
                  >
                    {updatingPrivacy
                      ? "Updating..."
                      : profile?.user.is_public
                        ? "Private"
                        : "Public"}
                  </button>
                )}

                {/* <button
                  className={styles.primaryButton}
                  onClick={() => {
                    setShowPosts(!showPosts);
                    if (!showPosts) loadPosts();
                  }}
                >
                  Posts
                </button> */}
              </div>

              <h2 className={styles.profileName}>
                {targetUser
                  ? `${targetUser.first_name} ${targetUser.last_name}`
                  : "Profile"}
              </h2>

              <p className={styles.profileHandle}>
                {targetUser?.nickname
                  ? `@${targetUser.nickname}`
                  : `User #${targetUser?.id || "?"}`}
              </p>

              <p className={styles.profileBio}>
                {profile?.can_view
                  ? targetUser?.about_me || "No bio added yet."
                  : "This profile is private. Send a follow request to view full details."}
              </p>

              <div className={styles.actionRow}>
                {!isSelf && canFollow && (
                  <button
                    className={styles.primaryButton}
                    onClick={() =>
                      followAction("/api/follow/request", {
                        identifier: activeIdentifier || "",
                      })
                    }
                  >
                    Follow
                  </button>
                )}

                {!isSelf && isFollowing && (
                  <button
                    className={styles.ghostButton}
                    onClick={() =>
                      followAction("/api/follow/unfollow", {
                        identifier: activeIdentifier || "",
                      })
                    }
                  >
                    Unfollow
                  </button>
                )}

                {!isSelf && isPending && (
                  <button className={styles.ghostButton} disabled>
                    Request pending
                  </button>
                )}
              </div>

              {error && <div className={styles.errorText}>{error}</div>}
            </div>
          </div>

          <div className={styles.statsGrid}>
            <div
              className={`${styles.statCard} ${styles.clickable}`}
              onClick={() =>
                setActiveList(activeList === "followers" ? null : "followers")
              }
            >
              <span>Followers</span>
              <strong>{profile?.follower_count ?? 0}</strong>
            </div>

            <div
              className={`${styles.statCard} ${styles.clickable}`}
              onClick={() =>
                setActiveList(activeList === "following" ? null : "following")
              }
            >
              <span>Following</span>
              <strong>{profile?.following_count ?? 0}</strong>
            </div>

            <div
              className={`${styles.statCard} ${styles.clickable}`}
              onClick={() =>
                setActiveList(activeList === "posts" ? null : "posts")
              }
            >
              <span>Posts</span>
              <strong>{profile?.posts_count ?? 0}</strong>
            </div>

            <div
              className={`${styles.statCard} ${styles.clickable}`}
              onClick={() =>
                setActiveList(activeList === "info" ? null : "info")
              }
            >
              <span id={styles.info}>Information</span>
            </div>

            <div className={styles.statCard}>
              <span>Relationship</span>
              <strong>{relationship}</strong>
            </div>
          </div>

          {profile?.can_view && activeList && (
            <div className={styles.splitColumns}>
              {activeList === "followers" && (
                <div>
                  <h3 className={styles.sectionTitle}>Followers</h3>
                  <div className={styles.peopleList}>
                    {(profile.followers?.length ?? 0) === 0 ? (
                      <div className={styles.emptyState}>No followers yet.</div>
                    ) : (
                      profile.followers.map((follower) => (
                        <button
                          key={follower.id}
                          className={styles.personRow}
                          onClick={() => {
                            setQuery(follower.nickname || String(follower.id));
                            setActiveIdentifier(
                              follower.nickname || String(follower.id),
                            );
                          }}
                        >
                          <div className={styles.miniAvatar}>
                            {follower.avatar_path ? (
                              <img
                                src={`http://localhost:8080/${follower.avatar_path}`}
                                alt="avatar"
                                className={styles.miniAvatarImage}
                              />
                            ) : (
                              avatarFallback(follower)
                            )}
                          </div>
                          <div>
                            <strong>
                              {follower.first_name} {follower.last_name}
                            </strong>
                            <p>
                              {follower.nickname
                                ? `@${follower.nickname}`
                                : `User #${follower.id}`}
                            </p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}

              {activeList === "following" && (
                <div>
                  <h3 className={styles.sectionTitle}>Following</h3>
                  <div className={styles.peopleList}>
                    {(profile.following?.length ?? 0) === 0 ? (
                      <div className={styles.emptyState}>
                        Not following anyone yet.
                      </div>
                    ) : (
                      profile.following.map((followed) => (
                        <button
                          key={followed.id}
                          className={styles.personRow}
                          onClick={() => {
                            setQuery(followed.nickname || String(followed.id));
                            setActiveIdentifier(
                              followed.nickname || String(followed.id),
                            );
                          }}
                        >
                          <div className={styles.miniAvatar}>
                            {followed.avatar_path ? (
                              <img
                                src={`http://localhost:8080/${followed.avatar_path}`}
                                alt="avatar"
                                className={styles.miniAvatarImage}
                              />
                            ) : (
                              avatarFallback(followed)
                            )}
                          </div>
                          <div>
                            <strong>
                              {followed.first_name} {followed.last_name}
                            </strong>
                            <p>
                              {followed.nickname
                                ? `@${followed.nickname}`
                                : `User #${followed.id}`}
                            </p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}

              {activeList === "posts" && (
                <div className={styles.postsContainer}>
                  <h3 className={styles.sectionTitle}>Posts</h3>

                  {posts.length === 0 ? (
                    <div className={styles.emptyState}>No posts yet.</div>
                  ) : (
                    posts.map((post) => (
                      <div key={post.id} className={styles.postCard}>
                        <h4>{post.title}</h4>
                        <p>{post.content}</p>

                        {post.image_path && (
                          <img
                            src={`http://localhost:8080/${post.image_path}`}
                            alt="post"
                            className={styles.postImage}
                          />
                        )}

                        <small>{timeLabel(post.created_at)}</small>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeList === "info" && (
                <div className={styles.infoContainer}>
                  <h3 className={styles.sectionTitle}>User Info</h3>

                  <div className={styles.infoGrid}>
                    <div className={styles.infoField}>
                      <span className={styles.infoLabel}>Email</span>
                      <div className={styles.infoValue}>
                        {profile.profile_info.email || "—"}
                      </div>
                    </div>

                    <div className={styles.infoField}>
                      <span className={styles.infoLabel}>Nickname</span>
                      <div className={styles.infoValue}>
                        {profile.profile_info.nickname || "—"}
                      </div>
                    </div>

                    <div className={styles.infoField}>
                      <span className={styles.infoLabel}>First Name</span>
                      <div className={styles.infoValue}>
                        {profile.profile_info.first_name}
                      </div>
                    </div>

                    <div className={styles.infoField}>
                      <span className={styles.infoLabel}>Last Name</span>
                      <div className={styles.infoValue}>
                        {profile.profile_info.last_name}
                      </div>
                    </div>

                    <div className={styles.infoField}>
                      <span className={styles.infoLabel}>Date of Birth</span>
                      <div className={styles.infoValue}>
                        {new Date(
                          profile.profile_info.date_of_birth,
                        ).toLocaleDateString("en-GB", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </div>
                    </div>

                    <div className={styles.infoField}>
                      <span className={styles.infoLabel}>Joined</span>
                      <div className={styles.infoValue}>
                        {timeLabel(profile.profile_info.created_at)}
                      </div>
                    </div>

                    {/* Bio spans full width */}
                    <div
                      className={`${styles.infoField} ${styles.infoFieldFull}`}
                    >
                      <span className={styles.infoLabel}>Bio</span>
                      <div className={styles.infoValue}>
                        {profile.profile_info.about_me || "—"}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {isSelf && (
          <aside className={styles.panelCard}>
            <div className={styles.panelHeader}>
              <button
                className={`${styles.panelButton} ${activeTab === "notifications" ? styles.panelButtonActive : ""}`}
                onClick={() => setActiveTab("notifications")}
              >
                Notifications
                {unreadCount > 0 && (
                  <span className={styles.countBadge}>{unreadCount}</span>
                )}
              </button>
              <button
                className={`${styles.panelButton} ${activeTab === "requests" ? styles.panelButtonActive : ""}`}
                onClick={() => setActiveTab("requests")}
              >
                Requests
              </button>
            </div>

            {panelLoading ? (
              <div className={styles.emptyState}>Loading panel...</div>
            ) : activeTab === "notifications" ? (
              <div className={styles.feedList}>
                <div className={styles.panelToolbar}>
                  <button
                    className={styles.ghostButton}
                    onClick={() =>
                      fetch("/api/notifications/read-all", {
                        method: "POST",
                        credentials: "include",
                      }).then(refreshData)
                    }
                  >
                    Mark all read
                  </button>
                </div>

                {notifications.length === 0 ? (
                  <div className={styles.emptyState}>No notifications yet.</div>
                ) : (
                  notifications.map((item) => (
                    <button
                      key={item.id}
                      className={`${styles.notificationItem} ${
                        item.is_read
                          ? styles.notificationRead
                          : styles.notificationClickable
                      }`}
                      onClick={() => markNotificationRead(item.id)}
                    >
                      <div className={styles.notificationDot} />
                      <div>
                        <strong>
                          {item.actor
                            ? `${item.actor.first_name} ${item.actor.last_name}`
                            : "Someone"}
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
            ) : (
              <div className={styles.feedList}>
                {requests.length === 0 ? (
                  <div className={styles.emptyState}>
                    No pending follow requests.
                  </div>
                ) : (
                  requests.map((request) => (
                    <div key={request.follow_id} className={styles.requestCard}>
                      <div className={styles.requestUser}>
                        <div className={styles.miniAvatar}>
                          {request.follower.avatar_path ? (
                            <img
                              src={`http://localhost:8080/${request.follower.avatar_path}`}
                              alt="avatar"
                              className={styles.miniAvatarImage}
                            />
                          ) : (
                            avatarFallback(request.follower)
                          )}
                        </div>
                        <div>
                          <strong>
                            {request.follower.first_name}{" "}
                            {request.follower.last_name}
                          </strong>
                          <p>
                            {request.follower.nickname
                              ? `@${request.follower.nickname}`
                              : `User #${request.follower.id}`}
                          </p>
                        </div>
                      </div>

                      <div className={styles.requestActions}>
                        <button
                          className={styles.primaryButton}
                          onClick={() =>
                            followAction("/api/follow/requests/accept", {
                              follow_id: request.follow_id,
                            })
                          }
                        >
                          Accept
                        </button>
                        <button
                          className={styles.ghostButton}
                          onClick={() =>
                            followAction("/api/follow/requests/decline", {
                              follow_id: request.follow_id,
                            })
                          }
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
