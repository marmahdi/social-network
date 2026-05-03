"use client";

import { usePathname, useRouter } from "next/navigation";
import styles from "./auth.module.css";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const isLogin = pathname === "/login";
  const isRegister = pathname === "/register";

  return (
    <div className={styles.pageContainer}>
      {/* Background orbs */}
      <div className={`${styles.bgGlow} ${styles.orb1}`} />
      <div className={`${styles.bgGlow} ${styles.orb2}`} />
      <div className={`${styles.bgGlow} ${styles.orb3}`} />

      <main className={styles.mainContent}>
        {/* LEFT HERO SECTION */}
        <section className={styles.heroSection}>
          <h1 className={styles.title}>
            Your world, <br />
            <span className={styles.highlight}>connected!</span>
          </h1>

          <p className={styles.description}>
            Share moments, discover communities, and build meaningful
            connections with people who matter.
          </p>

          <div className={styles.visuals}>
            <img src="/images/square.png" className={`${styles.shape} ${styles.shape1}`} />
            <img src="/images/airpods1.png" className={`${styles.shape} ${styles.shape2}`} />
            <img src="/images/airpods2.png" className={`${styles.shape} ${styles.shape3}`} />
          </div>
        </section>

        {/* RIGHT AUTH SECTION */}
        <section className={styles.loginSection}>
          <div className={styles.loginCard}>

            {/* SWITCH BUTTONS */}
            <div className={styles.authSwitch}>
              <button
                className={`${styles.authBtn} ${isLogin ? styles.active : ""}`}
                onClick={() => router.push("/login")}
              >
                Login
              </button>

              <button
                className={`${styles.authBtn} ${isRegister ? styles.active : ""}`}
                onClick={() => router.push("/register")}
              >
                Register
              </button>
            </div>

            {/* PAGE CONTENT */}
            {children}
          </div>
        </section>
      </main>
    </div>
  );
}