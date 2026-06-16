"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import LogoutButton from "@/components/auth/LogoutButton";
import NotificationBell from "@/components/notifications/NotificationBell";
import ChatNavBadge from "@/components/chat/ChatNavBadge";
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

  const isActivePath = (path: string) =>
    pathname === path || (path !== "/" && pathname.startsWith(`${path}/`));

  return (
    <div>
      {!hideHeader && (
        <header className={styles.header}>
          {/* LEFT */}
          <div className={styles.logo}>Social Network</div>

          {/* RIGHT */}
          <div className={styles.rightSide}>
            <nav className={styles.nav}>
              {navItems.map((item) => (
                <Link
                  key={item.path}
                  href={item.path}
                  className={`${styles.navLink} ${
                    isActivePath(item.path) ? styles.navLinkActive : ""
                  }`}
                >
                  {item.name}
                  {item.path === "/chat" && <ChatNavBadge />}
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
