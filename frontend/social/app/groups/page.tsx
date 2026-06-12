"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./groups.module.css";

type Group = {
  id: string;
  title?: string | null;
  description?: string | null;
  creator_first_name: string;
  creator_last_name: string;
  member_status?: string | null;
  relationship_status?: GroupRelationship;
  member_count: number;
  is_creator: boolean;
  created_at: string;
};

type GroupRelationship = "creator" | "member" | "pending_request" | "invited" | "none";

function groupRelationship(group: Group): GroupRelationship {
  if (group.relationship_status) return group.relationship_status;
  if (group.is_creator) return "creator";
  if (group.member_status === "accepted") return "member";
  if (group.member_status === "pending") return "pending_request";
  if (group.member_status === "invited") return "invited";
  return "none";
}

export default function GroupsPage() {
  const router = useRouter();
  const [groups, setGroups] = useState<Group[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadGroups = async () => {
    const res = await fetch("http://localhost:8080/api/groups", {
      credentials: "include",
    });

    if (res.status === 401) {
      router.push("/login");
      return;
    }

    if (!res.ok) {
      setError("Failed to load groups");
      return;
    }

    const data = await res.json();
    setGroups(Array.isArray(data) ? data : []);
  };

  useEffect(() => {
    const init = async () => {
      await loadGroups();
      setLoading(false);
    };

    init();
  }, []);

  const createGroup = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");

    if (!title.trim()) {
      setError("Title required");
      return;
    }

    const res = await fetch("http://localhost:8080/api/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ title, description }),
    });

    if (!res.ok) {
      setError("Failed to create group");
      return;
    }

    setTitle("");
    setDescription("");
    setShowCreate(false);
    await loadGroups();
  };

  const requestJoin = async (groupId: string) => {
    const res = await fetch(`http://localhost:8080/api/groups/${groupId}/join`, {
      method: "POST",
      credentials: "include",
    });

    if (res.ok) {
      setSelectedGroup(null);
      await loadGroups();
    }
  };

  const cancelJoinRequest = async (groupId: string) => {
    const res = await fetch(`http://localhost:8080/api/groups/${groupId}/join`, {
      method: "DELETE",
      credentials: "include",
    });

    if (res.ok) {
      setSelectedGroup(null);
      await loadGroups();
    }
  };

  const respondInvite = async (groupId: string, accept: boolean) => {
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
      setSelectedGroup(null);
      await loadGroups();
      if (accept) router.push(`/groups/${groupId}`);
    }
  };

  if (loading) return <p className={styles.loadingText}>Loading...</p>;

  const filteredGroups = groups.filter((group) => {
    const query = search.trim().toLowerCase();
    if (!query) return true;

    return `${group.title || ""} ${group.description || ""} ${group.creator_first_name} ${group.creator_last_name}`
      .toLowerCase()
      .includes(query);
  });
  const myGroups = filteredGroups.filter((group) => {
    const relationship = groupRelationship(group);
    return relationship === "creator" || relationship === "member";
  });
  const discoverGroups = filteredGroups.filter((group) => {
    const relationship = groupRelationship(group);
    return relationship !== "creator" && relationship !== "member";
  });

  const openGroup = (group: Group) => {
    const relationship = groupRelationship(group);
    if (relationship === "creator" || relationship === "member") {
      router.push(`/groups/${group.id}`);
      return;
    }
    setSelectedGroup(group);
  };

  const renderGroupCard = (group: Group) => (
    <article
      key={group.id}
      className={`${styles.groupCard} ${
        groupRelationship(group) === "creator" || groupRelationship(group) === "member"
          ? styles.clickableCard
          : styles.lockedCard
      }`}
      onClick={() => openGroup(group)}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") openGroup(group);
      }}
    >
      <div className={styles.groupCardTop}>
        <div className={styles.groupCardVisual}>
          {(group.title || "G").slice(0, 1).toUpperCase()}
        </div>
        <div className={styles.groupCardActions}>
          <span className={styles.groupCount}>{group.member_count} members</span>
          {(groupRelationship(group) === "creator" ||
            groupRelationship(group) === "member") && (
            <button
              className={styles.compactActionButton}
              onClick={(event) => {
                event.stopPropagation();
                router.push(`/groups/${group.id}`);
              }}
            >
              Joined
            </button>
          )}
          {groupRelationship(group) === "none" && (
            <button
              className={styles.compactActionButton}
              onClick={(event) => {
                event.stopPropagation();
                setSelectedGroup(group);
              }}
            >
              Join
            </button>
          )}
          {groupRelationship(group) === "pending_request" && (
            <button
              className={styles.compactDangerButton}
              onClick={(event) => {
                event.stopPropagation();
                cancelJoinRequest(group.id);
              }}
            >
              Cancel Request
            </button>
          )}
          {groupRelationship(group) === "invited" && (
            <button
              className={styles.compactActionButton}
              onClick={(event) => {
                event.stopPropagation();
                setSelectedGroup(group);
              }}
            >
              Invited
            </button>
          )}
        </div>
      </div>

      <div className={styles.groupHeader}>
        <div>
          <h2>{group.title || "Untitled group"}</h2>
          <p>Created by {group.creator_first_name} {group.creator_last_name}</p>
        </div>
      </div>

      <p className={styles.groupDescription}>
        {group.description ||
          "A community space for members to share posts, events, and updates."}
      </p>
    </article>
  );

  return (
    <div className={styles.groupsPage}>
      <div className={styles.orbExtra} />
      <section className={styles.groupsHero}>
        <div>
          <h1>Groups</h1>
          <p>Discover communities, join conversations, and plan events with people who share your interests.</p>
        </div>

        <button type="button" onClick={() => setShowCreate((value) => !value)}>
          {showCreate ? "Close" : "Create group"}
        </button>
      </section>

      <section className={styles.groupsToolbar}>
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search groups"
        />
        <span>{filteredGroups.length} groups</span>
      </section>

      {showCreate && (
        <form onSubmit={createGroup} className={styles.createForm}>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Group title"
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description"
          />
          {error && <span className={styles.errorText}>{error}</span>}
          <button type="submit">Create group</button>
        </form>
      )}

      <section className={styles.groupSection}>
        <div className={styles.groupSectionHeader}>
          <h2>My Groups</h2>
          <span>{myGroups.length}</span>
        </div>
        <div className={styles.groupGrid}>
          {myGroups.length === 0 && (
            <p className={styles.emptyState}>Groups you create, join, or request will appear here.</p>
          )}
          {myGroups.map(renderGroupCard)}
        </div>
      </section>

      <section className={styles.groupSection}>
        <div className={styles.groupSectionHeader}>
          <h2>Discover Groups</h2>
          <span>{discoverGroups.length}</span>
        </div>
        <div className={styles.groupGrid}>
        {filteredGroups.length === 0 && (
          <p className={styles.emptyState}>
            {groups.length === 0 ? "No groups yet." : "No groups match your search."}
          </p>
        )}
        {filteredGroups.length > 0 && discoverGroups.length === 0 && (
          <p className={styles.emptyState}>No new groups to discover right now.</p>
        )}
        {discoverGroups.map(renderGroupCard)}
        </div>
      </section>

      {selectedGroup && (
        <div className={styles.inviteModalOverlay}>
          <div className={styles.inviteModal}>
            <div className={styles.inviteModalHeader}>
              <div>
                <h2>You are not a member of this group.</h2>
                <p>
                  Request to join {selectedGroup.title || "this group"} before
                  viewing posts, members, events, or chat.
                </p>
              </div>
            </div>
            <div className={`${styles.inviteModalForm} ${styles.modalActionStack}`}>
              {groupRelationship(selectedGroup) === "none" && (
                <button
                  type="button"
                  className={styles.sidebarButton}
                  onClick={() => requestJoin(selectedGroup.id)}
                >
                  Request to Join
                </button>
              )}
              {groupRelationship(selectedGroup) === "pending_request" && (
                <>
                  <span className={styles.status}>Pending Request</span>
                  <button
                    type="button"
                    className={styles.subtleDangerButton}
                    onClick={() => cancelJoinRequest(selectedGroup.id)}
                  >
                    Cancel Request
                  </button>
                </>
              )}
              {groupRelationship(selectedGroup) === "invited" && (
                <>
                  <span className={styles.status}>Invited</span>
                  <button
                    type="button"
                    className={styles.sidebarButton}
                    onClick={() => respondInvite(selectedGroup.id, true)}
                  >
                    Accept Invite
                  </button>
                  <button
                    type="button"
                    className={styles.sidebarButtonSecondary}
                    onClick={() => respondInvite(selectedGroup.id, false)}
                  >
                    Decline Invite
                  </button>
                </>
              )}
              <button
                type="button"
                className={`${styles.sidebarButtonSecondary} ${styles.modalCloseButton}`}
                onClick={() => setSelectedGroup(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
