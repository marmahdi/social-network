"use client";

import { usePathname } from "next/navigation";
import LogoutButton from "@/components/auth/LogoutButton";

export default function ClientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  const hideHeader =
    pathname === "/login" || pathname === "/register";

  return (
    <div className="app-layout">
      {/* HEADER (only for protected pages) */}
      {!hideHeader && (
        <header className="header">
          <LogoutButton />
        </header>
      )}

      {/* PAGE CONTENT */}
      <main>{children}</main>
    </div>
  );
}