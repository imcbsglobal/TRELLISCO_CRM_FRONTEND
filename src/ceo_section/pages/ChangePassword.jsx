import { useState } from "react";
import { api } from "../orgApi";
import { Modal } from "../ui";

export default function ChangePassword({ onClose }) {
  const empty = { current_password: "", new_password: "", confirm: "" };
  const [f, setF] = useState(empty);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setMsg(null);
    if (f.new_password !== f.confirm) return setMsg({ bad: true, text: "The new passwords do not match." });
    setBusy(true);
    try {
      await api("/me/change-password/", {
        method: "POST", body: { current_password: f.current_password, new_password: f.new_password },
      });
      setMsg({ text: "Password changed." });
      setF(empty);
    } catch (ex) {
      setMsg({ bad: true, text: ex.message });
    } finally { setBusy(false); }
  }

  return (
    <Modal title="Change password" onClose={onClose}>
      <form style={{ display: "grid", gap: 12 }} onSubmit={submit}>
        {msg && <div className={`cd-msg ${msg.bad ? "bad" : "ok"}`} role={msg.bad ? "alert" : "status"}>{msg.text}</div>}
        <label>Current password
          <input className="cd-in" type="password" value={f.current_password} onChange={set("current_password")} autoComplete="current-password" required />
        </label>
        <label>New password
          <input className="cd-in" type="password" value={f.new_password} onChange={set("new_password")} autoComplete="new-password" required />
        </label>
        <label>Confirm new password
          <input className="cd-in" type="password" value={f.confirm} onChange={set("confirm")} autoComplete="new-password" required />
        </label>
        <div className="cd-actions">
          <button className="cd-btn" disabled={busy}>{busy ? "Saving…" : "Change password"}</button>
          <button type="button" className="cd-btn ghost" onClick={onClose}>Close</button>
        </div>
      </form>
    </Modal>
  );
}