"use client";
import { useState } from "react";
import PasswordInput from "@/components/auth/passInput";

export default function LoginPage() {
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    identifier: "",
    password: "",
  });

  const handleChange = (e: any) => {
    const { name, value } = e.target;

    setError(""); // clear error while typing

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e: any) => {
    e.preventDefault();

    setError(""); // reset previous error

    try {
      const res = await fetch("http://localhost:8080/api/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(form),
      });

      const data = await res.json();

      if (!res.ok) {
        // ❌ backend returned error
        setError(data.error || "Something went wrong");
        return;
      }

      // ✅ success
      console.log("You are logged!");
    } catch (err) {
      setError("Network error");
    }
  };

  return (
    <div className="auth-content">
      <h1 className="login-title">Welcom Back</h1>

      <form className="login-form" onSubmit={handleSubmit}>
        <div className="input-group">
          <label>Email or Nickname *</label>
          <input
            type="text"
            name="identifier"
            value={form.identifier}
            onChange={handleChange}
            required
          />
        </div>

        <div className="input-group">
          <PasswordInput
            name="password"
            onChange={handleChange}
          />
        </div>

        {error && <p className="error">{error}</p>}

        <button type="submit" className="btn-login">
          Login
        </button>
      </form>
    </div>
  );
}
