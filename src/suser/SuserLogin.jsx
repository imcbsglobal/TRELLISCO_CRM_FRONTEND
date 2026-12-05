import { useState } from "react";
import { login, setToken } from "./api";

export default function SuserLogin({ onSuccess }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await login(username, password);
      setToken(data.token);
      onSuccess(data.username);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="su-login-wrap">
      <form className="su-login" onSubmit={submit}>
        <h1>Super admin</h1>
        <p className="su-muted">Sign in to continue.</p>

        <label htmlFor="su-user">Username</label>
        <input id="su-user" type="text" autoComplete="username"
          value={username} onChange={(e) => setUsername(e.target.value)} required />

        <label htmlFor="su-pass">Password</label>
        <input id="su-pass" type="password" autoComplete="current-password"
          value={password} onChange={(e) => setPassword(e.target.value)} required />

        {error && <div className="su-error" role="alert">{error}</div>}

        <button type="submit" disabled={loading}>
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}