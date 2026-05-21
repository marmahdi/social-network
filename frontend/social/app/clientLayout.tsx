"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import LogoutButton from "@/components/auth/LogoutButton";
import NotificationBell from "@/components/notifications/NotificationBell";
import styles from "./clientLayout.module.css";

export default function ClientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  const hideHeader = pathname === "/login" || pathname === "/register";

  const navItems = [
    { name: "Feed", path: "/feed" },
    { name: "Post", path: "/post" },
    { name: "Groups", path: "/groups" },
    { name: "Chat", path: "/chat" },
    { name: "Profile", path: "/profile" },
  ];

  return (
    <div>
      {!hideHeader && (
        <header className={styles.header}>
          {/* LEFT */}
          <div className={styles.logo}>Social Network</div>

          {/* RIGHT */}
          <div className={styles.rightSide}>
            <nav className={styles.nav}>
              {navItems
                .filter((item) => item.path !== pathname)
                .map((item) => (
                  <Link key={item.path} href={item.path}>
                    <button className={styles.navButton}>{item.name}</button>
                  </Link>
                ))}

              <NotificationBell />
              <LogoutButton />
            </nav>
          </div>
        </header> 
      )}

      <main>{children}</main>
    </div>
  );
}
