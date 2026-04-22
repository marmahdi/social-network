"use client";

// import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import "../globals.css";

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
    <div className="page-container">
      <div className="bg-glow orb-1"></div>
      <div className="bg-glow orb-2"></div>
      <div className="bg-glow orb-3"></div>

      {/* <nav className="navbar">
        <div className="logo">ONNA</div>
      </nav> */}

      <main className="main-content">
        <section className="hero-section">
          <h1 className="title">
            Your world, <br></br><span className="highlight">connected!</span>
          </h1>{" "}
          <p className="description">
            Share moments, discover communities, and build meaningful
            connections with people who matter.
          </p>
          <div className="visuals">
            <img src="/images/square.png" className="shape shape-1" />
            <img src="/images/airpods1.png" className="shape shape-2" />
            <img src="/images/airpods2.png" className="shape shape-3" />
          </div>
        </section>

        <section className="login-section">
          <div className="login-card">
            {/* 🔥 SWITCH TABS */}
            <div className="auth-switch">
              <button
                className={`auth-btn ${isLogin ? "active" : ""}`}
                onClick={() => router.push("/login")}
              >
                Login
              </button>

              <button
                className={`auth-btn ${isRegister ? "active" : ""}`}
                onClick={() => router.push("/register")}
              >
                Register
              </button>
            </div>

            {children}
          </div>
        </section>
      </main>
    </div>
  );
}
