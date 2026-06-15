"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { formatPostDate, timeLabel } from "../profile/page";
import styles from "./feed.module.css";

type Post = {
  id: string;
  user_id: number;
  group_id?: string | null;
  group_title?: string | null;
  group_creator_id?: number | null;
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

type CurrentUser = {
  id: number;
};

export default function FeedPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [posts, setPosts] = useState<Post[]>([]);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);

  const [openComments, setOpenComments] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, Comment[]>>({});
  const [newComment, setNewComment] = useState<Record<string, string>>({});
  const [selectedFile, setSelectedFile] = useState<Record<string, File | null>>({});

  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    const init = async () => {
      const sessionRes = await fetch("http://localhost:8080/api/session", {
        credentials: "include",
      });

      if (!sessionRes.ok) {
        router.push("/login");
        return;
      }

      const [currentRes, res] = await Promise.all([
        fetch("http://localhost:8080/api/current", {
          credentials: "include",
        }),
        fetch("http://localhost:8080/api/posts", {
          credentials: "include",
        }),
      ]);

      if (currentRes.ok) {
        setCurrentUser(await currentRes.json());
      }

      if (!res.ok) {
        setLoading(false);
        return;
      }

      const data = await res.json();
      setPosts(Array.isArray(data) ? data : []);
      setLoading(false);
    };

    init();
  }, []);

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
    Boolean(
      currentUser &&
        (post.user_id === currentUser.id ||
          (post.group_id && post.group_creator_id === currentUser.id)),
    );

  const toggleComments = async (postId: string) => {
    if (openComments === postId) {
      setOpenComments(null);
      return;
    }

    setOpenComments(postId);

    if (!comments[postId]) {
      const res = await fetch(
        `http://localhost:8080/api/posts/${postId}/comments`,
        { credentials: "include" }
      );
      const data = await res.json();
      setComments((prev) => ({ ...prev, [postId]: data }));
    }
  };

  const submitComment = async (postId: string) => {
    const content = newComment[postId] || "";
    const file = selectedFile[postId];
    if (!content.trim() && !file) return;

    const formData = new FormData();
    formData.append("content", content);
    if (file) formData.append("media", file);

    const res = await fetch(
      `http://localhost:8080/api/posts/${postId}/comments`,
      { method: "POST", credentials: "include", body: formData }
    );
    if (!res.ok) return;

    const newCommentData = await res.json();
    setComments((prev) => ({
      ...prev,
      [postId]: [...(prev[postId] || []), newCommentData],
    }));
    setNewComment((prev) => ({ ...prev, [postId]: "" }));
    setSelectedFile((prev) => ({ ...prev, [postId]: null }));
    if (fileInputRefs.current[postId]) {
      fileInputRefs.current[postId]!.value = "";
    }
  };

  if (loading) return <p className={styles.loadingText}>Loading...</p>;

  return (
    <div className={styles.feedContainer}>
      {/* Orb — third one needs a real element since CSS only does ::before / ::after */}
      <div className={styles.orbExtra} />

      {/* ── Posts ── */}
      <div className={styles.feedList}>
        {posts.length === 0 && (
          <p className={styles.emptyState}>No posts yet. Be the first!</p>
        )}

        {posts.map((post) => (
          <div key={post.id} className={styles.postCard}>

            {/* Author row */}
            <div className={styles.postAuthor}>
              {post.avatar_path ? (
                <img
                  src={`http://localhost:8080/${post.avatar_path}`}
                  className={styles.avatarImg}
                  alt={`${post.first_name} ${post.last_name}`}
                />
              ) : (
                <div className={styles.avatarFallback}>
                  {post.first_name?.[0]}{post.last_name?.[0]}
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
              {post.group_id && (
                <span className={styles.groupBadge}>
                  {post.group_title || "Group Post"}
                </span>
              )}
            </div>

            {/* Post content */}
            <h3 className={styles.postTitle}>{post.title}</h3>
            <p className={styles.postContent}>{post.content}</p>

            {post.image_path && (
              <img
                src={`http://localhost:8080/${post.image_path}`}
                className={styles.postImage}
                alt="post media"
              />
            )}

            {/* Footer / actions */}
            <div className={styles.postFooter}>
              <button
                className={`${styles.btnComment} ${openComments === post.id ? styles.active : ""}`}
                onClick={() => toggleComments(post.id)}
              >
                Comments
              </button>
              {canDeletePost(post) && (
                <button
                  className={styles.btnDelete}
                  onClick={() => deletePost(post.id)}
                >
                  <Trash2 size={16} />
                  <span>Delete</span>
                </button>
              )}
            </div>

            {/* ── Comments ── */}
            {openComments === post.id && (
              <div className={styles.commentsSection}>

                {(comments[post.id] || []).map((c) => (
                  <div key={c.id} className={styles.comment}>
                    <div className={styles.commentAuthor}>
                      {c.avatar_path ? (
                        <img
                          src={`http://localhost:8080/${c.avatar_path}`}
                          className={styles.commentAvatarImg}
                          alt={`${c.first_name} ${c.last_name}`}
                        />
                      ) : (
                        <div className={styles.commentAvatarFallback}>
                          {c.first_name?.[0]}{c.last_name?.[0]}
                        </div>
                      )}
                      <span className={styles.commentName}>
                        {c.first_name} {c.last_name}
                      </span>
                    </div>

                    {c.content && (
                      <p className={styles.commentBody}>{c.content}</p>
                    )}

                    {c.image_path && (
                      <img
                        src={`http://localhost:8080/${c.image_path}`}
                        className={styles.commentImage}
                        alt="comment media"
                      />
                    )}

                    <small className={styles.commentTimestamp}>
                      {timeLabel(new Date(c.created_at).toLocaleString())}
                    </small>
                  </div>
                ))}

                {/* Comment input */}
                <div className={styles.commentInputRow}>
                  <input
                    className={styles.commentInputField}
                    value={newComment[post.id] || ""}
                    onChange={(e) =>
                      setNewComment((prev) => ({
                        ...prev,
                        [post.id]: e.target.value,
                      }))
                    }
                    placeholder="Write a comment..."
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        submitComment(post.id);
                      }
                    }}
                  />
                  <div className={styles.commentInputActions}>
                    <div className={styles.fileInputWrapper}>
                      <input
                        type="file"
                        accept="image/*,image/gif"
                        ref={(el) => { fileInputRefs.current[post.id] = el; }}
                        onChange={(e) =>
                          setSelectedFile((prev) => ({
                            ...prev,
                            [post.id]: e.target.files?.[0] || null,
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
          </div>
        ))}
      </div>
    </div>
  );
}
