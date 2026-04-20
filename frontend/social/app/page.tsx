
// import "./globals.css";

// export default function Home() {
//   return (
//     <div className="page-container">
//       <div className="bg-glow orb-1"></div>
//       <div className="bg-glow orb-2"></div>
//       <div className="bg-glow orb-3"></div>

//       <nav className="navbar">
//         <div className="logo">ONNA</div>
//         <button className="btn-signup">Sign up</button>
//       </nav>

//       <main className="main-content">
//         <section className="hero-section">
//           <h1 className="title">Welcome Back...</h1>
//           <p className="description">
//             The best solutions come from collaboration. Creative thinking opens
//             <br />
//             new possibilities. Simple ideas can have profound impacts.
//           </p>

//           <div className="visuals">
//             <img src="/images/square.png" className="shape shape-1" />
//             <img src="/images/airpods1.png" className="shape shape-2" />
//             <img src="/images/airpods2.png" className="shape shape-3" />
//           </div>
//         </section>

//         <section className="login-section">
//           <div className="login-card">
//             <h2 className="login-title">Login</h2>

//             <form className="login-form">
//               <div className="input-group">
//                 <input type="text" placeholder="Username" required />
//               </div>

//               <div className="input-group">
//                 <input type="password" placeholder="Password" required />
//               </div>

//               <div className="options">
//                 <label className="checkbox-container">
//                   <input type="checkbox" defaultChecked />
//                   <span className="checkmark"></span>
//                   Remember me
//                 </label>
//               </div>

//               <button type="submit" className="btn-login">
//                 Login
//               </button>

//               <a href="#" className="forgot-password">
//                 Forgot Password?
//               </a>

//               <div className="divider">
//                 <span>Or</span>
//               </div>

//               <div className="social-login">
//                 <button type="button" className="social-btn google">
//                   <svg viewBox="0 0 24 24" width="24" height="24">
//                     <path
//                       fill="#EA4335"
//                       d="M12 5.04c1.94 0 3.51.68 4.75 1.81l3.51-3.51C18.1 1.34 15.3 0 12 0 7.33 0 3.3 2.69 1.3 6.64l4.12 3.2C6.4 7.29 8.97 5.04 12 5.04z"
//                     />
//                     <path
//                       fill="#4285F4"
//                       d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.86 3c2.26-2.09 3.56-5.17 3.56-8.82z"
//                     />
//                     <path
//                       fill="#FBBC05"
//                       d="M5.42 14.16c-.22-.66-.35-1.36-.35-2.16s.13-1.5.35-2.16L1.3 6.64C.47 8.28 0 10.08 0 12s.47 3.72 1.3 5.36l4.12-3.2z"
//                     />
//                     <path
//                       fill="#34A853"
//                       d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.03 0-5.6-2.25-6.52-5.28l-4.12 3.2C3.3 21.31 7.33 24 12 24z"
//                     />
//                   </svg>
//                 </button>

//                 <button type="button" className="social-btn facebook">
//                   <svg
//                     viewBox="0 0 24 24"
//                     width="24"
//                     height="24"
//                     fill="#1877F2"
//                   >
//                     <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
//                   </svg>
//                 </button>
//               </div>
//             </form>
//           </div>
//         </section>
//       </main>
//     </div>
//   );
// }

import { redirect } from "next/navigation";

export default function Home() {
  redirect("/login");
}