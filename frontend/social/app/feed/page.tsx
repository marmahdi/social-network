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

export default function FeedPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [posts, setPosts] = useState<Post[]>([]);

  useEffect(() => {
    const init = async () => {
      const sessionRes = await fetch("http://localhost:8080/api/session", {
        credentials: "include",
      });

      if (!sessionRes.ok) {
        router.push("/login");
        return;
      }

      try {
        const res = await fetch("http://localhost:8080/api/posts");

        if (!res.ok) {
          console.log("Failed to fetch posts");
          return;
        }

        const data = await res.json();
        setPosts(data);
      } catch {
        console.log("Error fetching posts");
      }

      setLoading(false);
    };

    init();
  }, []);

  if (loading) return <p>Loading...</p>;

  return (
    <div style={{ padding: "20px" }}>
      <h1>Feed</h1>

      {/* <button onClick={logout}>Logout</button> */}

      <button onClick={() => router.push("/post")}>Create Post</button>

      <div style={{ marginTop: "20px" }}>
        {posts.length === 0 && <p>No posts yet</p>}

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
            {/* ================= USER HEADER ================= */}
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              {/* AVATAR */}
              {post.avatar_path ? (
                <img
                  src={`http://localhost:8080/${post.avatar_path}`}
                  alt="avatar"
                  style={{
                    width: "40px",
                    height: "40px",
                    borderRadius: "50%",
                    objectFit: "cover",
                  }}
                />
              ) : (
                <div
                  style={{
                    width: "40px",
                    height: "40px",
                    borderRadius: "50%",
                    background: "#ccc",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: "bold",
                  }}
                >
                  {post.first_name?.[0]}
                  {post.last_name?.[0]}
                </div>
              )}

              {/* NAME */}
              <div>
                <strong>
                  {post.first_name} {post.last_name}
                </strong>
              </div>
            </div>

            {/* ================= POST CONTENT ================= */}
            <h3 style={{ marginTop: "10px" }}>{post.title}</h3>
            <p>{post.content}</p>

            {/* IMAGE */}
            {post.image_path && (
              <img
                src={`http://localhost:8080/${post.image_path}`}
                alt="post"
                style={{
                  maxWidth: "100%",
                  marginTop: "10px",
                  borderRadius: "8px",
                }}
              />
            )}

            <small>{new Date(post.created_at).toLocaleString()}</small>
          </div>
        ))}
      </div>
    </div>
  );
}
