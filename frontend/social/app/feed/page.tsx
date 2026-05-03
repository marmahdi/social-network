"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Post = {
  id: string;
  user_id: number;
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

export default function FeedPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [posts, setPosts] = useState<Post[]>([]);

  const [openComments, setOpenComments] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, Comment[]>>({});

  const [newComment, setNewComment] = useState<Record<string, string>>({});
  const [selectedFile, setSelectedFile] = useState<Record<string, File | null>>({});

  useEffect(() => {
    const init = async () => {
      const sessionRes = await fetch("http://localhost:8080/api/session", {
        credentials: "include",
      });

      if (!sessionRes.ok) {
        router.push("/login");
        return;
      }

      const res = await fetch("http://localhost:8080/api/posts");
      if (!res.ok) return;

      const data = await res.json();
      setPosts(data);

      setLoading(false);
    };

    init();
  }, []);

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

      setComments((prev) => ({
        ...prev,
        [postId]: data,
      }));
    }
  };

  const submitComment = async (postId: string) => {
    const content = newComment[postId] || "";
    const file = selectedFile[postId];

    if (!content.trim() && !file) return;

    const formData = new FormData();
    formData.append("content", content);

    if (file) {
      formData.append("media", file);
    }

    const res = await fetch(
      `http://localhost:8080/api/posts/${postId}/comments`,
      {
        method: "POST",
        credentials: "include",
        body: formData,
      }
    );

    if (!res.ok) return;

    const newCommentData = await res.json();

    setComments((prev) => ({
      ...prev,
      [postId]: [...(prev[postId] || []), newCommentData],
    }));

    setNewComment((prev) => ({ ...prev, [postId]: "" }));
    setSelectedFile((prev) => ({ ...prev, [postId]: null }));
  };

  if (loading) return <p>Loading...</p>;

  return (
    <div style={{ padding: "20px" }}>
      <h1>Feed</h1>

      <button onClick={() => router.push("/post")}>Create Post</button>

      {posts.map((post) => (
        <div
          key={post.id}
          style={{
            border: "1px solid #ccc",
            padding: "15px",
            marginBottom: "15px",
            borderRadius: "10px",
          }}
        >
          {/* USER HEADER */}
          <div style={{ display: "flex", gap: "10px" }}>
            {post.avatar_path ? (
              <img
                src={`http://localhost:8080/${post.avatar_path}`}
                style={{ width: 40, height: 40, borderRadius: "50%" }}
              />
            ) : (
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: "50%",
                  background: "#ccc",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {post.first_name?.[0]}
                {post.last_name?.[0]}
              </div>
            )}

            <strong>
              {post.first_name} {post.last_name}
            </strong>
          </div>

          {/* POST */}
          <h3>{post.title}</h3>
          <p>{post.content}</p>

          {post.image_path && (
            <img
              src={`http://localhost:8080/${post.image_path}`}
              style={{ maxWidth: "100%", borderRadius: 8 }}
            />
          )}

          <small>
            {new Date(post.created_at).toLocaleString()}
          </small>

          {/* COMMENTS BUTTON */}
          <div style={{ marginTop: "10px" }}>
            <button onClick={() => toggleComments(post.id)}>
              Comments
            </button>
          </div>

          {/* COMMENTS SECTION */}
          {openComments === post.id && (
            <div style={{ marginTop: "10px" }}>
              {(comments[post.id] || []).map((c) => (
                <div key={c.id} style={{ marginBottom: 12 }}>
                  <div style={{ display: "flex", gap: 8 }}>
                    {c.avatar_path ? (
                      <img
                        src={`http://localhost:8080/${c.avatar_path}`}
                        style={{ width: 30, height: 30, borderRadius: "50%" }}
                      />
                    ) : (
                      <div
                        style={{
                          width: 30,
                          height: 30,
                          borderRadius: "50%",
                          background: "#ddd",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        {c.first_name?.[0]}
                        {c.last_name?.[0]}
                      </div>
                    )}

                    <strong>
                      {c.first_name} {c.last_name}
                    </strong>
                  </div>

                  {c.content && (
                    <p style={{ marginLeft: 38 }}>{c.content}</p>
                  )}

                  {c.image_path && (
                    <img
                      src={`http://localhost:8080/${c.image_path}`}
                      style={{
                        marginLeft: 38,
                        maxWidth: 200,
                        borderRadius: 8,
                      }}
                    />
                  )}

                  <small style={{ marginLeft: 38 }}>
                    {new Date(c.created_at).toLocaleString()}
                  </small>
                </div>
              ))}

              {/* INPUT */}
              <input
                value={newComment[post.id] || ""}
                onChange={(e) =>
                  setNewComment((prev) => ({
                    ...prev,
                    [post.id]: e.target.value,
                  }))
                }
                placeholder="Write comment..."
                style={{ width: "100%", marginTop: 8 }}
              />

              <input
                type="file"
                accept="image/*,image/gif"
                onChange={(e) =>
                  setSelectedFile((prev) => ({
                    ...prev,
                    [post.id]: e.target.files?.[0] || null,
                  }))
                }
              />

              <button onClick={() => submitComment(post.id)}>
                Send
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}