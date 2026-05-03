"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import PasswordInput from "@/components/auth/passInput";
import styles from "../auth.module.css";


export default function Register() {
  const router = useRouter();

  const [form, setForm] = useState({
    email: "",
    password: "",
    first_name: "",
    last_name: "",
    date_of_birth: "",
    nickname: "",
    about_me: "",
    avatar: null as File | null, // ✅ added here
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleChange = (e: any) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));

    setErrors((prev) => {
      const newErrors = { ...prev };
      delete newErrors[name];
      return newErrors;
    });
  };

  const handleSubmit = async (e: any) => {
    e.preventDefault();

    const formData = new FormData();

    // append all fields
    Object.entries(form).forEach(([key, value]) => {
      if (key === "avatar") {
        if (value) formData.append("avatar", value);
      } else {
        formData.append(key, value as string);
      }
    });

    try {
      const res = await fetch("http://localhost:8080/api/register", {
        method: "POST",
        body: formData, // ❗ no JSON, no headers
      });

      const data = await res.json();
      if (!res.ok) {
        setErrors(data.errors || {});
        return;
      }

      if (data.message === "User created") {
        router.push("/login");
      }
      console.log(data);
    } catch (err) {
      console.error(err);
    }
  };


return (
  <>
    <h1 className={styles.loginTitle}>Create account</h1>
    <p className={styles.subtitle}>Join the community today</p>

    <form onSubmit={handleSubmit} className={styles.formScroll}>
      {/* Avatar */}
      <div className={styles.avatarUpload}>
        <label htmlFor="avatarInput" className={styles.avatarCircle}>
          {form.avatar ? (
            <img
              src={URL.createObjectURL(form.avatar)}
              alt="avatar"
              className={styles.avatarPreview}
            />
          ) : (
            <div className={styles.avatarPlaceholder}>
              <svg
                width="28"
                height="28"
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
            </div>
          )}
        </label>

        <input
          id="avatarInput"
          type="file"
          accept="image/*"
          hidden
          onChange={(e) =>
            setForm({
              ...form,
              avatar: e.target.files?.[0] || null,
            })
          }
        />

        <span className={styles.avatarHint}>Optional</span>
      </div>

      {/* First + Last name */}
      <div className={styles.row}>
        <div className={styles.inputGroup}>
          <label>First Name *</label>
          <input name="first_name" onChange={handleChange} />
          {errors.first_name && (
            <p className={styles.error}>{errors.first_name}</p>
          )}
        </div>

        <div className={styles.inputGroup}>
          <label>Last Name *</label>
          <input name="last_name" onChange={handleChange} />
          {errors.last_name && (
            <p className={styles.error}>{errors.last_name}</p>
          )}
        </div>
      </div>

      {/* Email */}
      <div className={styles.inputGroup}>
        <label>Email *</label>
        <input name="email" onChange={handleChange} />
        {errors.email && <p className={styles.error}>{errors.email}</p>}
      </div>

      {/* Password */}
      <div className={styles.inputGroup}>
        <PasswordInput name="password" onChange={handleChange} />
        {errors.password && <p className={styles.error}>{errors.password}</p>}
      </div>

      {/* DOB */}
      <div className={styles.inputGroup}>
        <label>Date of Birth *</label>
        <input type="date" name="date_of_birth" onChange={handleChange} />
        {errors.date_of_birth && (
          <p className={styles.error}>{errors.date_of_birth}</p>
        )}
      </div>

      {/* Nickname */}
      <div className={styles.inputGroup}>
        <label>Nickname (optional)</label>
        <input name="nickname" onChange={handleChange} />
        {errors.nickname && (
          <p className={styles.error}>{errors.nickname}</p>
        )}
      </div>

      {/* About */}
      <div className={styles.inputGroup}>
        <label>About Me (optional)</label>
        <textarea name="about_me" onChange={handleChange} />
      </div>

      {/* Submit */}
      <button type="submit" className={styles.btnLogin}>
        Create Account
      </button>

      <p className={styles.switch}>
        Already have an account?{" "}
        <span onClick={() => router.push("/login")}>Sign in</span>
      </p>
    </form>
  </>
);
}
