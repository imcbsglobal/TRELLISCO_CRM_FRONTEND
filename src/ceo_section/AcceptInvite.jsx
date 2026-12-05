import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CENTRAL_USERS_API } from "../../config/env";

// Backend address comes from VITE_API_URL in .env (it already ends in /api).
const ACCEPT_URL = `${CENTRAL_USERS_API}/user-management/invitations/accept/`;

const CSS = `
.ai-root { min-height:100vh; display:grid; place-items:center; background:#f1f5f2; padding:24px;
  font-family:"Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif; color:#1c2a24; }
.ai-card { width:100%; max-width:420px; background:#fff; border:1px solid #d3ddd7; border-radius:12px; padding:28px; }
.ai-card h1 { margin:0 0 6px; font-size:1.4rem; }
.ai-card p { margin:0 0 18px; color:#55655c; font-size:.93rem; }
.ai-card label { display:grid; gap:5px; margin-bottom:14px; font-size:.85rem; font-weight:600; }
.ai-card input { min-height:40px; padding:0 10px; font:inherit; border:1px solid #d3ddd7; border-radius:6px; }
.ai-btn { width:100%; min-height:42px; font:inherit; font-weight:600; color:#fff; background:#1f5a43; border:0; border-radius:6px; cursor:pointer; }
.ai-btn:disabled { opacity:.55; cursor:default; }
.ai-msg { padding:10px 12px; border-radius:6px; margin-bottom:14px; font-size:.9rem; }
.ai-msg.bad { background:#f6dede; color:#a12a2a; } .ai-msg.ok { background:#d8f0e2; color:#14573a; }
.ai-link { display:block; margin-top:14px; text-align:center; color:#1f5a43; font-weight:600; }
`;

export default function AcceptInvite() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (password !== confirm) return setError("The two passwords do not match.");
    setBusy(true);
    try {
      const res = await fetch(ACCEPT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = res.status === 429
          ? "Too many attempts. Please wait a minute and try again."
          : data.detail || Object.values(data).flat().join(" ") || "Could not set the password.";
        setError(msg);
      } else {
        setDone(true);
      }
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ai-root">
      <style>{CSS}</style>
      <div className="ai-card">
        <h1>Welcome to Trellisco CRM</h1>
        {done ? (
          <>
            <div className="ai-msg ok">Password set. You can now sign in.</div>
            <Link className="ai-link" to="/login">Go to sign in</Link>
          </>
        ) : !token ? (
          <div className="ai-msg bad">This invitation link is missing its token. Open the link from your email again.</div>
        ) : (
          <form onSubmit={submit}>
            <p>Choose a password to activate your account.</p>
            {error && <div className="ai-msg bad" role="alert">{error}</div>}
            <label>New password
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
            </label>
            <label>Confirm password
              <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
            </label>
            <button className="ai-btn" disabled={busy}>{busy ? "Saving…" : "Set password"}</button>
          </form>
        )}
      </div>
    </div>
  );
}