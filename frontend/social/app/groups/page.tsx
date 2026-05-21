"use client";

import Link from "next/link";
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
  member_count: number;
  is_creator: boolean;
  created_at: string;
};

export default function GroupsPage() {
  const router = useRouter();
  const [groups, setGroups] = useState<Group[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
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
    await loadGroups();
  };

  const requestJoin = async (groupId: string) => {
    const res = await fetch(`http://localhost:8080/api/groups/${groupId}/join`, {
      method: "POST",
      credentials: "include",
    });

    if (res.ok) await loadGroups();
  };

  if (loading) return <p className={styles.loadingText}>Loading...</p>;

  return (
    <div className={styles.groupsPage}>
      <section className={styles.createPanel}>
        <div>
          <h1>Groups</h1>
          <p>Create a space, invite people, and plan events together.</p>
        </div>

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
      </section>

      <section className={styles.groupGrid}>
        {groups.length === 0 && (
          <p className={styles.emptyState}>No groups yet.</p>
        )}

        {groups.map((group) => (
          <article key={group.id} className={styles.groupCard}>
            <div className={styles.groupHeader}>
              <div>
                <h2>{group.title || "Untitled group"}</h2>
                <p>
                  By {group.creator_first_name} {group.creator_last_name}
                </p>
              </div>
              <span>{group.member_count} members</span>
            </div>

            {group.description && <p>{group.description}</p>}

            <div className={styles.cardActions}>
              <Link href={`/groups/${group.id}`}>Open</Link>
              {!group.is_creator && !group.member_status && (
                <button onClick={() => requestJoin(group.id)}>
                  Request to join
                </button>
              )}
              {group.member_status && (
                <span className={styles.status}>{group.member_status}</span>
              )}
              {group.is_creator && <span className={styles.status}>creator</span>}
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
