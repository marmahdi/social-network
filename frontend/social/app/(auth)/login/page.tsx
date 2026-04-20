export default function LoginPage() {
  return (
    <>
    <div className="auth-content">
      <h2 className="login-title">Login</h2>

      <form className="login-form">
        <div className="input-group">
          <input
            type="text"
            placeholder="Email or Nickname"
            required
          />
        </div>

        <div className="input-group">
          <input type="password" placeholder="Password" required />
        </div>

        <button type="submit" className="btn-login">
          Login
        </button>
      </form>
      </div>
    </>
  );
}