"use client";

import styles from "./post.module.css"; // ✅ FIXED

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type User = {
  id: number;
  first_name: string;
  last_name: string;
  avatar_path: string | null;
  nickname?: string | null;
};

export default function CreatePostPage() {
  const router = useRouter();

  const [audienceOpen, setAudienceOpen] = useState(false);
  const [audience, setAudience] = useState<"public" | "followers" | "private">(
    "public",
  );

  const [followers, setFollowers] = useState<User[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<number[]>([]);
  const [showPicker, setShowPicker] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [charCount, setCharCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkSession = async () => {
      const res = await fetch("http://localhost:8080/api/session", {
        credentials: "include",
      });

      if (!res.ok) {
        router.push("/login");
        return;
      }

      setLoading(false);
    };

    const fetchUser = async () => {
      try {
        const res = await fetch("http://localhost:8080/api/current", {
          credentials: "include",
        });

        if (!res.ok) return;

        const data: User = await res.json();
        setUser(data);
      } catch {
        console.log("Failed to fetch user");
      }
    };

    const fetchFollowers = async () => {
      const res = await fetch("http://localhost:8080/api/profile", {
        credentials: "include",
      });

      if (!res.ok) return;

      const data = await res.json();
      setFollowers(data.followers || []);
    };

    fetchFollowers();
    checkSession();
    fetchUser();
  }, []);

  if (loading) return <p>Loading...</p>;

  const renderAvatar = () => {
    if (user?.avatar_path) {
      return (
        <img
          src={`http://localhost:8080/${user.avatar_path}`}
          className={styles.avatarImg}
          alt="avatar"
        />
      );
    }

    const initials =
      (user?.first_name?.[0] || "") + (user?.last_name?.[0] || "");

    return (
      <div className={styles.avatarFallback}>
        {initials.toUpperCase() || "U"}
      </div>
    );
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0]) return;

    const selected = e.target.files[0];

    if (!selected.type.startsWith("image/")) {
      setError("Only images or GIFs allowed");
      return;
    }

    setFile(selected);
  };

  const toggleUser = (id: number) => {
    setSelectedUsers((prev) =>
      prev.includes(id) ? prev.filter((u) => u !== id) : [...prev, id],
    );
  };

  const handleSubmit = async () => {
    setError("");

    if (!title.trim()) return setError("Title required");
    if (!body.trim() && !file) return setError("Post cannot be empty");

    try {
      const formData = new FormData();

      formData.append("title", title);
      formData.append("body", body);
      formData.append("privacy", audience);

      if (file) formData.append("media", file);

      if (audience === "private") {
        selectedUsers.forEach((id) =>
          formData.append("allowed_users", String(id)),
        );
      }

      const res = await fetch("http://localhost:8080/api/create", {
        method: "POST",
        credentials: "include",
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.message || "Failed to create post");
        return;
      }

      router.push("/feed");
    } catch {
      setError("Network error");
    }
  };

  return (
    <div className={styles.containerCreate}>
      <div className={styles.header}>
        <div className={styles.backButton}>
          <span onClick={() => router.push("/feed")}>⇠ Back</span>
        </div>

        <h1 className={styles.pageTitle}>Create Post</h1>

        <div className={styles.headerButtons}>
          <button onClick={() => router.push("/login")}>Logout</button>
        </div>
      </div>

      <div className={styles.contentWrapper}>
        <div className={styles.postBox}>
          <div className={styles.userInfo}>
            {renderAvatar()}

            <div className={styles.userDetails}>
              <div className={styles.userName}>{user?.first_name || "You"}</div>
              <div className={styles.sharingScope}>Sharing with everyone</div>
            </div>
          </div>

          <input
            type="text"
            className={styles.titleInput}
            placeholder="Give your post a title..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <textarea
            className={styles.postInput}
            placeholder="What's on your mind?"
            value={body}
            onChange={(e) => {
              setBody(e.target.value);
              setCharCount(e.target.value.length);
            }}
          />

          {file && (
            <div className={styles.mediaPreview}>
              <img src={URL.createObjectURL(file)} alt="preview" />
            </div>
          )}

          <div className={styles.postActions}>
            <div className={styles.charCount}>{charCount}/3000</div>
            {error && <div className={styles.Cerror}>{error}</div>}
          </div>

          <div className={styles.uploadRow}>
            <input type="file" accept="image/*,.gif" onChange={handleFile} />
          </div>
        </div>
      </div>

      <div className={styles.audienceWrapper}>
        <button
          type="button"
          className={styles.audienceBar}
          onClick={() => setAudienceOpen(!audienceOpen)}
        >
          Audience: <strong>{audience}</strong>
        </button>

        {audienceOpen && (
          <div className={styles.audienceDropdown}>
            <button onClick={() => setAudience("public")}>Public</button>

            <button onClick={() => setAudience("followers")}>Followers</button>

            <button
              onClick={() => {
                setAudience("private");
                setShowPicker(true);
              }}
            >
              Private (choose users)
            </button>
          </div>
        )}
      </div>

      {showPicker && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            <h3>Select allowed users</h3>

            <div className={styles.userList}>
              {followers.map((f) => (
                <div
                  key={f.id}
                  className={`${styles.userRow} ${
                    selectedUsers.includes(f.id) ? styles.selected : ""
                  }`}
                  onClick={() => toggleUser(f.id)}
                >
                  <span>
                    {f.first_name} {f.last_name}
                  </span>
                  <small>@{f.nickname}</small>
                </div>
              ))}
            </div>

            <button
              className={styles.doneButton}
              onClick={() => setShowPicker(false)}
            >
              Done
            </button>
          </div>
        </div>
      )}

      <div className={styles.shareButtonWrapper}>
        <button onClick={handleSubmit} className={styles.shareButton}>
          Share Post
        </button>
      </div>
    </div>
  );
}
