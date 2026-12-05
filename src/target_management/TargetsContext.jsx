import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { targetService } from "./targetService";

// ---- roles (values come from GET /targets/options/ -> capabilities.role) ----
export const LEADERS = ["MANAGER", "TEAM_LEAD"];
export const ROLE_LABEL = { MANAGER: "Manager", TEAM_LEAD: "Team lead", USER: "Staff" };
// Where the Targets routes live (App.jsx sends /dashboard/* to CeoDashboard). Change this one line to move them.
export const TARGETS_BASE = "/dashboard/targets";
export const TYPES = [["MONTHLY", "Month"], ["QUARTERLY", "Quarter"], ["YEARLY", "Year"]];

// Sidebar helper: <Targets> group items for a role. Staff only get "My target".
export const targetMenu = (role) => [
  ...(LEADERS.includes(role)
    ? [{ label: "Dashboard", to: TARGETS_BASE }, { label: "Set targets", to: `${TARGETS_BASE}/set` }, { label: "Team targets", to: `${TARGETS_BASE}/team` }]
    : []),
  { label: "My target", to: `${TARGETS_BASE}/my` },
];

let rolePromise;
// Role of the signed-in user (null while loading). Cached, so the sidebar and the pages share one request.
export function useTargetRole() {
  const [role, setRole] = useState(null);
  useEffect(() => {
    rolePromise ||= targetService.options()
      .then((o) => o?.capabilities?.role || "USER")
      .catch(() => { rolePromise = undefined; return "USER"; });
    rolePromise.then(setRole);
  }, []);
  return role;
}

// ---- formatting ----
const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });
export const num = (v) => Number(v) || 0;
export const money = (v) => (v === null || v === undefined || v === "" ? "—" : inr.format(num(v)));   // ₹1,50,000
export const short = (v) => `₹${compact.format(num(v))}`;                                             // ₹85K, ₹1.5L, ₹2Cr
export const pct = (v) => `${Math.round(num(v))}%`;
export const toneOf = (p) => (p >= 100 ? "done" : p >= 50 ? "amber" : "red");
export const pretty = (s) => String(s || "").replaceAll("_", " ").toLowerCase();
export const initials = (n) => String(n || "?").split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
export const fmtDate = (s) =>
  s ? new Date(`${s}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";

// ---- periods (calendar based; periods that already have targets come from the server and are merged in) ----
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const SPAN = { MONTHLY: 1, QUARTERLY: 3, HALF_YEARLY: 6, YEARLY: 12 };
const pad = (n) => String(n).padStart(2, "0");
const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
export const todayIso = () => { const d = new Date(); return iso(d.getFullYear(), d.getMonth(), d.getDate()); };

export function makePeriod(type, y, m) {
  const n = SPAN[type] || 1;
  const e = m + n - 1;
  const ey = y + Math.floor(e / 12);
  const em = e % 12;
  const start = iso(y, m, 1);
  const end = iso(ey, em, new Date(ey, em + 1, 0).getDate());
  let label;
  if (type === "MONTHLY") label = `${MON[m]} ${y}`;
  else if (type === "QUARTERLY") label = m % 3 === 0 ? `Q${m / 3 + 1} ${y}` : `${MON[m]}–${MON[em]} ${ey}`;
  else label = m === 0 ? String(y) : `${MON[m]} ${y} – ${MON[em]} ${ey}`;
  return { key: `${start}|${end}`, type, label, start, end };
}

export function endOf(type, start) {
  const [y, m] = start.split("-").map(Number);
  return makePeriod(type, y, m - 1).end;
}

function calendarPeriods(type) {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const out = [];
  if (type === "MONTHLY") for (let i = -11; i <= 2; i++) { const d = new Date(y, m + i, 1); out.push(makePeriod(type, d.getFullYear(), d.getMonth())); }
  if (type === "QUARTERLY") for (let i = -7; i <= 2; i++) { const d = new Date(y, m - (m % 3) + i * 3, 1); out.push(makePeriod(type, d.getFullYear(), d.getMonth())); }
  if (type === "YEARLY") for (let i = -3; i <= 1; i++) out.push(makePeriod(type, y + i, 0));
  return out;
}

export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

// ---- shared state: role, selected period, toasts, period modal ----
const Ctx = createContext(null);
export const useTargets = () => useContext(Ctx);

export function TargetsProvider({ children }) {
  const [caps, setCaps] = useState(null);
  const [serverPeriods, setServerPeriods] = useState([]);
  const [type, setType] = useState("MONTHLY");
  const [key, setKey] = useState("");
  const [version, setVersion] = useState(0);
  const [toasts, setToasts] = useState([]);
  const [modal, setModal] = useState(null);
  const seq = useRef(0);

  const notify = useCallback((message, kind = "ok") => {
    const id = ++seq.current;
    setToasts((t) => [...t, { id, message, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "bad" ? 6000 : 3500);
  }, []);
  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    targetService.options()
      .then((o) => setCaps(o?.capabilities || { role: "USER" }))
      .catch((e) => { setCaps({ role: "USER" }); notify(e.message, "bad"); });
  }, [notify]);

  useEffect(() => {
    targetService.periods().then((d) => setServerPeriods(Array.isArray(d) ? d : [])).catch(() => {});
  }, [version]);

  const periods = useMemo(() => {
    const map = new Map(calendarPeriods(type).map((p) => [p.key, p]));
    serverPeriods.filter((s) => s.period === type).forEach((s) => {
      const [y, m] = s.start_date.split("-").map(Number);
      const p = makePeriod(type, y, m - 1);
      if (p.end !== s.end_date) { p.end = s.end_date; p.key = `${p.start}|${p.end}`; p.label = `${fmtDate(p.start)} – ${fmtDate(p.end)}`; }
      map.set(p.key, { ...p, exists: true });
    });
    return [...map.values()].sort((a, b) => (a.start < b.start ? -1 : 1));
  }, [type, serverPeriods]);

  const period = periods.find((p) => p.key === key) || null;
  useEffect(() => {
    if (period || !periods.length) return;
    const t = todayIso();
    setKey((periods.find((p) => p.start <= t && t <= p.end) || periods[periods.length - 1]).key);
  }, [periods, period]);

  const goTo = useCallback((periodType, start, end) => {
    if (TYPES.some(([v]) => v === periodType)) setType(periodType);
    setKey(`${start}|${end}`);
  }, []);

  const role = caps?.role || null;
  const value = {
    ready: !!caps, caps, role, isManager: role === "MANAGER", isLead: role === "TEAM_LEAD",
    type, setType, periods, period, setPeriodKey: setKey, goTo, serverPeriods,
    version, refresh, notify, toasts, dismiss,
    modal, openPeriodModal: (row = null) => setModal({ row }), closeModal: () => setModal(null),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}