import { useCallback, useEffect, useState } from "react";
import { clearToken, getToken, me } from "./api";
import SuserLogin from "./SuserLogin";
import SuserDashboard from "./SuserDashboard";

const css = `
.su-login-wrap, .su-page { font-family: system-ui, -apple-system, "Segoe UI", sans-serif; color: #1c2430; }
.su-login-wrap { min-height: 100vh; display: grid; place-items: center; background: #eef1f5; padding: 16px; }
.su-login { width: 100%; max-width: 380px; background: #fff; padding: 28px; border-radius: 10px; border: 1px solid #d9dfe7; }
.su-login h1 { margin: 0 0 4px; font-size: 22px; }
.su-login button { margin-top: 14px; }

.su-page { max-width: 1100px; margin: 0 auto; padding: 24px 16px 48px; }
.su-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
.su-header h1 { margin: 0; font-size: 24px; }
.su-muted { color: #6a7585; font-size: 14px; }

.su-login-wrap label, .su-page label { display: block; font-size: 13px; font-weight: 600; margin: 10px 0 4px; }
.su-login-wrap input, .su-page input, .su-page textarea { width: 100%; box-sizing: border-box; padding: 9px 11px; border: 1px solid #c3ccd8; border-radius: 6px; font: inherit; background: #fff; color: inherit; }
.su-login-wrap input:focus-visible, .su-login-wrap button:focus-visible,
.su-page input:focus-visible, .su-page textarea:focus-visible, .su-page button:focus-visible { outline: 2px solid #2557d6; outline-offset: 1px; }

.su-login-wrap button, .su-page button { padding: 9px 16px; border: 0; border-radius: 6px; background: #2557d6; color: #fff; font: inherit; font-weight: 600; cursor: pointer; white-space: nowrap; }
.su-login-wrap button:disabled, .su-page button:disabled { opacity: .6; cursor: not-allowed; }
.su-login-wrap button.su-ghost, .su-page button.su-ghost { background: transparent; color: #2557d6; border: 1px solid #c3ccd8; }
.su-page button.su-danger { background: transparent; color: #b42318; border: 1px solid #f0c4c0; }

.su-error { white-space: pre-line; margin-top: 12px; padding: 10px 12px; background: #fdecea; color: #b42318; border-radius: 6px; font-size: 14px; }
.su-notice { white-space: pre-line; margin-top: 12px; padding: 10px 12px; background: #e1f5e8; color: #17692e; border-radius: 6px; font-size: 14px; }

.su-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 20px; }
.su-stat { background: #fff; border: 1px solid #d9dfe7; border-radius: 10px; padding: 16px 18px; display: flex; flex-direction: column; gap: 2px; }
.su-stat strong { font-size: 28px; line-height: 1.1; }
.su-stat span { color: #6a7585; font-size: 14px; }

.su-card { background: #fff; border: 1px solid #d9dfe7; border-radius: 10px; padding: 20px; margin-bottom: 20px; }
.su-card h2 { margin: 0 0 6px; font-size: 17px; }
.su-card h3 { margin: 0; font-size: 16px; }
.su-card p { margin: 0 0 14px; }
.su-inline { display: flex; gap: 10px; }
.su-inline input { flex: 1; max-width: 360px; }
.su-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }

.su-result { margin-top: 16px; padding: 16px; border: 1px solid #d9dfe7; border-radius: 8px; background: #f8fafc; }
.su-result > button { margin-top: 16px; }
.su-dl { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px 20px; margin: 16px 0 0; }
.su-dl dt { font-size: 12px; color: #6a7585; margin-bottom: 2px; }
.su-dl dd { margin: 0; font-size: 14px; font-weight: 600; word-break: break-word; }

.su-form { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; margin-top: 20px; padding-top: 4px; border-top: 1px solid #d9dfe7; }
.su-form .su-span { grid-column: 1 / -1; }
.su-form .su-field label { margin-top: 0; }
.su-subhead { grid-column: 1 / -1; font-size: 14px; font-weight: 700; margin-top: 12px; }
.su-page label.su-check { display: flex; align-items: center; gap: 8px; font-weight: 400; margin: 0; }
.su-page label.su-check input { width: auto; }

.su-table-wrap { overflow-x: auto; margin-top: 14px; }
.su-page table { width: 100%; border-collapse: collapse; font-size: 14px; }
.su-page th, .su-page td { text-align: left; padding: 10px 8px; border-bottom: 1px solid #e6eaf0; white-space: nowrap; }
.su-actions { display: flex; gap: 8px; justify-content: flex-end; }
.su-badge { padding: 2px 9px; border-radius: 999px; font-size: 12px; font-weight: 600; }
.su-badge.on { background: #e1f5e8; color: #17692e; }
.su-badge.off { background: #eceff3; color: #5b6676; }
.su-badge.google { background: #e8effd; color: #2557d6; }
.su-page select { padding: 8px 10px; border: 1px solid #c3ccd8; border-radius: 6px; font: inherit; background: #fff; color: inherit; }
.su-page h2 .su-badge { margin-left: 8px; vertical-align: middle; }

@media (max-width: 720px) {
  .su-dl { grid-template-columns: repeat(2, 1fr); }
  .su-form { grid-template-columns: 1fr; }
  .su-inline { flex-direction: column; }
  .su-inline input { max-width: none; }
}
@media (max-width: 480px) {
  .su-stats, .su-dl { grid-template-columns: 1fr; }
}
`;

export default function SuserPage() {
  const [username, setUsername] = useState(null);
  const [checking, setChecking] = useState(!!getToken());

  const logout = useCallback(() => {
    clearToken();
    setUsername(null);
  }, []);

  // Restore the session on refresh
  useEffect(() => {
    if (!getToken()) return;
    me()
      .then((d) => setUsername(d.username))
      .catch(() => clearToken())
      .finally(() => setChecking(false));
  }, []);

  let content;
  if (checking) {
    content = <div className="su-login-wrap"><p className="su-muted">Loading…</p></div>;
  } else if (username) {
    content = <SuserDashboard username={username} onLogout={logout} onUnauthorized={logout} />;
  } else {
    content = <SuserLogin onSuccess={setUsername} />;
  }

  return (
    <>
      <style>{css}</style>
      {content}
    </>
  );
}