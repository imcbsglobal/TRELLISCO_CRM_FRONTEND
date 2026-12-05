import { useState } from "react";
import { DEFAULT_PRODUCT, loginRequest, messageFrom, saveSession } from "./crmAuth";
import { REGISTER_URL } from "../../config/env";

const CSS = `
.tl-root {
  --blue: #0a66ff;
  --blue-dark: #0041d1;
  --ink: #0f172a;
  --muted: #5b6579;
  --line: #dbe2ee;
  --field: #f1f4f9;
  --clay: #b42318;
  height: 100vh;
  height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: clamp(6px, 0.8vw, 14px);
  background: #eef2f8;
  color: var(--ink);
  font-family: Inter, "Segoe UI", system-ui, -apple-system, Roboto, Arial, sans-serif;
}
.tl-root *, .tl-root *::before, .tl-root *::after { box-sizing: border-box; }

.tl-shell {
  width: 100%;
  height: 100%;
  display: grid;
  grid-template-columns: 1fr 1fr;
  background: #fff;
  border-radius: 28px;
  box-shadow: 0 20px 60px rgba(15, 23, 42, .12);
  overflow: hidden;
}

/* ---- left ------------------------------------------------------------ */
.tl-left {
  display: flex;
  flex-direction: column;
  padding: clamp(16px, 3vh, 36px) clamp(24px, 4vw, 56px) clamp(12px, 2vh, 22px);
  min-height: 0;
  overflow-y: auto;
  background:
    radial-gradient(520px 320px at 0% 0%, #eaf1ff 0%, transparent 70%),
    radial-gradient(420px 260px at 0% 100%, #eef3fd 0%, transparent 70%),
    #fff;
}
.tl-form-wrap { width: 100%; max-width: 560px; margin: 0 auto; flex: 1; display: flex; flex-direction: column; justify-content: center; }

.tl-logo { display: flex; align-items: center; justify-content: center; gap: 14px; margin-bottom: clamp(12px, 3vh, 30px); }
.tl-logo svg { height: clamp(36px, 5.2vh, 52px); width: auto; }
.tl-logo-text { font-size: clamp(1.6rem, 3.4vh, 2.1rem); font-weight: 700; letter-spacing: -0.02em; }
.tl-logo-text span { color: var(--blue); }

.tl-title { margin: 0 0 8px; font-size: clamp(1.3rem, 1.7vw, 1.8rem); font-weight: 800; letter-spacing: -0.02em; line-height: 1.15; }
.tl-sub { margin: 0 0 clamp(14px, 2.6vh, 26px); color: var(--muted); font-size: 1rem; line-height: 1.5; }

.tl-field { margin-bottom: clamp(10px, 1.8vh, 16px); }
.tl-field label { display: block; margin-bottom: 6px; font-size: .95rem; font-weight: 700; }
.tl-input { position: relative; }
.tl-input > svg.tl-ico { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); width: 20px; height: 20px; color: #4b566b; pointer-events: none; }
.tl-input input {
  display: block; width: 100%; height: clamp(44px, 5.4vh, 50px); padding: 0 48px 0 50px;
  font: inherit; font-size: 1rem; color: var(--ink);
  background: var(--field); border: 1px solid var(--line); border-radius: 12px;
  transition: border-color .15s, box-shadow .15s, background .15s;
}
.tl-input input::placeholder { color: #8a94a8; }
.tl-input input:focus { outline: none; background: #fff; border-color: var(--blue); box-shadow: 0 0 0 4px rgba(10, 102, 255, .14); }
.tl-input input:disabled { opacity: .7; }
.tl-eye { position: absolute; right: 10px; top: 50%; transform: translateY(-50%); width: 36px; height: 36px; display: grid; place-items: center; color: #4b566b; background: transparent; border: 0; border-radius: 8px; cursor: pointer; }
.tl-eye:hover { background: rgba(15, 23, 42, .06); }
.tl-eye svg { width: 20px; height: 20px; }

.tl-row { display: flex; align-items: center; justify-content: space-between; margin: 2px 0 clamp(12px, 2vh, 20px); }
.tl-check { display: inline-flex; align-items: center; gap: 10px; font-size: .95rem; font-weight: 500; cursor: default; }
.tl-check input { width: 20px; height: 20px; margin: 0; accent-color: var(--blue); }
.tl-link { padding: 0; font: inherit; font-size: .95rem; font-weight: 600; color: var(--blue); background: none; border: 0; cursor: pointer; }
.tl-link:disabled { cursor: default; }
a.tl-link { text-decoration: none; }
.tl-link:hover:not(:disabled) { text-decoration: underline; }

.tl-error { margin: 0 0 16px; padding: 11px 14px; font-size: .93rem; line-height: 1.4; color: #7a1d14; background: #fdecea; border-left: 3px solid var(--clay); border-radius: 0 10px 10px 0; }
.tl-error:empty { display: none; }

.tl-submit {
  display: flex; align-items: center; justify-content: center; gap: 12px;
  width: 100%; height: clamp(48px, 5.8vh, 54px); font: inherit; font-size: 1.05rem; font-weight: 700; color: #fff;
  background: linear-gradient(90deg, #0a73ff 0%, #0044d6 100%);
  border: 0; border-radius: 14px; cursor: pointer;
  box-shadow: 0 10px 24px rgba(10, 102, 255, .35);
  transition: transform .1s, filter .15s;
}
.tl-submit svg { width: 20px; height: 20px; }
.tl-submit:hover:not(:disabled) { filter: brightness(1.06); }
.tl-submit:active:not(:disabled) { transform: translateY(1px); }
.tl-submit:disabled { opacity: .7; cursor: wait; }



.tl-register { margin: clamp(18px, 3.4vh, 32px) 0 0; text-align: center; color: var(--muted); font-size: 1.02rem; }
.tl-register .tl-link { font-size: 1.02rem; font-weight: 700; }

.tl-footer { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin-top: clamp(10px, 2vh, 20px); color: var(--muted); font-size: .85rem; }
.tl-footer nav { display: flex; align-items: center; gap: 14px; color: var(--ink); font-size: .9rem; }
.tl-footer nav i { width: 4px; height: 4px; border-radius: 50%; background: #9aa5ba; }
.tl-footer a { color: inherit; text-decoration: none; }
.tl-footer a:hover { text-decoration: underline; }

/* ---- right ----------------------------------------------------------- */
.tl-right {
  position: relative; margin: clamp(8px, 1.6vh, 16px); padding: clamp(20px, 4vh, 40px) clamp(20px, 2.6vw, 36px) clamp(18px, 3vh, 32px); min-height: 0; overflow: hidden;
  display: flex; flex-direction: column; justify-content: space-between;
  color: #fff; border-radius: 22px;
  background: radial-gradient(700px 420px at 0% 0%, #0f3a8f 0%, transparent 55%), linear-gradient(180deg, #0b1220 0%, #0c1426 100%);
}
.tl-right::after {
  content: ""; position: absolute; right: -120px; bottom: -150px; width: 520px; height: 360px;
  background: radial-gradient(closest-side, rgba(10, 102, 255, .55), transparent 70%);
  transform: rotate(-18deg); pointer-events: none;
}
.tl-cards { position: relative; z-index: 1; display: grid; grid-template-columns: 1fr 1fr; gap: clamp(10px, 1.8vh, 18px); align-items: start; }
.tl-col { display: flex; flex-direction: column; gap: clamp(10px, 1.8vh, 18px); }
.tl-col.a { margin-top: clamp(14px, 4vh, 40px); }

.tl-card { padding: clamp(12px, 1.9vh, 18px) 18px; background: rgba(255, 255, 255, .05); border: 1px solid rgba(255, 255, 255, .09); border-radius: 18px; backdrop-filter: blur(6px); }
.tl-card-head { display: flex; align-items: center; gap: 12px; font-size: .95rem; font-weight: 600; color: #e6ecf8; }
.tl-chip { width: 34px; height: 34px; display: grid; place-items: center; border-radius: 10px; background: linear-gradient(180deg, #2a86ff, #0a56e0); }
.tl-chip svg { width: 18px; height: 18px; color: #fff; }
.tl-value { margin-top: clamp(6px, 1.2vh, 12px); display: flex; align-items: center; gap: 12px; font-size: clamp(1.25rem, 2.5vh, 1.6rem); font-weight: 800; letter-spacing: -0.01em; }
.tl-badge { padding: 3px 9px; font-size: .72rem; font-weight: 700; border-radius: 999px; }
.tl-badge.up { color: #4ade80; background: rgba(34, 197, 94, .18); }
.tl-badge.down { color: #fca5a5; background: rgba(239, 68, 68, .28); }

.tl-bars { display: flex; align-items: flex-end; gap: 7px; height: clamp(36px, 6vh, 56px); margin-left: auto; }
.tl-bars i { width: 11px; border-radius: 3px; background: linear-gradient(180deg, #3b8bff, #1d4ed8); }
.tl-bars.big { height: clamp(52px, 10vh, 92px); width: 100%; margin: 10px 0 0; gap: 14px; align-items: flex-end; }
.tl-bars.big i { flex: 1; width: auto; background: linear-gradient(180deg, #e5e9f2, #6b748a); }
.tl-bars.big i.hot { background: linear-gradient(180deg, #5aa2ff, #0a56e0); }

.tl-donut { position: relative; width: clamp(84px, 13vh, 112px); height: clamp(84px, 13vh, 112px); margin: clamp(8px, 1.6vh, 14px) auto clamp(8px, 1.4vh, 12px); border-radius: 50%; background: conic-gradient(#2f7bff 0 58%, #7c5cff 58% 83%, #22c55e 83% 100%); }
.tl-donut::before { content: ""; position: absolute; inset: 14px; border-radius: 50%; background: #121a2d; }
.tl-donut div { position: absolute; inset: 0; display: grid; place-content: center; text-align: center; font-size: .72rem; color: #aab4c8; }
.tl-donut b { display: block; font-size: 1.15rem; color: #fff; }
.tl-legend { display: grid; gap: 7px; font-size: .78rem; color: #cfd8ea; }
.tl-legend p { margin: 0; display: grid; grid-template-columns: 12px 1fr auto 40px; align-items: center; gap: 8px; }
.tl-legend i { width: 8px; height: 8px; border-radius: 50%; }
.tl-legend b { color: #fff; }
.tl-legend span { text-align: right; color: #9aa5ba; }

.tl-progress { height: 8px; margin-top: 14px; border-radius: 99px; background: rgba(255, 255, 255, .12); overflow: hidden; }
.tl-progress i { display: block; width: 66%; height: 100%; border-radius: 99px; background: linear-gradient(90deg, #2a86ff, #0a56e0); }

.tl-avatars { display: flex; align-items: center; margin-top: 14px; }
.tl-avatars span { width: 40px; height: 40px; display: grid; place-items: center; margin-left: -8px; font-size: .8rem; font-weight: 700; color: #fff; border: 2px solid #121a2d; border-radius: 50%; }
.tl-avatars span:first-child { margin-left: 0; }

.tl-pitch { position: relative; z-index: 1; margin-top: clamp(14px, 3vh, 40px); text-align: center; }
.tl-pitch h2 { margin: 0 0 10px; font-size: clamp(1.35rem, 1.9vw, 1.9rem); font-weight: 800; letter-spacing: -0.02em; }
.tl-pitch h2 span { color: #3b9bff; }
.tl-pitch p { max-width: 30rem; margin: 0 auto; color: #aab4c8; font-size: .95rem; line-height: 1.5; }
.tl-dots { display: flex; justify-content: center; gap: 12px; margin-top: clamp(14px, 3vh, 30px); }
.tl-dots i { width: 12px; height: 12px; border-radius: 50%; background: #4b5870; }
.tl-dots i:first-child { background: #1a6dff; }

/* ---- responsive ------------------------------------------------------ */
@media (max-width: 1000px) {
  .tl-root { height: auto; min-height: 100dvh; }
  .tl-shell { grid-template-columns: 1fr; height: auto; max-height: none; }
  .tl-right { display: none; }
  .tl-left { padding: 32px 24px 24px; overflow: visible; }
}
@media (max-width: 480px) {
  .tl-root { padding: 0; }
  .tl-shell { border-radius: 0; }
  .tl-logo-text { font-size: 1.7rem; }
}
@media (min-width: 1001px) and (max-height: 760px) {
  .tl-card.team, .tl-pitch p { display: none; }
}
`;

/* ---- small inline icons ------------------------------------------------ */
const Svg = ({ children, className, ...p }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...p}>
    {children}
  </svg>
);
const IconBuilding = (p) => <Svg {...p}><path d="M4 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16M14 9h5a1 1 0 0 1 1 1v11M3 21h18M8 8h2M8 12h2M8 16h2" /></Svg>;
const IconUser = (p) => <Svg {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" /></Svg>;
const IconLock = (p) => <Svg {...p}><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></Svg>;
const IconEye = (p) => <Svg {...p}><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></Svg>;
const IconEyeOff = (p) => <Svg {...p}><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.5 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7c1.7 0 3.2-.4 4.5-1M9.9 9.9a3 3 0 0 0 4.2 4.2" /></Svg>;
const IconArrow = (p) => <Svg {...p} strokeWidth="2.2"><path d="M5 12h14M13 6l6 6-6 6" /></Svg>;
const IconTarget = (p) => <Svg {...p}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.2" /></Svg>;
const IconStack = (p) => <Svg {...p}><ellipse cx="12" cy="6" rx="7" ry="3" /><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" /></Svg>;
const IconCalendar = (p) => <Svg {...p}><rect x="4" y="5" width="16" height="16" rx="2" /><path d="M8 3v4M16 3v4M4 10h16" /></Svg>;
const IconTeam = (p) => <Svg {...p}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.5 3-5.5 6.5-5.5s6.5 2 6.5 5.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.8c2 .7 3 2.4 3 5.2" /></Svg>;


const Logo = () => (
  <svg width="62" height="52" viewBox="0 0 62 52" aria-hidden="true" focusable="false">
    <path d="M14 4h44l-4.5 11H40L31 48H17l9-33H9z" fill="#0b1220" />
    <path d="M44 4h14l-3 8H41z" fill="#0a66ff" />
  </svg>
);


const BARS_LEADS = [22, 30, 42, 56];
const BARS_DEALS = [14, 30, 38, 66, 40, 92];
const AVATARS = [["#1d4ed8", "RK"], ["#b45309", "SM"], ["#be185d", "AN"]];

/**
 * Props
 *   onLoginSuccess(session)  called after a successful sign-in with { access, refresh, product, user }.
 *   onForgotPassword  optional. Without its handler the link is shown but disabled,
 *   so nothing on the page pretends to work when it does not.
 */
export default function LoginPage({ onLoginSuccess, onForgotPassword }) {
  const [form, setForm] = useState({ client_id: "", username: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const update = (field) => (event) => setForm((f) => ({ ...f, [field]: event.target.value }));

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;
    setError("");

    const client_id = form.client_id.trim();
    const username = form.username.trim();
    if (!client_id || !username || !form.password) {
      setError("Enter your Client ID, User ID and password.");
      return;
    }

    setBusy(true);
    const result = await loginRequest({ client_id, username, password: form.password, product: DEFAULT_PRODUCT });
    setBusy(false);

    if (!result.ok) {
      setForm((f) => ({ ...f, password: "" }));
      setError(messageFrom(result.data, result.status));
      return;
    }

    const session = {
      access: result.data.access,
      refresh: result.data.refresh,
      product: result.data.product,
      user: result.data.user,
    };
    saveSession(session);
    setForm((f) => ({ ...f, password: "" }));
    if (onLoginSuccess) onLoginSuccess(session);
  }

  return (
    <>
      <style>{CSS}</style>
      <div className="tl-root">
        <div className="tl-shell">
          {/* ---------------- left: form ---------------- */}
          <section className="tl-left">
            <div className="tl-form-wrap">
              <div className="tl-logo">
                <Logo />
                <span className="tl-logo-text">Trellisco <span>CRM</span></span>
              </div>

              <h1 className="tl-title">Welcome Back to Trellisco CRM</h1>
              <p className="tl-sub">Sign in to manage your leads, activities, and business growth.</p>

              <form onSubmit={handleSubmit} noValidate>
                <div className="tl-field">
                  <label htmlFor="tl-client">Client ID</label>
                  <div className="tl-input">
                    <IconBuilding className="tl-ico" />
                    <input id="tl-client" name="client_id" type="text" autoComplete="organization"
                      autoCapitalize="off" spellCheck={false} placeholder="Enter your client ID"
                      value={form.client_id} onChange={update("client_id")} disabled={busy} required />
                  </div>
                </div>

                <div className="tl-field">
                  <label htmlFor="tl-user">User ID</label>
                  <div className="tl-input">
                    <IconUser className="tl-ico" />
                    <input id="tl-user" name="username" type="text" autoComplete="username"
                      autoCapitalize="off" spellCheck={false} placeholder="Enter your user ID"
                      value={form.username} onChange={update("username")} disabled={busy} required />
                  </div>
                </div>

                <div className="tl-field">
                  <label htmlFor="tl-password">Password</label>
                  <div className="tl-input">
                    <IconLock className="tl-ico" />
                    <input id="tl-password" name="password" type={showPassword ? "text" : "password"}
                      autoComplete="current-password" placeholder="Enter your password"
                      value={form.password} onChange={update("password")} disabled={busy} required />
                    <button type="button" className="tl-eye" onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>
                      {showPassword ? <IconEyeOff /> : <IconEye />}
                    </button>
                  </div>
                </div>

                <div className="tl-row">
                  <label className="tl-check" title="Not available yet">
                    <input type="checkbox" disabled /> Remember me
                  </label>
                  <button type="button" className="tl-link" onClick={onForgotPassword} disabled={!onForgotPassword}>
                    Forgot password?
                  </button>
                </div>

                <div className="tl-error" role="alert">{error}</div>

                <button type="submit" className="tl-submit" disabled={busy}>
                  {busy ? "Signing in…" : <>Sign In <IconArrow /></>}
                </button>
              </form>

              <p className="tl-register">
                Don’t have an account?{" "}
                <a className="tl-link" href={REGISTER_URL} target="_blank" rel="noopener noreferrer">Register</a>
              </p>
            </div>

            <footer className="tl-footer">
              <span>© 2026 Trellisco CRM. All rights reserved.</span>
              <nav>
                <a href="#privacy">Privacy Policy</a><i />
                <a href="#terms">Terms &amp; Conditions</a>
              </nav>
            </footer>
          </section>

          {/* ---------------- right: showcase ---------------- */}
          <aside className="tl-right" aria-hidden="true">
            <div className="tl-cards">
              <div className="tl-col a">
                <div className="tl-card">
                  <div className="tl-card-head"><span className="tl-chip"><IconUser /></span>Total Leads</div>
                  <div className="tl-value">5,832 <span className="tl-badge up">↑ +12.4%</span>
                    <span className="tl-bars">{BARS_LEADS.map((h, i) => <i key={i} style={{ height: h }} />)}</span>
                  </div>
                </div>

                <div className="tl-card">
                  <div className="tl-card-head"><span className="tl-chip"><IconStack /></span>Deals Value</div>
                  <div className="tl-value">₹11,68,000 <span className="tl-badge up">↑ +18.6%</span></div>
                  <div className="tl-bars big">
                    {BARS_DEALS.map((h, i) => <i key={i} className={i >= 4 ? "hot" : ""} style={{ height: `${h}%` }} />)}
                  </div>
                </div>

                <div className="tl-card">
                  <div className="tl-card-head"><span className="tl-chip"><IconCalendar /></span>Follow-ups Due</div>
                  <div className="tl-value">92 <span className="tl-badge down">↑ +7</span></div>
                  <div className="tl-progress"><i /></div>
                </div>
              </div>

              <div className="tl-col b">
                <div className="tl-card">
                  <div className="tl-card-head"><span className="tl-chip"><IconTarget /></span>Conversion Rate</div>
                  <div className="tl-value">24.7% <span className="tl-badge up">↑ +3.2%</span></div>
                </div>

                <div className="tl-card">
                  <div className="tl-card-head"><span className="tl-chip"><IconTarget /></span>Lead Status</div>
                  <div className="tl-donut"><div><span>Total<b>2,754</b></span></div></div>
                  <div className="tl-legend">
                    <p><i style={{ background: "#2f7bff" }} />Open<b>1,620</b><span>58%</span></p>
                    <p><i style={{ background: "#7c5cff" }} />In Progress<b>700</b><span>25%</span></p>
                    <p><i style={{ background: "#22c55e" }} />Converted<b>434</b><span>16%</span></p>
                  </div>
                </div>

                <div className="tl-card team">
                  <div className="tl-card-head"><span className="tl-chip"><IconTeam /></span>Team Performance</div>
                  <div className="tl-avatars">
                    {AVATARS.map(([bg, t]) => <span key={t} style={{ background: bg }}>{t}</span>)}
                    <span style={{ background: "#2a3550" }}>+12</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="tl-pitch">
              <h2>Turn Leads into <span>Lasting Customers</span></h2>
              <p>A unified CRM to manage leads, track activities, follow-ups, and grow your business with Trellisco CRM.</p>
              <div className="tl-dots"><i /><i /><i /></div>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}