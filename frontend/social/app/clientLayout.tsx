"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import LogoutButton from "@/components/auth/LogoutButton";
import styles from "./clientLayout.module.css";

export default function ClientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  const hideHeader =
    pathname === "/login" || pathname === "/register";

  const navItems = [
    { name: "Feed", path: "/feed" },
    { name: "Post", path: "/post" },
    { name: "Chat", path: "/chat" },
    { name: "Profile", path: "/profile" },
  ];

  return (
    <div>
      {!hideHeader && (
        <header className={styles.header}>
          {/* LOGO */}
          <div className={styles.logo}>Social</div>

          {/* NAV (current page removed completely) */}
          <nav className={styles.nav}>
            {navItems
              .filter((item) => item.path !== pathname)
              .map((item) => (
                <Link key={item.path} href={item.path}>
                  <button className={styles.navButton}>
                    {item.name}
                  </button>
                </Link>
              ))}
          </nav>

          {/* RIGHT SIDE */}
          <div className={styles.actions}>
            <LogoutButton />
          </div>
        </header>
      )}

      <main>{children}</main>
    </div>
  );
}