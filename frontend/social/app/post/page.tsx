"use client";

import styles from "./post.module.css"; // ✅ FIXED

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";

type User = {
  id: number;
  first_name: string;
  last_name: string;
  avatar_path: string | null;
  nickname?: string | null;
};

type GroupOption = {
  id: string;
  title?: string | null;
  member_status?: string | null;
};

const MAX_TITLE_LENGTH = 50;
const MAX_BODY_LENGTH = 500;

export default function CreatePostPage() {
  const router = useRouter();

  const [audienceOpen, setAudienceOpen] = useState(false);
  const [audience, setAudience] = useState<
    "public" | "followers" | "private" | "group"
  >("public");

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [followers, setFollowers] = useState<User[]>([]);
  const [groups, setGroups] = useState<GroupOption[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState("");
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

    const fetchGroups = async () => {
      const requestedGroupId = new URLSearchParams(window.location.search).get(
        "group_id",
      );

      const res = await fetch("http://localhost:8080/api/groups", {
        credentials: "include",
      });

      if (!res.ok) return;

      const data = await res.json();
      const allowedGroups = Array.isArray(data)
        ? data.filter((group: GroupOption) => group.member_status === "accepted")
        : [];

      setGroups(allowedGroups);

      if (
        requestedGroupId &&
        allowedGroups.some((group: GroupOption) => group.id === requestedGroupId)
      ) {
        setAudience("group");
        setSelectedGroupId(requestedGroupId);
      }
    };

    fetchFollowers();
    fetchGroups();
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

  const audienceLabel =
    audience === "group"
      ? "Sharing with a group"
      : audience === "public"
        ? "Sharing with everyone"
        : `Sharing with ${audience}`;

  const handleSubmit = async () => {
    setError("");

    if (!title.trim()) return setError("Title required");
    if (title.trim().length > MAX_TITLE_LENGTH) {
      return setError(`Title must be ${MAX_TITLE_LENGTH} characters or fewer`);
    }
    if (!body.trim() && !file) return setError("Post cannot be empty");
    if (body.length > MAX_BODY_LENGTH) {
      return setError(`Post must be ${MAX_BODY_LENGTH} characters or fewer`);
    }
    if (audience === "group" && !selectedGroupId) {
      return setError("Select a group");
    }

    try {
      const formData = new FormData();

      formData.append("title", title);
      formData.append("body", body);
      formData.append("privacy", audience);

      if (file) formData.append("media", file);

      if (audience === "group") {
        formData.append("group_id", selectedGroupId);
      }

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

      const responseText = await res.text();
      let data: { message?: string } = {};
      try {
        data = responseText ? JSON.parse(responseText) : {};
      } catch {
        data = { message: responseText };
      }

      if (!res.ok) {
        setError(data.message || "Failed to create post");
        return;
      }

      router.push(audience === "group" ? `/groups/${selectedGroupId}` : "/feed");
    } catch {
      setError("Network error");
    }
  };

  return (
    <div className={styles.containerCreate}>
      <div className={styles.header}>
        <h1 className={styles.pageTitle}>Create Post</h1>
      </div>

      <div className={styles.contentWrapper}>
        <div className={`${styles.postBox} ${file ? styles.withImage : ""}`}>
          <div className={styles.userInfo}>
            <div className={styles.avatarWrapper}>{renderAvatar()}</div>

            <div className={styles.userDetails}>
              <div className={styles.userName}>{user?.first_name || "You"}</div>
              <div className={styles.sharingScope}>{audienceLabel}</div>
            </div>
          </div>

          {/* 🔥 NEW STRUCTURE */}
          <div className={styles.postBody}>
            {/* LEFT: Image */}
            {file && (
              <div className={styles.mediaPreviewWrapper}>
                <div className={styles.mediaPreview}>
                  <img src={URL.createObjectURL(file)} alt="preview" />
                </div>

                <button
                  className={styles.removeImageBtn}
                  onClick={() => {
                    setFile(null);

                    if (fileInputRef.current) {
                      fileInputRef.current.value = ""; // 🔥 THIS is the fix
                    }
                  }}
                >
                  ✕
                </button>
              </div>
            )}

            {/* RIGHT: Inputs */}
            <div className={styles.inputsColumn}>
              <input
                type="text"
                className={styles.titleInput}
                placeholder="Give your post a title..."
                value={title}
                maxLength={MAX_TITLE_LENGTH}
                onChange={(e) => setTitle(e.target.value.slice(0, MAX_TITLE_LENGTH))}
              />

              <div className={styles.textareaWrapper}>
                <textarea
                  className={styles.postInput}
                  placeholder="What's on your mind?"
                  value={body}
                  maxLength={MAX_BODY_LENGTH}
                  onChange={(e) => {
                    const nextBody = e.target.value.slice(0, MAX_BODY_LENGTH);
                    setBody(nextBody);
                    setCharCount(nextBody.length);
                  }}
                />

                <div className={styles.charCountInside}>{charCount}/{MAX_BODY_LENGTH}</div>
              </div>

              <div className={styles.uploadRow}>
                <label className={styles.uploadBox}>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,.gif"
                    hidden
                    onChange={handleFile}
                  />

                  <div className={styles.uploadPlaceholder}>
                    <svg
                      width="26"
                      height="26"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                      <circle cx="8.5" cy="8.5" r="1.5" />
                      <polyline points="21 15 16 10 5 21" />
                    </svg>

                    <p>Add image</p>
                  </div>
                </label>
              </div>

              <div className={styles.postActions}>
                {error && <div className={styles.Cerror}>{error}</div>}
              </div>
            </div>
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
            <button
              onClick={() => {
                setAudience("public");
                setShowPicker(false);
              }}
            >
              Public
            </button>

            <button
              onClick={() => {
                setAudience("followers");
                setShowPicker(false);
              }}
            >
              Followers
            </button>

            <button
              onClick={() => {
                setAudience("group");
                setShowPicker(false);
              }}
            >
              Group
            </button>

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

      {audience === "group" && (
        <div className={styles.groupTargetWrapper}>
          <select
            className={styles.groupSelect}
            value={selectedGroupId}
            onChange={(e) => setSelectedGroupId(e.target.value)}
          >
            <option value="">Select a group</option>
            {groups.map((group) => (
              <option key={group.id} value={group.id}>
                {group.title || "Untitled group"}
              </option>
            ))}
          </select>
        </div>
      )}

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
