"use client";

import { useRouter } from "next/navigation";
import { logout } from "./logout";

export default function LogoutButton() {
  const router = useRouter();

  const handleLogout = async () => {
    const ok = await logout();

    if (ok) {
      router.push("/login");
    }
  };

  return <button onClick={handleLogout}>Logout</button>;
}