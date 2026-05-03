"use client";

import { useState } from "react";
import styles from "@/app/(auth)/auth.module.css"; // ✅ import module

type Props = {
  name: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
};

export default function PasswordInput({ name, onChange }: Props) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className={styles.inputGroup}>
      <label>Password *</label>

      <div className={styles.passwordWrapper}>
        <input
          type={showPassword ? "text" : "password"}
          name={name}
          onChange={onChange}
        />

        <span
          className={styles.passwordIcon}
          onClick={() => setShowPassword((p) => !p)}
        >
          {showPassword ? <EyeIcon /> : <EyeOffIcon />}
        </span>
      </div>
    </div>
  );
}

const EyeIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"
    viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const EyeOffIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"
    viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-7 0-11-7-11-7" />
    <path d="M1 1l22 22" />
  </svg>
);