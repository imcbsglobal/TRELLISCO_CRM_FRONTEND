import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { targetService } from "./targetService";
import { Avatar, ErrorState, Skeleton, fmtCount } from "./TargetComponents";
import { ROLE_LABEL, money, num, useTargets } from "./TargetsContext";

// Yearly planner: the "Set target" grid (owner row + sub-targets, 12 months / 4 quarters / year).
//
// How it maps onto the existing backend (no backend change needed):
//   * one grid column = one MONTHLY target. A quarter / year column is just the sum of its months;
//     typing a number into one spreads it evenly over the months underneath.
//   * manager:  owner row = the company (ORGANIZATION target per month), sub-targets = team leads
//   * team lead: owner row = the lead's own target per month (set by the manager, read only),
//                sub-targets = the users under the lead
//   * click a month cell -> popup with amount + count (+ "apply to all months in this row")
//   * saving uses the same calls as SetTargets: create + activate (company month), PATCH (existing
//     slices) and distribute (new slices), ordered so balances never overshoot.

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const VIEWS = [["month", "12 months"], ["quarter", "4 quarters"], ["year", "Year"]];
const STEP = { month: 1, quarter: 3, year: 12 };
const UNIT = { month: "months", quarter: "quarters", year: "columns" };
const pad = (n) => String(n).padStart(2, "0");
const monthStart = (y, m) => `${y}-${pad(m + 1)}-01`;
const monthEnd = (y, m) => `${y}-${pad(m + 1)}-${pad(new Date(y, m + 1, 0).getDate())}`;
const asList = (d) => (Array.isArray(d) ? d : d?.results || []);
const r2 = (n) => Math.round(n * 100) / 100;
const monthOf = (r) => Number(r.start_date.slice(5, 7)) - 1;

const splitEvenly = (total, n) => {
  const cents = Math.round(total * 100);
  const base = Math.floor(cents / n);
  const extra = cents - base * n;
  return Array.from({ length: n }, (_, i) => ((base + (i < extra ? 1 : 0)) / 100).toFixed(2));
};

// The dashboard endpoint hides drafts, so read them from the list endpoint and give them the same shape.
export async function loadDrafts(year) {
  const out = [];
  try {
    for (let page = 1; page <= 20; page += 1) {
      const d = await targetService.list({ status: "DRAFT", period: "MONTHLY", date_from: `${year}-01-01`, date_to: `${year}-12-31`, page });
      const items = asList(d);
      items.forEach((r) => out.push({
        id: r.id, name: r.name, level: r.level, period: r.period, start_date: r.start_date, end_date: r.end_date,
        target_type: r.target_type_name, target: r.target_value, target_amount: r.target_amount,
        parent: r.parent, employee_id: r.employee, employee: r.employee_name, team: r.team_name, team_id: r.team,
        project: r.project_name, status: "DRAFT",
      }));
      if (!d?.next || !items.length) break;
    }
  } catch { /* the grid still works from live targets */ }
  return out;
}

const saved = (ex) => ({ a: num(ex?.target_amount), v: num(ex?.target) });

// Popover position: fixed, so the scrolling grid never clips it.
const popAt = (el, height) => {
  const r = el.getBoundingClientRect();
  return {
    host: el.closest(".tm3-modal") || document.body,
    top: Math.max(8, Math.min(r.bottom + 4, window.innerHeight - height)),
    left: Math.max(8, Math.min(r.left, window.innerWidth - 290)),
  };
};

// Search-or-select popover.
function PersonPicker({ people, onPick, disabled, className = "", children }) {
  const [pos, setPos] = useState(null);
  const [q, setQ] = useState("");
  const list = people.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()));
  const close = () => { setPos(null); setQ(""); };
  return (
    <>
      <button type="button" className={className} disabled={disabled} onClick={(e) => setPos(popAt(e.currentTarget, 360))}>{children}</button>
      {pos && createPortal(
        <>
          <div className="tm3-scrim" onClick={close} />
          <div className="tm3-pop" style={{ top: pos.top, left: pos.left }} role="listbox">
            <input className="cd-in" autoFocus placeholder="Search or select" value={q} onChange={(e) => setQ(e.target.value)} />
            {list.length === 0 && <p className="tm-hint">Nobody to show.</p>}
            {list.map((p) => (
              <button key={p.id} type="button" role="option" className="tm3-opt" disabled={p.disabled} aria-disabled={p.disabled}
                onClick={() => { onPick(p.id); close(); }}>
                <Avatar name={p.name} /><span className="tm3-opt-name">{p.name}</span>{p.sub && <small>{p.sub}</small>}
              </button>
            ))}
          </div>
        </>, pos.host)}
    </>
  );
}

// A month cell: shows amount (and count underneath). Click it to open "Enter amount / Enter count".
function TargetCell({ amountText, countText, a, v, onApply, allLabel, disabled, bad, title, label }) {
  const [pos, setPos] = useState(null);
  const [form, setForm] = useState({ a: "", v: "", all: false });
  const close = () => setPos(null);
  const apply = () => { onApply(form.a, form.v, form.all); close(); };
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  return (
    <>
      <button type="button" className={`tm3-cellbtn ${bad ? "bad" : ""}`} disabled={disabled} title={title} aria-label={label}
        onClick={(e) => { setForm({ a, v, all: false }); setPos(popAt(e.currentTarget, 340)); }}>
        <span>{amountText}</span><small>{countText}</small>
      </button>
      {pos && createPortal(
        <>
          <div className="tm3-scrim" onClick={close} />
          <div className="tm3-pop form" style={{ top: pos.top, left: pos.left }} role="dialog" aria-label={label}
            onKeyDown={(e) => {
              if (e.key === "Escape") { e.stopPropagation(); close(); }
              if (e.key === "Enter") { e.preventDefault(); apply(); }
            }}>
            <label className="tm3-field"><strong>Enter amount</strong>
              <input className="cd-in" autoFocus type="number" min="0" step="0.01" inputMode="decimal" value={form.a} onChange={set("a")} />
            </label>
            <label className="tm3-field"><strong>Count <span className="tm-hint">(optional)</span></strong>
              <input className="cd-in" type="number" min="0" step="0.01" inputMode="decimal" placeholder="Same as amount" value={form.v} onChange={set("v")} />
            </label>
            {allLabel && (
              <label className="tm-check">
                <input type="checkbox" checked={form.all} onChange={(e) => setForm((f) => ({ ...f, all: e.target.checked }))} />
                Apply to all {allLabel} in this row
              </label>
            )}
            <div className="tm3-pop-actions">
              <button type="button" className="cd-btn ghost sm" onClick={close}>Cancel</button>
              <button type="button" className="cd-btn sm" onClick={apply}>Apply</button>
            </div>
          </div>
        </>, pos.host)}
    </>
  );
}

const OwnerIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" /><path d="M19 7v6M16 10h6" />
  </svg>
);

export default function YearlyPlanner({ onClose, inline = false, initialOwner }) {
  const { caps, isManager, notify, refresh } = useTargets();
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [view, setView] = useState("month");
  const [ownerId, setOwnerId] = useState(initialOwner ?? "company");   // manager: "company" or a team lead's employee id
  const [typeName, setTypeName] = useState("");
  const [tick, setTick] = useState(0);
  const [s, setS] = useState({ loading: true, error: "", rows: [], opts: null, types: [] });
  const [edits, setEdits] = useState({});               // "owner:3" | "<employeeId>:3" -> { a, v } raw text
  const [added, setAdded] = useState([]);               // people added in this session, not saved yet
  const [subOpen, setSubOpen] = useState(true);         // sub-target block folded / open
  const [saving, setSaving] = useState(false);
  const [live, setLive] = useState(true);               // save as Live (tracked) or Draft (not tracked yet)

  useEffect(() => {
    if (inline) return undefined;
    const onKey = (e) => { if (e.key === "Escape" && !saving) onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, saving, inline]);

  useEffect(() => { setEdits({}); setAdded([]); }, [year, ownerId]);

  useEffect(() => {
    let alive = true;
    setS((o) => ({ ...o, loading: true, error: "" }));
    (async () => {
      try {
        const [dash, opts, types, drafts] = await Promise.all([
          targetService.dashboard({ date_from: `${year}-01-01`, date_to: `${year}-12-31` }),
          targetService.options(),
          isManager ? targetService.targetTypes() : Promise.resolve([]),
          loadDrafts(year),
        ]);
        if (alive) setS({ loading: false, error: "", rows: [...(dash?.targets || []), ...drafts], opts, types: asList(types).filter((t) => t.is_active) });
      } catch (e) {
        if (alive) setS((o) => ({ ...o, loading: false, error: e.message }));
      }
    })();
    return () => { alive = false; };
  }, [year, tick, isManager]);

  const { rows, opts, types } = s;
  const isCompany = isManager && ownerId === "company";
  const ownerEmpId = isManager ? (isCompany ? null : ownerId) : caps?.me_id;
  const isOwnerRow = (r) => (isCompany ? r.level === "ORGANIZATION" : r.level === "EMPLOYEE" && r.employee_id === ownerEmpId);

  // target types the planner can work with (one type per grid)
  const typeOptions = useMemo(() => {
    const names = isManager ? types.map((t) => t.name) : rows.filter(isOwnerRow).map((r) => r.target_type);
    return [...new Set(names)];
  }, [rows, types, isManager, caps]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!typeName || !typeOptions.includes(typeName)) setTypeName(typeOptions[0] || ""); }, [typeOptions, typeName]);

  const monthly = useMemo(
    () => rows.filter((r) => r.period === "MONTHLY" && r.start_date.startsWith(`${year}-`) && r.target_type === typeName),
    [rows, year, typeName]);
  const blockers = useMemo(
    () => rows.filter((r) => r.period !== "MONTHLY" && isOwnerRow(r) && r.target_type === typeName),
    [rows, typeName, caps, isManager, ownerId]); // eslint-disable-line react-hooks/exhaustive-deps

  const ownerRows = useMemo(
    () => Array.from({ length: 12 }, (_, m) => monthly.find((r) => isOwnerRow(r) && monthOf(r) === m) || null),
    [monthly, caps, isManager, ownerId]); // eslint-disable-line react-hooks/exhaustive-deps
  const orgRows = useMemo(
    () => Array.from({ length: 12 }, (_, m) => monthly.find((r) => r.level === "ORGANIZATION" && monthOf(r) === m) || null),
    [monthly]);
  const kids = useMemo(() => {
    const ownerIds = new Set(ownerRows.filter(Boolean).map((r) => r.id));
    const out = {};
    monthly.forEach((r) => {
      if (r.level === "EMPLOYEE" && r.employee_id && ownerIds.has(r.parent)) (out[r.employee_id] ||= {})[monthOf(r)] = r;
    });
    return out;
  }, [monthly, ownerRows]);

  // Targets already assigned straight to a person (no company month above them). They are not slices of the
  // company target, so they do not show as sub-targets; list them here so the manager sees who has a target.
  const assigned = useMemo(() => {
    const map = new Map();
    monthly.forEach((r) => {
      if (r.level !== "EMPLOYEE" || !r.employee_id || r.parent) return;
      if (!map.has(r.employee_id)) map.set(r.employee_id, { id: r.employee_id, name: r.employee || `Employee ${r.employee_id}`, role: r.role, months: Array(12).fill(null) });
      map.get(r.employee_id).months[monthOf(r)] = r;
    });
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [monthly]);

  // everyone the user's access level can see (server sends `people`); `assignable` marks who the role chain allows
  const everyone = (opts?.people?.length ? opts.people : (opts?.employees || []).map((e) => ({ ...e, assignable: true })))
    .filter((e) => e.id !== caps?.me_id);
  const nameOf = (id) => everyone.find((e) => e.id === id)?.name
    || Object.values(kids[id] || {})[0]?.employee || `Employee ${id}`;
  const peopleIds = [...new Set([...Object.keys(kids).map(Number), ...added])];
  const people = peopleIds.map((id) => ({ id, name: nameOf(id) })).sort((a, b) => a.name.localeCompare(b.name));
  const roleTag = (e) => ROLE_LABEL[e.role] || "";
  const pickable = everyone.filter((e) => !peopleIds.includes(e.id)).map((e) => ({
    id: e.id, name: e.name, disabled: !e.assignable,
    sub: [roleTag(e), e.assignable ? "" : "can't be assigned by you"].filter(Boolean).join(" · "),
  }));

  const ownerPickable = everyone.map((e) => ({
    id: e.id, name: e.name, disabled: !e.assignable,
    sub: [roleTag(e), e.assignable ? "" : "can't be assigned by you"].filter(Boolean).join(" · "),
  }));

  // ---- cell maths ----
  const eff = (key, m, ex) => {
    const e = edits[`${key}:${m}`] || {};
    const b = saved(ex);
    const a = e.a !== undefined ? num(e.a) : b.a;
    // count left blank = same as the amount, so a target can be set by amount alone (the backend needs a count > 0)
    const v = e.v === "" ? a : e.v !== undefined ? num(e.v) : b.v;
    return { a, v };
  };
  const rawOf = (key, m, ex, mk) => {
    const e = edits[`${key}:${m}`];
    if (e && e[mk] !== undefined) return e[mk];
    const n = saved(ex)[mk];
    return n ? String(n) : "";
  };
  const isChanged = (key, m, ex) => {
    const e = eff(key, m, ex);
    const b = saved(ex);
    return Math.abs(e.a - b.a) > 0.004 || Math.abs(e.v - b.v) > 0.004;
  };
  // every slice / company month needs a count above zero (the backend requires target_value > 0)
  const isBad = (key, m, ex) => {
    const e = eff(key, m, ex);
    return ex ? e.v <= 0 : e.a > 0 && e.v <= 0;
  };
  const ownerAt = (m) => eff("owner", m, ownerRows[m]);
  const kidSum = (m, k) => people.reduce((t, p) => t + eff(p.id, m, kids[p.id]?.[m])[k], 0);
  const isOver = (m) => kidSum(m, "a") - ownerAt(m).a > 0.005 || kidSum(m, "v") - ownerAt(m).v > 0.005;
  // Company view: the manager can create months and add team leads. Viewing a lead's own split as a manager:
  // existing slices can be edited, but only the lead can hand a target to a new person.
  const canCreateKid = isCompany || !isManager;
  const monthReady = (m) => !!ownerRows[m] || (isCompany && ownerAt(m).v > 0);
  const ownerEnabled = () => isManager;

  const months = Array.from({ length: 12 }, (_, m) => m);
  const groups = [];
  for (let i = 0; i < 12; i += STEP[view]) groups.push(months.slice(i, i + STEP[view]));
  const head = (g, i) => (view === "month" ? MON[g[0]] : view === "quarter" ? `Q${i + 1}` : String(year));

  const sumOver = (g, fn) => g.reduce((t, m) => t + fn(m), 0);
  const cellValue = (key, g, exOf, mk) => (g.length === 1
    ? rawOf(key, g[0], exOf(g[0]), mk)
    : (() => { const n = r2(sumOver(g, (m) => eff(key, m, exOf(m))[mk])); return n ? String(n) : ""; })());

  // Apply the popup: this column, or every enabled column of the row ("Apply to all months in this row").
  const applyCell = (key, g, a, v, all, enabledOf) => setEdits((o) => {
    const n = { ...o };
    (all ? groups.filter(enabledOf) : [g]).forEach((gg) => {
      const pa = gg.length === 1 ? [a] : splitEvenly(num(a), gg.length);
      const pv = gg.length === 1 || v === "" ? gg.map(() => v) : splitEvenly(num(v), gg.length);
      gg.forEach((m, i) => { n[`${key}:${m}`] = { ...n[`${key}:${m}`], a: pa[i], v: pv[i] }; });
    });
    return n;
  });

  const yearTotal = (key, exOf, mk) => sumOver(months, (m) => eff(key, m, exOf(m))[mk]);
  const filled = (key, exOf) => months.filter((m) => eff(key, m, exOf(m)).v > 0).length;

  const ownerEx = (m) => ownerRows[m];
  const kidEx = (id) => (m) => kids[id]?.[m];

  const asKey = (o) => `as${o.id}`;
  const asEx = (o) => (m) => o.months[m];
  const changedCells = [
    ...assigned.flatMap((o) => months.filter((m) => isChanged(asKey(o), m, o.months[m])).map((m) => [asKey(o), m])),
    ...(isManager ? months.filter((m) => isChanged("owner", m, ownerRows[m])).map((m) => ["owner", m]) : []),
    ...people.flatMap((p) => months.filter((m) => isChanged(p.id, m, kids[p.id]?.[m])).map((m) => [p.id, m])),
  ];
  const anyBad = assigned.some((o) => months.some((m) => isBad(asKey(o), m, o.months[m])))
    || (isManager && months.some((m) => isBad("owner", m, ownerRows[m])))
    || people.some((p) => months.some((m) => isBad(p.id, m, kids[p.id]?.[m])));
  const anyOver = months.some(isOver);
  const draftRows = [
    ...assigned.flatMap((o) => o.months),
    ...ownerRows,
    ...people.flatMap((p) => months.map((m) => kids[p.id]?.[m])),
  ].filter((r) => r?.status === "DRAFT");
  // saving as Live also starts tracking the months that are still drafts, even without edits
  const canSave = !saving && !anyBad && !anyOver && (changedCells.length > 0 || (live && draftRows.length > 0));

  const typeId = types.find((t) => t.name === typeName)?.id;
  const ownerName = isCompany ? "Company" : ownerEmpId === caps?.me_id ? caps?.me_name || "You" : nameOf(ownerEmpId);

  const save = async () => {
    setSaving(true);
    try {
      for (const m of months) {
        // people who were assigned a target directly: change their month, or create it (e.g. next month / every month)
        for (const o of assigned) {
          const ex = o.months[m];
          const e = eff(asKey(o), m, ex);
          if (isChanged(asKey(o), m, ex)) {
            if (ex) {
              const was = saved(ex);
              const body = {};
              if (e.a !== was.a) body.target_amount = e.a;
              if (e.v !== was.v) body.target_value = e.v;
              if (Object.keys(body).length) await targetService.update(ex.id, body);
            } else if (e.v > 0) {
              const made = await targetService.create({
                name: `${MON[m]} ${year} ${o.name} target`, target_type: Number(typeId), level: "EMPLOYEE",
                employee: o.id, target_value: String(e.v), target_amount: e.a > 0 ? String(e.a) : null,
                period: "MONTHLY", start_date: monthStart(year, m), end_date: monthEnd(year, m), priority: "MEDIUM",
              });
              if (live) await targetService.activate(made.id);
            }
          }
          if (live && ex?.status === "DRAFT") await targetService.activate(ex.id);
        }
        const ownerChanged = isManager && isChanged("owner", m, ownerRows[m]);
        const slices = people.map((p) => ({ id: p.id, ex: kids[p.id]?.[m], e: eff(p.id, m, kids[p.id]?.[m]) }))
          .filter((x) => isChanged(x.id, m, x.ex));
        const toActivate = live ? [ownerRows[m], ...people.map((p) => kids[p.id]?.[m])].filter((r) => r?.status === "DRAFT") : [];
        if (!ownerChanged && !slices.length && !toActivate.length) continue;

        const o = ownerAt(m);
        let parentId = ownerRows[m]?.id;
        let down = {};
        if (!parentId && !isCompany) {
          // a lead's month does not exist yet: hand it out of the company month
          if (orgRows[m]) {
            const made = await targetService.distribute(orgRows[m].id, {
              allocations: [{ employee: ownerEmpId, value: o.v, amount: o.a }], activate: live });
            parentId = made[0].id;
          } else {
            // no company month to hand it out of: create the person's own monthly target
            const made = await targetService.create({
              name: `${MON[m]} ${year} ${ownerName} target`, target_type: Number(typeId), level: "EMPLOYEE",
              employee: ownerEmpId, target_value: String(o.v), target_amount: o.a > 0 ? String(o.a) : null,
              period: "MONTHLY", start_date: monthStart(year, m), end_date: monthEnd(year, m), priority: "MEDIUM",
            });
            if (live) await targetService.activate(made.id);
            parentId = made.id;
          }
        } else if (!parentId) {
          const made = await targetService.create({
            name: `${MON[m]} ${year} company target`, target_type: Number(typeId), level: "ORGANIZATION",
            target_value: String(o.v), target_amount: o.a > 0 ? String(o.a) : null, period: "MONTHLY",
            start_date: monthStart(year, m), end_date: monthEnd(year, m), priority: "MEDIUM",
          });
          if (live) await targetService.activate(made.id);
          parentId = made.id;
        } else if (ownerChanged) {
          const was = saved(ownerRows[m]);
          const up = {};
          [["target_amount", o.a, was.a], ["target_value", o.v, was.v]].forEach(([k, n, old]) => {
            if (n > old) up[k] = n; else if (n < old) down[k] = n;
          });
          if (Object.keys(up).length) await targetService.update(parentId, up);   // a bigger company month first
        }

        const existing = slices.filter((x) => x.ex);
        for (const pass of ["down", "up"]) {                                       // reductions first
          for (const x of existing) {
            const was = saved(x.ex);
            const body = {};
            [["target_amount", x.e.a, was.a], ["target_value", x.e.v, was.v]].forEach(([k, n, old]) => {
              if (pass === "down" ? n < old : n > old) body[k] = n;
            });
            if (Object.keys(body).length) await targetService.update(x.ex.id, body);
          }
        }
        const fresh = slices.filter((x) => !x.ex && x.e.v > 0);
        if (fresh.length) {
          await targetService.distribute(parentId, {
            allocations: fresh.map((x) => ({ employee: x.id, value: x.e.v, amount: x.e.a })), activate: live });
        }
        if (Object.keys(down).length) await targetService.update(parentId, down); // a smaller company month last
        for (const r of toActivate) await targetService.activate(r.id);            // drafts become Live
      }
      notify(live ? "Targets saved and live." : "Saved as draft. Choose Live to start tracking.");
      refresh();
      if (inline) { setEdits({}); setAdded([]); setTick((t) => t + 1); } else onClose();
    } catch (e) {
      notify(e.message, "bad");
      setTick((t) => t + 1);   // reload what did get saved; the typed numbers stay so you can fix and retry
      refresh();
    } finally {
      setSaving(false);
    }
  };

  const tableW = { width: 400 + groups.length * 110, minWidth: "100%" };
  const cols = (
    <colgroup>
      <col style={{ width: 270 }} /><col style={{ width: 130 }} />
      {groups.map((_, i) => <col key={i} />)}
    </colgroup>
  );
  const headRow = (
    <thead>
      <tr>
        <th className="tm3-name">Name</th><th className="tm3-total">Yearly total</th>
        {groups.map((g, i) => <th key={i} className="tm3-th">{head(g, i)}</th>)}
      </tr>
    </thead>
  );
  // enabledOf(group) -> may this column be edited?
  const cell = (key, g, exOf, enabledOf, gi) => {
    const bad = g.some((m) => isBad(key, m, exOf(m)));
    const dirty = g.some((m) => isChanged(key, m, exOf(m)));
    const a = r2(sumOver(g, (m) => eff(key, m, exOf(m)).a));
    const v = r2(sumOver(g, (m) => eff(key, m, exOf(m)).v));
    const on = enabledOf(g) && !saving && !!typeName;
    const isDraft = g.some((m) => exOf(m)?.status === "DRAFT");
    const aRaw = cellValue(key, g, exOf, "a");
    const vRaw = cellValue(key, g, exOf, "v");
    return (
      <td key={gi} className={`tm3-td ${dirty ? "dirty" : ""} ${key === "owner" && g.some(isOver) ? "over" : ""}`}>
        <TargetCell amountText={money(a)} countText={[isDraft && "Draft", v > 0 && Math.abs(v - a) > 0.004 && `${fmtCount(v)} count`].filter(Boolean).join(" · ")}
          a={aRaw} v={vRaw === aRaw ? "" : vRaw}
          allLabel={groups.length > 1 ? UNIT[view] : ""} disabled={!on} bad={bad}
          label={`${key === "owner" ? ownerName : String(key).startsWith("as") ? assigned.find((o) => asKey(o) === key)?.name : nameOf(key)} ${head(g, gi)}`}
          title={!on ? (typeName ? "Not available for this month" : "Create a target type first") : ""}
          onApply={(na, nv, all) => applyCell(key, g, na, nv, all, enabledOf)} />
      </td>
    );
  };

  return (
    <div className={`tm3-modal ${inline ? "inline" : ""}`} {...(inline ? {} : { role: "dialog", "aria-modal": "true", "aria-label": "Set yearly target" })}>
      {!inline && (
        <div className="tm3-top">
          <h2>Set target</h2>
          <button type="button" className="cd-btn ghost sm" onClick={onClose} disabled={saving} aria-label="Close">✕ Close</button>
        </div>
      )}

      <div className="tm3-body">
        <div className="tm3-bar">
          <div className="tm3-bar-left">
            <select className="cd-sel tm3-year" aria-label="Year" value={year} onChange={(e) => setYear(Number(e.target.value))} disabled={saving}>
              {[-2, -1, 0, 1, 2].map((d) => <option key={d} value={thisYear + d}>{thisYear + d} target</option>)}
            </select>
            {typeOptions.length > 1 && (
              <select className="cd-sel" aria-label="Target type" value={typeName} onChange={(e) => setTypeName(e.target.value)} disabled={saving}>
                {typeOptions.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            )}
          </div>
          <div className="tm3-bar-right">
            <span className="tm-hint">Break down by</span>
            <div className="tm3-seg" role="group" aria-label="Break down by">
              {VIEWS.map(([k, l]) => (
                <button key={k} type="button" className={view === k ? "on" : ""} onClick={() => setView(k)}>{l}</button>
              ))}
            </div>
          </div>
        </div>

        {s.error && <ErrorState message={s.error} onRetry={() => setTick((t) => t + 1)} />}
        {blockers.length > 0 && (
          <div className="cd-msg warn" role="status">
            <span>{blockers.length} quarterly / yearly target(s) of this type already cover part of {year}. Months they overlap cannot get a monthly target until those are cancelled.</span>
          </div>
        )}
        {s.loading ? <div className="cd-card"><Skeleton rows={6} h={26} /></div> : (
          <>
            {!typeOptions.length && (
              <div className="cd-msg warn" role="status">
                <span>{isManager ? "Create a target type first (New target type, top right), then plan the year here."
                  : caps?.role === "TEAM_LEAD" ? "Nothing is assigned to you for this year yet. Ask your manager for a monthly target."
                    : "Your role cannot assign targets, so the grid is read-only. Ask an admin to give you a manager or team-lead role."}</span>
              </div>
            )}
            {anyOver && <div className="cd-msg bad" role="alert"><span>Some months give out more than the total above them (highlighted in red). Lower a value to save.</span></div>}
            {anyBad && <div className="cd-msg warn" role="status"><span>A count of 0 is not allowed. Click the red cells and clear the count (it then follows the amount) or enter a number above zero.</span></div>}

            {/* owner: company (manager) or the lead's own target */}
            <div className="tm3-scroll">
              <table className="tm3-table" style={tableW}>
                {cols}
                <tbody>
                  <tr className="tm3-owner">
                    <td className="tm3-name">
                      {isManager && isCompany ? (
                        <PersonPicker className="tm3-addowner" people={ownerPickable} disabled={saving || !typeName}
                          onPick={(id) => setOwnerId(id)}>
                          <OwnerIcon /><span>Add owner</span><small>Company</small>
                        </PersonPicker>
                      ) : (
                        <span className="tm2-who">
                          {isManager && (
                            <button type="button" className="tm3-x" aria-label="Remove owner" title="Back to the company target"
                              disabled={saving} onClick={() => setOwnerId("company")}>✕</button>
                          )}
                          <Avatar name={ownerName} /><span className="tm3-nm">{ownerName}</span>
                        </span>
                      )}
                    </td>
                    <td className="tm3-total">
                      <strong>{money(yearTotal("owner", ownerEx, "a"))}</strong>
                      <small>{filled("owner", ownerEx)}/12 months</small>
                    </td>
                    {groups.map((g, i) => cell("owner", g, ownerEx, (gg) => gg.every(ownerEnabled), i))}
                  </tr>
                </tbody>
              </table>
            </div>
            {people.length > 0 && (
              <p className={`tm-hint tm3-note ${anyOver ? "over" : ""}`}>
                Unallocated {money(r2(yearTotal("owner", ownerEx, "a") - sumOver(months, (m) => kidSum(m, "a"))))} of {money(yearTotal("owner", ownerEx, "a"))}
              </p>
            )}

            {/* already assigned targets (company view) */}
            {isManager && isCompany && (
              <>
                <div className="tm3-subhead">
                  <strong>{assigned.length} Assigned</strong>
                  <span className="tm3-info" title="Targets already given directly to a person. Click a month to add or change its target (use “Apply to all” to fill every month). Click a name to open their split.">i</span>
                </div>
                <div className="tm3-scroll">
                  <table className="tm3-table" style={tableW}>
                    {cols}
                    {headRow}
                    <tbody>
                      {assigned.length === 0 && (
                        <tr><td className="tm3-none" colSpan={2 + groups.length}>No targets assigned for {year} yet.</td></tr>
                      )}
                      {assigned.map((o) => {
                        const exOf = asEx(o);
                        const rowsOf = o.months.filter(Boolean);
                        const drafts = rowsOf.filter((r) => r.status === "DRAFT").length;
                        const status = drafts === 0 ? "Live" : drafts === rowsOf.length ? "Draft" : "Part draft";
                        return (
                          <tr key={o.id}>
                            <td className="tm3-name">
                              <span className="tm2-who">
                                <Avatar name={o.name} />
                                <button type="button" className="tm3-addowner" disabled={saving} title="Open this person's split"
                                  onClick={() => setOwnerId(o.id)}><span className="tm3-nm">{o.name}</span></button>
                                <span className="tm-hint">{ROLE_LABEL[o.role] || roleTag(everyone.find((e) => e.id === o.id) || {})}</span>
                                <span className={`tm-pill ${status === "Draft" ? "DRAFT" : status === "Live" ? "ACTIVE" : "PARTIALLY_ACHIEVED"}`}>{status}</span>
                              </span>
                            </td>
                            <td className="tm3-total">
                              <strong>{money(yearTotal(asKey(o), exOf, "a"))}</strong>
                              <small>{filled(asKey(o), exOf)}/12 months</small>
                            </td>
                            {groups.map((g, i) => cell(asKey(o), g, exOf, () => true, i))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {/* sub-targets: one row per person */}
            <div className="tm3-subhead">
              <button type="button" className="tm2-chev" aria-expanded={subOpen} aria-label={`${subOpen ? "Hide" : "Show"} sub-targets`}
                onClick={() => setSubOpen((o) => !o)}>{subOpen ? "▾" : "▸"}</button>
              <strong>{people.length} Sub-target</strong>
              <span className="tm3-info" title="Click a month to set its amount and count. Tick “Apply to all” to fill the whole row.">i</span>
            </div>
            {subOpen && (
              <div className="tm3-scroll">
                <table className="tm3-table" style={tableW}>
                  {cols}
                  {headRow}
                  <tbody>
                    {people.map((p) => {
                      const exOf = kidEx(p.id);
                      const unsaved = !Object.keys(kids[p.id] || {}).length;
                      const enabledOf = (gg) => gg.every((m) => monthReady(m) && (canCreateKid || kids[p.id]?.[m]));
                      return (
                        <tr key={p.id}>
                          <td className="tm3-name">
                            <span className="tm2-who">
                              <Avatar name={p.name} /><span className="tm3-nm">{p.name}</span>
                              <span className="tm-hint">{roleTag(everyone.find((e) => e.id === p.id) || {})}</span>
                              {unsaved && (
                                <button type="button" className="tm3-x" aria-label={`Remove ${p.name}`} disabled={saving}
                                  onClick={() => {
                                    setAdded((a) => a.filter((x) => x !== p.id));
                                    setEdits((o) => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith(`${p.id}:`))));
                                  }}>✕</button>
                              )}
                            </span>
                          </td>
                          <td className="tm3-total">
                            <strong>{money(yearTotal(p.id, exOf, "a"))}</strong>
                            <small>{fmtCount(yearTotal(p.id, exOf, "v"))} count · {filled(p.id, exOf)}/12</small>
                          </td>
                          {groups.map((g, i) => cell(p.id, g, exOf, enabledOf, i))}
                        </tr>
                      );
                    })}
                    <tr>
                      <td className="tm3-addrow" colSpan={2 + groups.length}>
                        {canCreateKid ? (
                          <PersonPicker className="tm3-addowner" people={pickable} disabled={saving || !typeName}
                            onPick={(id) => setAdded((a) => [...a, id])}>
                            <span aria-hidden="true">＋</span><span>Add sub target</span>
                          </PersonPicker>
                        ) : <span className="tm-hint">Only the team lead can add people to this split.</span>}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
            {view !== "month" && <p className="tm-hint">Entering a {view === "quarter" ? "quarter" : "year"} value spreads it evenly over its months. Switch to 12 months to fine-tune.</p>}
          </>
        )}
      </div>

      <div className="tm3-foot">
        <span className="tm-hint">{changedCells.length ? `${changedCells.length} cell${changedCells.length === 1 ? "" : "s"} changed` : draftRows.length ? `${draftRows.length} draft month${draftRows.length === 1 ? "" : "s"}` : "No changes yet"}</span>
        <span className="tm-hint">Save as</span>
        <div className="tm3-seg" role="group" aria-label="Status"
          title={live ? "Live targets are tracked from now on" : "Drafts are saved but not tracked until they are made Live"}>
          <button type="button" className={!live ? "on" : ""} disabled={saving} onClick={() => setLive(false)}>Draft</button>
          <button type="button" className={live ? "on" : ""} disabled={saving} onClick={() => setLive(true)}>Live</button>
        </div>
        <button type="button" className="cd-btn ghost" disabled={saving}
          onClick={inline ? () => { setEdits({}); setAdded([]); } : onClose}>{inline ? "Reset" : "Cancel"}</button>
        <button type="button" className="cd-btn" onClick={save} disabled={!canSave}>{saving ? "Saving…" : live ? "Set target" : "Save draft"}</button>
      </div>
    </div>
  );
}