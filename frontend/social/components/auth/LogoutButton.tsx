"use client";

import { useRouter } from "next/navigation";
import { logout } from "./logout";
import styles from "./logoutButton.module.css";

export default function LogoutButton() {
  const router = useRouter();

  const handleLogout = async () => {
    const ok = await logout();

    if (ok) {
      router.push("/login");
    }
  };

  return <button className={styles.logoutBtn} onClick={handleLogout}>Logout</button>;
}