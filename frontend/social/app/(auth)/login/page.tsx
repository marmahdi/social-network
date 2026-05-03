"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import PasswordInput from "@/components/auth/passInput";
import styles from "../auth.module.css";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    identifier: "",
    password: "",
  });

  const handleChange = (e: any) => {
    const { name, value } = e.target;

    setError("");

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e: any) => {
    e.preventDefault();
    setError("");

    try {
      const res = await fetch("http://localhost:8080/api/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(form),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Login failed");
        return;
      }

      const sessionRes = await fetch("http://localhost:8080/api/session", {
        method: "GET",
        credentials: "include",
      });

      if (!sessionRes.ok) {
        setError("Session validation failed");
        return;
      }

      router.push("/feed");
    } catch {
      setError("Network error");
    }
  };

  return (
    <div className={styles.authContent}>
      <h1 className={styles.loginTitle}>Welcome Back</h1>

      <form className={styles.loginForm} onSubmit={handleSubmit}>
        <div className={styles.inputGroup}>
          <label>Email or Nickname *</label>
          <input
            type="text"
            name="identifier"
            value={form.identifier}
            onChange={handleChange}
            required
          />
        </div>

        <div className={styles.inputGroup}>
          <PasswordInput name="password" onChange={handleChange} />
        </div>

        {error && <p className={styles.errorText}>{error}</p>}

        <button type="submit" className={styles.btnLogin}>
          Login
        </button>
      </form>
    </div>
  );
}