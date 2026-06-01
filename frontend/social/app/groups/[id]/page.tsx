"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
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
};

type User = {
  id: number;
  first_name: string;
  last_name: string;
  nickname?: string | null;
  avatar_path?: string | null;
};

type JoinRequest = {
  membership_id: string;
  user: User;
  created_at: string;
};

type EventItem = {
  id: string;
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
  title: string;
  content: string;
  created_at: string;
  first_name: string;
  last_name: string;
};

type GroupMember = {
  membership_id: string;
  user: User;
  status: string;
  role: "creator" | "member";
  created_at: string;
};

function userInitials(user: User) {
  return `${user.first_name?.[0] || ""}${user.last_name?.[0] || ""}`.toUpperCase();
}

function GroupMembersEmptyState({ onInvite }: { onInvite: () => void }) {
  return (
    <div className={styles.memberEmptyCard}>
      <div className={styles.memberEmptyInner}>
        <div className={styles.avatarStack}>
          <div className={styles.emptyAvatar} />
          <div className={styles.emptyAvatarAlt} />
          <div className={styles.emptyAvatarDark} />
        </div>

        <h3>No Members Yet</h3>
        <p>Invite users to join this group and collaborate.</p>

        <button type="button" onClick={onInvite}>
          Invite Members
        </button>
      </div>
    </div>
  );
}

export default function GroupDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const groupId = params.id;

  const [group, setGroup] = useState<Group | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [joinRequests, setJoinRequests] = useState<JoinRequest[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [inviteUserId, setInviteUserId] = useState("");
  const [eventTitle, setEventTitle] = useState("");
  const [eventDescription, setEventDescription] = useState("");
  const [eventTime, setEventTime] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [error, setError] = useState("");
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
    return data as Group;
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
      if (loadedGroup?.member_status === "accepted") await loadMemberData();
      if (loadedGroup?.is_creator) await loadJoinRequests();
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

  const acceptedMembers = members.filter((member) => member.status === "accepted");
  const extraMembers = acceptedMembers.filter((member) => member.role !== "creator");
  const pendingInvites = members.filter((member) => member.status === "invited");
  const inviteCandidates = users.filter((user) => {
    const query = userSearch.trim().toLowerCase();
    const alreadyInGroup = members.some((member) => member.user.id === user.id);
    const label = `${user.first_name} ${user.last_name} ${user.nickname || ""}`.toLowerCase();
    return !alreadyInGroup && (!query || label.includes(query));
  });

  if (loading) return <p className={styles.loadingText}>Loading...</p>;
  if (!group) return <p className={styles.loadingText}>{error || "Group not found"}</p>;

  return (
    <div className={styles.detailPage}>
      <Link className={styles.backLink} href="/groups">
        Back to groups
      </Link>

      <header className={styles.detailHeader}>
        <div>
          <h1>{group.title || "Untitled group"}</h1>
          <p>
            Created by {group.creator_first_name} {group.creator_last_name} ·{" "}
            {group.member_count} members
          </p>
          {group.description && <p>{group.description}</p>}
        </div>

        <div className={styles.actionRow}>
          {!group.is_creator && !group.member_status && (
            <button onClick={requestJoin}>Request to join</button>
          )}
          {isInvited && (
            <>
              <button onClick={() => respondInvite(true)}>Accept invite</button>
              <button onClick={() => respondInvite(false)}>Decline invite</button>
            </>
          )}
          {group.is_creator && <span className={styles.status}>creator</span>}
          {group.member_status && (
            <span className={styles.status}>{group.member_status}</span>
          )}
        </div>
      </header>

      {!isMember ? (
        <section className={styles.detailPanel}>
          <h2>Members only</h2>
          <p className={styles.emptyState}>
            Events and posts are visible after your membership is accepted.
          </p>
        </section>
      ) : (
        <div className={styles.detailLayout}>
          <main className={styles.sectionStack}>
            <section className={styles.detailPanel}>
              <h2>Events</h2>
              <div className={styles.eventList}>
                {events.length === 0 && (
                  <p className={styles.emptyState}>No events yet.</p>
                )}
                {events.map((item) => (
                  <article className={styles.eventItem} key={item.id}>
                    <h3>{item.title || "Untitled event"}</h3>
                    {item.description && <p>{item.description}</p>}
                    <p className={styles.eventMeta}>
                      {item.event_time
                        ? new Date(item.event_time).toLocaleString()
                        : "Time not set"}{" "}
                      · {item.going_count} going · {item.not_going_count} not going
                    </p>
                    <div className={styles.rsvpRow}>
                      <button onClick={() => rsvp(item.id, "going")}>
                        Going{item.my_response === "going" ? " selected" : ""}
                      </button>
                      <button onClick={() => rsvp(item.id, "not_going")}>
                        Not going
                        {item.my_response === "not_going" ? " selected" : ""}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <section className={styles.detailPanel}>
              <h2>Chat</h2>
              <GroupChat groupId={groupId} />
            </section>

            <section className={`${styles.detailPanel} ${styles.postsPanel}`}>
              <h2>Posts</h2>
              <div className={styles.postList}>
                {posts.length === 0 && (
                  <p className={styles.emptyState}>No group posts yet.</p>
                )}
                {posts.map((post) => (
                  <article className={styles.postItem} key={post.id}>
                    <h3>{post.title}</h3>
                    <p>{post.content}</p>
                    <p className={styles.postMeta}>
                      {post.first_name} {post.last_name} ·{" "}
                      {new Date(post.created_at).toLocaleString()}
                    </p>
                  </article>
                ))}
              </div>
            </section>
          </main>

          <aside className={styles.sidePanel}>
            <section className={styles.sidebarCard}>
              <div className={styles.sidebarHeadingRow}>
                <h2>Group Members</h2>
                <span>{acceptedMembers.length}</span>
              </div>

              {extraMembers.length === 0 ? (
                <GroupMembersEmptyState onInvite={() => setInviteOpen(true)} />
              ) : (
                <div className={styles.memberList}>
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
                    </div>
                  ))}
                  <button
                    type="button"
                    className={styles.inviteMembersButton}
                    onClick={() => setInviteOpen(true)}
                  >
                    Invite Members
                  </button>
                </div>
              )}
            </section>

            <section className={styles.sidebarCard}>
              <div className={styles.sidebarHeadingRow}>
                <h2>Pending Invites</h2>
                <span>{pendingInvites.length}</span>
              </div>
              {pendingInvites.length === 0 ? (
                <p className={styles.emptyState}>No pending invites.</p>
              ) : (
                <div className={styles.memberList}>
                  {pendingInvites.map((member) => (
                    <div className={styles.memberRow} key={member.membership_id}>
                      <div className={styles.memberAvatar}>
                        <span>{userInitials(member.user)}</span>
                      </div>
                      <div className={styles.memberInfo}>
                        <strong>
                          {member.user.first_name} {member.user.last_name}
                        </strong>
                        <small>Invited</small>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {group.is_creator && (
              <section className={styles.sidebarCard}>
                <h2>Join requests</h2>
                <div className={styles.requestList}>
                  {joinRequests.length === 0 && (
                    <p className={styles.emptyState}>No pending requests.</p>
                  )}
                  {joinRequests.map((request) => (
                    <div className={styles.requestItem} key={request.membership_id}>
                      <p>
                        {request.user.first_name} {request.user.last_name}
                      </p>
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
            )}

            <section className={styles.sidebarCard}>
              <h2>Create event</h2>
              <form className={styles.eventForm} onSubmit={createEvent}>
                <input
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  placeholder="Event title"
                />
                <input
                  type="datetime-local"
                  value={eventTime}
                  onChange={(e) => setEventTime(e.target.value)}
                />
                <textarea
                  value={eventDescription}
                  onChange={(e) => setEventDescription(e.target.value)}
                  placeholder="Description"
                />
                <button type="submit">Create event</button>
              </form>
            </section>

            <section className={styles.sidebarCard}>
              <h2>Post to group</h2>
              <p className={styles.sidebarHelp}>
                Use the regular post composer with this group selected.
              </p>
              <button className={styles.sidebarButton} onClick={goToGroupPost}>
                Create post
              </button>
            </section>
          </aside>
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
                Send invite
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
