import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { targetService } from "./targetService";
import YearlyPlanner from "./YearlyPlanner";
import AssignedTargets from "./AssignedTargets";
import DealsBoard from "./DealsBoard";
import PipelineBoard from "./PipelineBoard";
import { Toasts } from "./TargetComponents";
import { TargetsProvider } from "./TargetsContext";

// Self-contained on purpose: it only uses the app's global cd-* classes (styles.js)
// plus TARGET_CSS, so it has no import path into the dashboard's ui.jsx / orgApi.js.
// All achievement numbers come from the backend; this page only displays them.
//
// Assignment chain (enforced by the backend, mirrored here): manager -> team lead -> user.
// The options endpoint returns `capabilities` and only the people the current user may assign to.

const PAGE_SIZE = 20;
const PERIODS = ["MONTHLY", "QUARTERLY", "HALF_YEARLY", "YEARLY", "CUSTOM"];
const PERIOD_MONTHS = { MONTHLY: 1, QUARTERLY: 3, HALF_YEARLY: 6, YEARLY: 12 };
const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"];
// Which payload field carries the assignee for each level.
const LEVEL_FIELD = { DEPARTMENT: "department_id", TEAM: "team", EMPLOYEE: "employee", PROJECT: "project" };
const ENTITY_FIELDS = Object.values(LEVEL_FIELD);
// Stored statuses only. ACHIEVED / IN_PROGRESS etc. are calculated live, so they cannot be filtered server-side.
const STORED_STATUS = [["DRAFT", "Draft"], ["ACTIVE", "Live"], ["CANCELLED", "Cancelled"]];
const SORTS = [["", "Newest first"], ["end_date", "Ending soonest"], ["name", "Name A–Z"], ["-target_value", "Highest value"]];

const pretty = (s) => String(s || "").replaceAll("_", " ").toLowerCase();
const asList = (d) => (Array.isArray(d) ? d : d?.results || []);
const num = (v) => (v === "" || v === null || v === undefined ? 0 : Number(v) || 0);
const assigneeLabel = (r) =>
  r.employee_name || r.team_name || r.project_name || (r.department_id ? `Department #${r.department_id}` : "Organization");

function periodEnd(startMonth, period) {
  const n = PERIOD_MONTHS[period];
  if (!n || !startMonth) return "";
  const [y, m] = startMonth.split("-").map(Number);
  const idx = y * 12 + (m - 1) + n - 1;
  const yy = Math.floor(idx / 12);
  const mm = idx % 12;
  const last = new Date(yy, mm + 1, 0).getDate();
  return `${yy}-${String(mm + 1).padStart(2, "0")}-${String(last).padStart(2, "0")}`;
}

// DRF error body -> { field: [messages], _: general message }
function toFormErrors(e) {
  const d = e.data;
  const fields = d && typeof d === "object" && !Array.isArray(d) ? { ...d } : {};
  const general = [fields.non_field_errors, fields.detail, Array.isArray(d) ? d : null].flat().filter(Boolean).join(" ");
  return { ...fields, _: general || (Object.keys(fields).length ? "" : e.message) };
}

const blank = (level) => ({
  name: "", description: "", target_type: "", level: level || "EMPLOYEE", assignee: "",
  target_value: "", target_amount: "", unit: "", period: "MONTHLY", start_month: "", start_date: "", end_date: "",
  priority: "MEDIUM", remarks: "", reason: "",
});

const fromRow = (row) => ({
  name: row.name, description: row.description || "", target_type: String(row.target_type), level: row.level,
  assignee: String(row[LEVEL_FIELD[row.level]] ?? ""), target_value: row.target_value,
  target_amount: row.target_amount ?? "", unit: row.unit || "",
  period: row.period, start_month: row.start_date?.slice(0, 7) || "", start_date: row.start_date,
  end_date: row.end_date, priority: row.priority, remarks: row.remarks || "", reason: "",
});

// A new child target pre-filled from the target it is distributed from (same type, unit and period).
const fromParent = (info, options) => {
  const p = info.parent;
  const allowed = (options.levels || []).filter((l) => info.child_levels.includes(l));
  return {
    ...blank(allowed[0] || info.child_levels[0]),
    name: `${p.name} – allocation`, target_type: String(p.target_type), unit: p.unit || "",
    period: p.period, start_month: p.start_date?.slice(0, 7) || "", start_date: p.start_date, end_date: p.end_date,
    priority: p.priority,
  };
};

function buildPayload(f, editing, parentId) {
  const p = {
    name: f.name.trim(), description: f.description, target_type: Number(f.target_type), level: f.level,
    target_value: f.target_value, target_amount: f.target_amount === "" ? null : f.target_amount,
    period: f.period, priority: f.priority, remarks: f.remarks,
  };
  if (f.unit) p.unit = f.unit;
  if (f.period === "CUSTOM") { p.start_date = f.start_date; p.end_date = f.end_date; }
  else p.start_date = f.start_month ? `${f.start_month}-01` : "";   // end date is derived by the server
  const own = LEVEL_FIELD[f.level];
  if (editing) {
    ENTITY_FIELDS.forEach((k) => { p[k] = k === own ? Number(f.assignee) : null; });
    if (f.reason.trim()) p.reason = f.reason.trim();
  } else {
    if (own) p[own] = Number(f.assignee);
    if (parentId) p.parent = parentId;
  }
  return p;
}

function Modal({ title, onClose, wide, children }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="cd-modal" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`cd-card cd-modal-box ${wide ? "tm-wide-box" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

function TargetForm({ initial, editing, fixedLevel, parentInfo, types, options, busy, errors, onSubmit, onClose }) {
  const [f, setF] = useState(initial);
  const set = (k, v) => setF((o) => ({ ...o, [k]: v }));
  const err = (...keys) => keys.map((k) => errors[k]).filter(Boolean).flat().join(" ");
  const Err = ({ keys }) => (err(...keys) ? <span className="err">{err(...keys)}</span> : null);

  const levels = (options.levels || []).filter((l) =>
    parentInfo ? parentInfo.child_levels.includes(l) : !fixedLevel || l === fixedLevel);
  // When distributing, offer only the parent's eligible members that this user may also assign to.
  const assignableEmployees = new Set((options.employees || []).map((x) => x.id));
  const employeeChoices = parentInfo?.eligible_members?.length
    ? parentInfo.eligible_members.filter((m) => assignableEmployees.has(m.id))
        .map((m) => [m.id, `${m.name} (allocated ${m.allocated})`])
    : (options.employees || []).map((x) => [x.id, x.name]);
  const assignees = {
    EMPLOYEE: employeeChoices,
    TEAM: (options.teams || []).map((x) => [x.id, x.name]),
    PROJECT: (options.projects || []).map((x) => [x.id, x.name]),
    DEPARTMENT: (options.departments || []).map((x) => [x.id, x.label]),
  }[f.level] || [];
  // Manager assigns to team leads, team lead assigns to users: name the role in the label.
  const roles = options.capabilities?.assignable_roles || [];
  const assigneeWord = f.level === "EMPLOYEE" && roles.length === 1 ? pretty(roles[0]) : pretty(f.level);
  const type = types.find((t) => String(t.id) === String(f.target_type));
  const end = f.period === "CUSTOM" ? f.end_date : periodEnd(f.start_month, f.period);
  const title = editing ? "Edit target" : parentInfo ? `Distribute · ${parentInfo.parent.name}` : "Create target";

  return (
    <Modal title={title} onClose={busy ? () => {} : onClose} wide>
      <form className="cd-form" onSubmit={(e) => { e.preventDefault(); onSubmit(buildPayload(f, editing, parentInfo?.parent.id)); }}>
        {errors._ && <div className="cd-msg bad cd-span" role="alert">{errors._}</div>}
        {parentInfo && (
          <div className="cd-msg ok cd-span">
            <span>
              Undistributed balance: <b>{parentInfo.undistributed} {parentInfo.parent.unit}</b> of {parentInfo.target_value}
              {parentInfo.target_amount != null && <> · amount <b>{parentInfo.undistributed_amount}</b> of {parentInfo.target_amount}</>}
            </span>
          </div>
        )}
        <Err keys={["parent"]} />
        <label className="cd-span">Target name
          <input className="cd-in" required value={f.name} onChange={(e) => set("name", e.target.value)} />
          <Err keys={["name"]} />
        </label>
        <label>Target type
          <select className="cd-sel" required disabled={!!parentInfo} value={f.target_type} onChange={(e) => { set("target_type", e.target.value); }}>
            <option value="">Select type</option>
            {types.filter((t) => t.is_active || String(t.id) === String(f.target_type)).map((t) => (
              <option key={t.id} value={t.id}>{t.name} ({pretty(t.metric)})</option>
            ))}
          </select>
          {types.length === 0 && <span className="tm-hint">No target types yet — create one first.</span>}
          <Err keys={["target_type"]} />
        </label>
        <label>Level
          <select className="cd-sel" value={f.level} onChange={(e) => setF((o) => ({ ...o, level: e.target.value, assignee: "" }))}>
            {levels.map((l) => <option key={l} value={l}>{pretty(l)}</option>)}
          </select>
          <Err keys={["level"]} />
        </label>
        {LEVEL_FIELD[f.level] && (
          <label className="cd-span">Assign to ({assigneeWord})
            <select className="cd-sel" required value={f.assignee} onChange={(e) => set("assignee", e.target.value)}>
              <option value="">Select…</option>
              {assignees.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
            {assignees.length === 0 && <span className="tm-hint">Nothing available for your role and access level.</span>}
            <Err keys={[LEVEL_FIELD[f.level]]} />
          </label>
        )}
        <label>Target value <span className="tm-hint">(count)</span>
          <input className="cd-in" required type="number" min="0.01" step="0.01" value={f.target_value} onChange={(e) => set("target_value", e.target.value)} />
          <Err keys={["target_value"]} />
        </label>
        <label>Target amount <span className="tm-hint">(optional)</span>
          <input className="cd-in" type="number" min="0" step="0.01" value={f.target_amount} onChange={(e) => set("target_amount", e.target.value)} />
          <Err keys={["target_amount"]} />
        </label>
        <label>Unit <span className="tm-hint">(defaults to the type's unit{type ? `: ${type.unit}` : ""})</span>
          <input className="cd-in" readOnly={!!parentInfo} value={f.unit} placeholder={type?.unit || "count"} onChange={(e) => set("unit", e.target.value)} />
          <Err keys={["unit"]} />
        </label>
        <label>Period
          <select className="cd-sel" value={f.period} onChange={(e) => set("period", e.target.value)}>
            {PERIODS.map((p) => <option key={p} value={p}>{pretty(p)}</option>)}
          </select>
          <Err keys={["period"]} />
        </label>
        <label className="cd-span">Priority
          <select className="cd-sel" value={f.priority} onChange={(e) => set("priority", e.target.value)}>
            {PRIORITIES.map((p) => <option key={p} value={p}>{pretty(p)}</option>)}
          </select>
        </label>
        {f.period === "CUSTOM" ? (
          <>
            <label>Start date
              <input className="cd-in" required type="date" value={f.start_date} onChange={(e) => set("start_date", e.target.value)} />
              <Err keys={["start_date"]} />
            </label>
            <label>End date
              <input className="cd-in" required type="date" value={f.end_date} onChange={(e) => set("end_date", e.target.value)} />
              <Err keys={["end_date"]} />
            </label>
          </>
        ) : (
          <>
            <label>Starts in
              <input className="cd-in" required type="month" value={f.start_month} onChange={(e) => set("start_month", e.target.value)} />
              <Err keys={["start_date"]} />
            </label>
            <label>Ends on <span className="tm-hint">(calculated)</span>
              <input className="cd-in" readOnly value={end} placeholder="Pick a start month" />
              <Err keys={["end_date"]} />
            </label>
          </>
        )}
        <label className="cd-span">Description
          <textarea value={f.description} onChange={(e) => set("description", e.target.value)} />
        </label>
        <label className="cd-span">Remarks
          <textarea value={f.remarks} onChange={(e) => set("remarks", e.target.value)} />
        </label>
        {editing && (
          <label className="cd-span">Reason for change <span className="tm-hint">(saved in history)</span>
            <input className="cd-in" maxLength={255} value={f.reason} onChange={(e) => set("reason", e.target.value)} />
          </label>
        )}
        <div className="cd-actions cd-span">
          <button className="cd-btn" disabled={busy}>{busy ? "Saving…" : "Save target"}</button>
          <button type="button" className="cd-btn ghost" onClick={onClose} disabled={busy}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

function TargetTypeForm({ metrics, busy, errors, onSubmit, onClose }) {
  const [f, setF] = useState({ code: "", name: "", metric: "", unit: "count", description: "" });
  const set = (k, v) => setF((o) => ({ ...o, [k]: v }));
  const err = (k) => [errors[k]].flat().filter(Boolean).join(" ");
  return (
    <Modal title="New target type" onClose={busy ? () => {} : onClose}>
      <form className="cd-form" onSubmit={(e) => { e.preventDefault(); onSubmit({ ...f, code: f.code.trim(), name: f.name.trim() }); }}>
        {errors._ && <div className="cd-msg bad cd-span" role="alert">{errors._}</div>}
        <label>Code <span className="tm-hint">(unique, e.g. LEADS)</span>
          <input className="cd-in" required maxLength={40} value={f.code} onChange={(e) => set("code", e.target.value)} />
          {err("code") && <span className="err">{err("code")}</span>}
        </label>
        <label>Name
          <input className="cd-in" required maxLength={100} value={f.name} onChange={(e) => set("name", e.target.value)} />
          {err("name") && <span className="err">{err("name")}</span>}
        </label>
        <label>Metric <span className="tm-hint">(what is counted from CRM records)</span>
          <select className="cd-sel" required value={f.metric} onChange={(e) => set("metric", e.target.value)}>
            <option value="">Select metric</option>
            {metrics.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
          {err("metric") && <span className="err">{err("metric")}</span>}
        </label>
        <label>Unit
          <input className="cd-in" maxLength={30} value={f.unit} onChange={(e) => set("unit", e.target.value)} />
          {err("unit") && <span className="err">{err("unit")}</span>}
        </label>
        <label className="cd-span">Description
          <textarea value={f.description} onChange={(e) => set("description", e.target.value)} />
        </label>
        <div className="cd-actions cd-span">
          <button className="cd-btn" disabled={busy}>{busy ? "Saving…" : "Save type"}</button>
          <button type="button" className="cd-btn ghost" onClick={onClose} disabled={busy}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

function DistributionModal({ target, reloadKey, canCreate, onAdd, onDistributed, onClose }) {
  const [state, setState] = useState({ data: null, error: "" });
  const [alloc, setAlloc] = useState({});            // member id -> { value, amount } typed by the person distributing
  const [activate, setActivate] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [pick, setPick] = useState("");                // one-at-a-time assignment: chosen member, count, amount
  const [oneV, setOneV] = useState("");
  const [oneA, setOneA] = useState("");
  const [oneError, setOneError] = useState("");

  useEffect(() => {
    let live = true;
    setState({ data: null, error: "" });
    setAlloc({}); setSaveError(""); setOneError("");
    targetService.distribution(target.id)
      .then((d) => live && setState({ data: d, error: "" }))
      .catch((e) => live && setState({ data: null, error: e.message }));
    return () => { live = false; };
  }, [target.id, reloadKey]);

  const d = state.data;
  const unit = target.unit;
  const pct = d && Number(d.target_value) ? Math.min(100, (Number(d.allocated) / Number(d.target_value)) * 100) : 0;
  const hasAmount = !!d && d.target_amount !== null && d.target_amount !== undefined;

  // Split table: the person distributing chooses every number; totals can never exceed the balance.
  const splitLevel = !!d && d.can_distribute && canCreate && d.child_levels.includes("EMPLOYEE");
  const members = d ? d.eligible_members : [];
  const open = members.filter((m) => !(num(m.allocated) > 0));   // one live slice per person
  const freeValue = d ? num(d.undistributed) : 0;
  const freeAmount = hasAmount ? num(d.undistributed_amount) : 0;
  const sumValue = Object.values(alloc).reduce((s, a) => s + num(a.value), 0);
  const sumAmount = Object.values(alloc).reduce((s, a) => s + num(a.amount), 0);
  const overValue = sumValue - freeValue > 0.005;
  const overAmount = sumAmount - freeAmount > 0.005;
  const rowsToSave = Object.entries(alloc).filter(([, a]) => num(a.value) > 0);
  const canSave = splitLevel && rowsToSave.length > 0 && !overValue && !overAmount && !saving;

  // Other levels (e.g. an organization target to teams/projects) still use the single-allocation form.
  const otherLevels = !!d && d.child_levels.some((l) => l !== "EMPLOYEE");
  const canAdd = !!d && canCreate && d.can_distribute && otherLevels && num(d.undistributed) > 0;

  // One member at a time: pick a member, type count (+ amount), Assign, then move on to the next member.
  // The balance and the member list reload after every assignment, so the next person is ready.
  const pickId = open.some((m) => String(m.id) === String(pick)) ? String(pick) : "";
  const canAssignOne = splitLevel && !!pickId && num(oneV) > 0 && num(oneV) - freeValue <= 0.005
    && (!hasAmount || num(oneA) - freeAmount <= 0.005) && !saving;
  const assignOne = async () => {
    setSaving(true); setOneError("");
    try {
      await targetService.distribute(target.id, {
        allocations: [{ employee: Number(pickId), value: String(oneV), amount: num(oneA) > 0 ? String(oneA) : "0" }],
        activate,
      });
      setPick(""); setOneV(""); setOneA("");
      onDistributed(1, activate);
    } catch (e) {
      setOneError(e.message);
    } finally { setSaving(false); }
  };

  const setCell = (id, k, v) => setAlloc((o) => ({ ...o, [id]: { value: "", amount: "", ...o[id], [k]: v } }));

  // Convenience only: pre-fills the boxes with an even split. The person can still edit every number.
  const fillEqually = () => {
    if (!open.length) return;
    const n = open.length;
    const step = unit === "count" ? 1 : 0.01;
    const base = Math.floor(freeValue / n / step + 1e-9) * step;
    const extra = Math.round((freeValue - base * n) / step);
    const baseAmt = hasAmount ? Math.floor((freeAmount / n) * 100 + 1e-9) / 100 : 0;
    const extraAmt = hasAmount ? Math.round((freeAmount - baseAmt * n) * 100) : 0;
    const next = {};
    open.forEach((m, i) => {
      next[m.id] = {
        value: (base + (i < extra ? step : 0)).toFixed(2),
        amount: hasAmount ? (baseAmt + (i < extraAmt ? 0.01 : 0)).toFixed(2) : "",
      };
    });
    setAlloc(next);
  };

  const save = async () => {
    const allocations = rowsToSave.map(([id, a]) => ({
      employee: Number(id), value: String(a.value), amount: num(a.amount) > 0 ? String(a.amount) : "0",
    }));
    setSaving(true); setSaveError("");
    try {
      await targetService.distribute(target.id, { allocations, activate });
      setAlloc({});
      onDistributed(allocations.length, activate);
    } catch (e) {
      setSaveError(e.message);
    } finally { setSaving(false); }
  };

  return (
    <Modal title={`Distribution · ${target.name}`} onClose={onClose} wide>
      {state.error && <div className="cd-msg bad" role="alert">{state.error}</div>}
      {!d && !state.error && <p className="cd-state" role="status">Loading…</p>}
      {d && (
        <>
          <div className="tm-bal">
            <div><span>Target</span><strong>{d.target_value} {unit}</strong></div>
            <div><span>Distributed</span><strong>{d.allocated} {unit}</strong></div>
            <div className={d.over_allocated ? "over" : ""}><span>Undistributed</span><strong>{d.undistributed} {unit}</strong></div>
            <div><span>Achieved by allocations</span><strong>{d.allocated_actual} {unit}</strong></div>
          </div>
          {hasAmount && (
            <div className="tm-bal">
              <div><span>Amount</span><strong>{d.target_amount}</strong></div>
              <div><span>Amount distributed</span><strong>{d.allocated_amount}</strong></div>
              <div className={d.over_allocated_amount ? "over" : ""}><span>Amount undistributed</span><strong>{d.undistributed_amount}</strong></div>
            </div>
          )}
          <div className="tm-track" role="progressbar" aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100">
            <div className={`tm-fill ${pct >= 100 ? "done" : ""}`} style={{ width: `${pct}%` }} />
          </div>
          {(d.over_allocated || d.over_allocated_amount) && <p className="tm-warn">Child targets add up to more than this target. Reduce or cancel one of them.</p>}
          {d.ineligible_children > 0 && (
            <p className="tm-warn">{d.ineligible_children} allocation(s) belong to people this target can no longer be distributed to. Reassign or cancel them.</p>
          )}

          <h3 style={{ margin: "14px 0 0" }}>Allocations</h3>
          {d.children.length === 0 ? <p className="cd-state">Nothing distributed yet.</p> : (
            <div className="tm-scroll">
              <table className="tm-sub-table">
                <thead><tr><th>Assigned to</th><th>Target</th>{hasAmount && <th>Amount</th>}<th>Achieved</th>{hasAmount && <th>Revenue</th>}<th>Status</th></tr></thead>
                <tbody>
                  {d.children.map((ch) => {
                    const status = ch.calculated_status || ch.status;
                    return (
                      <tr key={ch.id}>
                        <td>{assigneeLabel(ch)}{!ch.eligible && <span className="tm-warn"> · not eligible</span>}</td>
                        <td>{ch.target_value}</td>
                        {hasAmount && <td>{ch.target_amount ?? "—"}</td>}
                        <td>{ch.calculation_error ? <span className="tm-warn">{ch.calculation_error}</span> : `${ch.actual ?? "—"} (${ch.achievement_percentage ?? "—"}%)`}</td>
                        {hasAmount && (
                          <td>{ch.amount_actual != null ? `${ch.amount_actual} (${ch.amount_attainment_percentage}%)` : "—"}</td>
                        )}
                        <td><span className={`tm-pill ${status}`}>{pretty(status)}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {splitLevel && open.length > 0 && (
            <>
              <h3 style={{ margin: "6px 0 0" }}>Assign to a member <span className="tm-hint">(one at a time, then pick the next)</span></h3>
              <div className="tm-one">
                <select className="cd-in" aria-label="Member" value={pickId} disabled={saving} onChange={(e) => setPick(e.target.value)}>
                  <option value="">Select member</option>
                  {open.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
                <input className="cd-in" type="number" min="0" step="0.01" placeholder={`Count (${unit})`} aria-label="Count"
                  value={oneV} disabled={saving} onChange={(e) => setOneV(e.target.value)} />
                {hasAmount && (
                  <input className="cd-in" type="number" min="0" step="0.01" placeholder="Amount" aria-label="Amount"
                    value={oneA} disabled={saving} onChange={(e) => setOneA(e.target.value)} />
                )}
                <button type="button" className="cd-btn" onClick={assignOne} disabled={!canAssignOne}>{saving ? "Assigning…" : "Assign"}</button>
              </div>
              <p className="tm-hint">Left to distribute: {freeValue} {unit}{hasAmount ? ` · amount ${freeAmount}` : ""}</p>
              {oneError && <div className="cd-msg bad" role="alert">{oneError}</div>}
            </>
          )}

          {splitLevel && (
            <>
              <h3 style={{ margin: "6px 0 0" }}>{open.length > 0 ? "Or split among several at once" : "Split among people"} <span className="tm-hint">(you choose every number)</span></h3>
              {open.length === 0 ? (
                <p className="cd-state">
                  {members.length === 0 ? "There is nobody you can distribute this target to." : "Everyone available already has an allocation. Edit those targets to change them."}
                </p>
              ) : (
                <>
                  <div className="tm-scroll">
                    <table className="tm-sub-table tm-split">
                      <thead>
                        <tr><th>Member</th><th>Count ({unit})</th>{hasAmount && <th>Amount</th>}</tr>
                      </thead>
                      <tbody>
                        {members.map((m) => {
                          const has = num(m.allocated) > 0;
                          const a = alloc[m.id] || { value: "", amount: "" };
                          return (
                            <tr key={m.id} className={has ? "done" : ""}>
                              <td>{m.name}{has && <span className="tm-hint"> · already has {m.allocated}</span>}</td>
                              <td><input type="number" min="0" step="0.01" aria-label={`Count for ${m.name}`} disabled={has || saving}
                                value={a.value} onChange={(e) => setCell(m.id, "value", e.target.value)} /></td>
                              {hasAmount && (
                                <td><input type="number" min="0" step="0.01" aria-label={`Amount for ${m.name}`} disabled={has || saving}
                                  value={a.amount} onChange={(e) => setCell(m.id, "amount", e.target.value)} /></td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr>
                          <td>Left to distribute</td>
                          <td className={overValue ? "tm-warn" : ""}>{(freeValue - sumValue).toFixed(2)}</td>
                          {hasAmount && <td className={overAmount ? "tm-warn" : ""}>{(freeAmount - sumAmount).toFixed(2)}</td>}
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                  {(overValue || overAmount) && <p className="tm-warn">The numbers add up to more than the undistributed balance.</p>}
                  {saveError && <div className="cd-msg bad" role="alert">{saveError}</div>}
                  <label className="tm-check">
                    <input type="checkbox" checked={activate} onChange={(e) => setActivate(e.target.checked)} /> Start tracking immediately
                  </label>
                  <div className="cd-actions">
                    <button type="button" className="cd-btn ghost" onClick={fillEqually} disabled={saving}>Fill equally</button>
                    <button type="button" className="cd-btn" onClick={save} disabled={!canSave}>{saving ? "Saving…" : "Save distribution"}</button>
                  </div>
                </>
              )}
            </>
          )}

          {!splitLevel && members.length > 0 && (
            <>
              <h3 style={{ margin: "6px 0 0" }}>Eligible members</h3>
              <div className="tm-scroll">
                <table className="tm-sub-table">
                  <thead><tr><th>Member</th><th>Allocated</th></tr></thead>
                  <tbody>
                    {members.map((m) => (
                      <tr key={m.id}><td>{m.name}</td><td>{num(m.allocated) > 0 ? `${m.allocated} ${unit}` : "—"}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
      <div className="cd-actions">
        {canAdd && <button type="button" className="cd-btn" onClick={() => onAdd(d)}>Add allocation</button>}
        <button type="button" className="cd-btn ghost" onClick={onClose}>Close</button>
      </div>
    </Modal>
  );
}

function HistoryModal({ target, onClose }) {
  const [state, setState] = useState({ rows: null, error: "" });
  useEffect(() => {
    let live = true;
    targetService.history(target.id)
      .then((d) => live && setState({ rows: asList(d), error: "" }))
      .catch((e) => live && setState({ rows: [], error: e.message }));
    return () => { live = false; };
  }, [target.id]);

  const changes = (h) => {
    const keys = new Set([...Object.keys(h.before || {}), ...Object.keys(h.after || {})]);
    return [...keys].filter((k) => String(h.before?.[k] ?? "") !== String(h.after?.[k] ?? ""))
      .map((k) => `${pretty(k)}: ${h.before?.[k] ?? "—"} → ${h.after?.[k] ?? "—"}`);
  };

  return (
    <Modal title={`History · ${target.name}`} onClose={onClose} wide>
      {state.error && <div className="cd-msg bad" role="alert">{state.error}</div>}
      {state.rows === null && <p className="cd-state" role="status">Loading…</p>}
      {state.rows && !state.rows.length && !state.error && <p className="cd-state">No history yet.</p>}
      {state.rows && state.rows.length > 0 && (
        <ul className="tm-hist">
          {state.rows.map((h) => (
            <li key={h.id}>
              <strong>{pretty(h.action)}</strong>
              <small>
                {new Date(h.changed_at).toLocaleString()}
                {h.changed_by_name ? ` · ${h.changed_by_name}` : ""}
                {h.reason ? ` · ${h.reason}` : ""}
              </small>
              {h.action === "CREATED"
                ? <small>Target created.</small>
                : changes(h).map((c) => <small key={c}>{c}</small>)}
            </li>
          ))}
        </ul>
      )}
      <div className="cd-actions"><button type="button" className="cd-btn ghost" onClick={onClose}>Close</button></div>
    </Modal>
  );
}

// Revenue progress of the amount target (won / open deals closing inside the period).
// Colour: red below 50%, amber 50 to 99%, green at 100% or more.
const amountTone = (p) => (p >= 100 ? "done" : p >= 50 ? "amber" : "red");

function AmountProgress({ r }) {
  if (r.amount_error) return <small className="tm-warn">Amount not tracked: {r.amount_error}</small>;
  if (r.amount_actual == null) return <small>Amount target: {r.target_amount}</small>;
  const pct = Number(r.amount_attainment_percentage || 0);
  return (
    <div className="tm-prog tm-rev">
      <b>Revenue {r.amount_actual} / {r.target_amount}</b>
      <div className="tm-track" role="progressbar" aria-valuenow={Math.min(100, pct)} aria-valuemin="0" aria-valuemax="100">
        <div className={`tm-fill ${amountTone(pct)}`} style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
      <small>{r.amount_attainment_percentage}% · pending {r.amount_pending} · unallocated {r.amount_unallocated ?? "—"}</small>
    </div>
  );
}

// ---- view dropdown ("Main table"-style) ----
// "Main table"-style view dropdown: a button showing the current view, a popover with a search box,
// the list of views, and an optional "+ Add view" footer (shown only when onAdd is given).

const Icon = ({ name }) => {
  const p = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
  if (name === "chart") return <svg {...p}><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 17v-4M12 17V8M16 17v-6" /></svg>;
  if (name === "pipeline") return <svg {...p}><rect x="3" y="4" width="5" height="16" rx="1" /><rect x="10" y="4" width="5" height="10" rx="1" /><rect x="17" y="4" width="4" height="13" rx="1" /></svg>;
  if (name === "grid") return <svg {...p}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 10h18M3 15h18M9 4v16M15 4v16" /></svg>;
  if (name === "calendar") return <svg {...p}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>;
  return <svg {...p}><path d="M4 6h16M4 12h16M4 18h16" /></svg>;
};

function ViewSwitcher({ views, value, onChange, onAdd }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const box = useRef(null);
  const current = views.find((v) => v.key === value) || views[0];
  const list = useMemo(() => views.filter((v) => v.label.toLowerCase().includes(q.trim().toLowerCase())), [views, q]);

  useEffect(() => {
    if (!open) return undefined;
    const down = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open]);

  const pick = (k) => { onChange(k); setOpen(false); setQ(""); };

  return (
    <div className="vs" ref={box}>
      <button type="button" className="vs-btn" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon name={current.icon} /><span>{current.label}</span><span className="vs-chev" aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="vs-pop" role="listbox" aria-label="Views">
          <input className="vs-search" autoFocus placeholder="Search view" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="vs-list">
            {list.map((v) => (
              <button key={v.key} type="button" role="option" aria-selected={v.key === value}
                className={`vs-item${v.key === value ? " on" : ""}`} onClick={() => pick(v.key)}>
                <Icon name={v.icon} /><span>{v.label}</span>
              </button>
            ))}
            {list.length === 0 && <div className="vs-none">No views found</div>}
          </div>
          {onAdd && <button type="button" className="vs-add" onClick={() => { setOpen(false); onAdd(); }}>＋ Add view</button>}
        </div>
      )}
    </div>
  );
}

export default function TargetManagement({ level = "" }) {
  const { perms = {} } = useOutletContext() || {};
  const can = (a) => !!perms[`target_management.${a}`];

  const [rows, setRows] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [summary, setSummary] = useState({});
  const [types, setTypes] = useState([]);
  const [options, setOptions] = useState({});
  const [caps, setCaps] = useState(null);              // { role, assignable_roles, can_assign, can_distribute }
  const [filters, setFilters] = useState({ status: "", period: "", target_type: "", date_from: "", date_to: "", search: "", ordering: "" });
  const [searchText, setSearchText] = useState("");
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState(null);          // { editing: row | null, parent: distribution | null }
  const [typeForm, setTypeForm] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [cancelRow, setCancelRow] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [historyRow, setHistoryRow] = useState(null);
  const [distRow, setDistRow] = useState(null);
  const [distKey, setDistKey] = useState(0);
  const [assignedKey, setAssignedKey] = useState(0);   // bumped when the planner closes so the assigned list reloads
  const [plannerOpen, setPlannerOpen] = useState(null);   // null = closed, { owner } = open   // "New target" on the Employee page opens the yearly grid
  const [tab, setTab] = useState("assigned");   // current view, chosen from the view dropdown   // yearly grid or the target list
  const seq = useRef(0);                           // ignore responses from superseded requests

  const setFilter = (k, v) => { setFilters((f) => ({ ...f, [k]: v })); setPage(1); };

  useEffect(() => {
    const t = setTimeout(() => {
      const v = searchText.trim();
      if (v !== filters.search) { setFilters((f) => ({ ...f, search: v })); setPage(1); }
    }, 350);
    return () => clearTimeout(t);
  }, [searchText, filters.search]);

  const load = useCallback(async () => {
    const mine = ++seq.current;
    setBusy(true); setError("");
    try {
      const base = { ...filters, ...(level ? { level } : {}) };
      const { ordering, ...dashParams } = base;
      const [l, d] = await Promise.all([targetService.list({ ...base, page }), targetService.dashboard(dashParams)]);
      if (mine !== seq.current) return;
      const items = asList(l);
      setRows(items); setCount(l?.count ?? items.length); setSummary(d || {});
    } catch (e) {
      if (mine !== seq.current) return;
      if (e.status === 404 && page > 1) { setPage(1); return; }   // page vanished (e.g. last item on it was cancelled)
      setError(e.message || "Could not load target data.");
    } finally { if (mine === seq.current) setBusy(false); }
  }, [filters, level, page]);

  useEffect(() => { load(); }, [load]);

  const loadTypes = useCallback(
    () => targetService.targetTypes().then((d) => setTypes(asList(d))).catch(() => {}), []);
  useEffect(() => { loadTypes(); }, [loadTypes]);

  // The user's role and what it allows (who they may assign to, whether they can distribute).
  useEffect(() => {
    targetService.options().then((o) => setCaps(o?.capabilities || null)).catch(() => {});
  }, []);

  const openForm = async (row, info = null) => {
    setFormErrors({}); setNotice("");
    try { setOptions(await targetService.options(row ? { mode: "edit" } : {})); }
    catch (e) { setError(e.message); return; }
    setForm({ editing: row || null, parent: info });
  };

  const openTypeForm = async () => {
    setFormErrors({}); setNotice("");
    try { setOptions(await targetService.options()); }
    catch (e) { setError(e.message); return; }
    setTypeForm(true);
  };

  const submit = async (payload) => {
    setSaving(true); setFormErrors({});
    try {
      if (form.editing) await targetService.update(form.editing.id, payload);
      else await targetService.create(payload);
      const fromDistribution = !!form.parent;
      setForm(null);
      setAssignedKey((k) => k + 1);
      setNotice(form.editing ? "Target updated." : fromDistribution ? "Allocation created as a draft. Activate it to start tracking." : "Target created as a draft. Activate it to start tracking.");
      if (distRow) setDistKey((k) => k + 1);
      await load();
    } catch (e) {
      setFormErrors(toFormErrors(e));
    } finally { setSaving(false); }
  };

  const submitType = async (payload) => {
    setSaving(true); setFormErrors({});
    try {
      await targetService.createTargetType(payload);
      setTypeForm(false); setNotice("Target type created.");
      await loadTypes();
    } catch (e) {
      setFormErrors(toFormErrors(e));
    } finally { setSaving(false); }
  };

  const act = async (fn, okText) => {
    setError(""); setNotice("");
    try { await fn(); setNotice(okText); if (distRow) setDistKey((k) => k + 1); await load(); }
    catch (e) { setError(e.message); }
  };

  const confirmCancel = async () => {
    const row = cancelRow;
    setCancelRow(null);
    await act(() => targetService.cancel(row.id, cancelReason.trim()), "Target cancelled.");
    setCancelReason("");
  };

  const onDistributed = async (n, activated) => {
    setNotice(`${n} allocation${n === 1 ? "" : "s"} created${activated ? " and activated" : " as drafts. Activate them to start tracking"}.`);
    setDistKey((k) => k + 1);
    await load();
  };

  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const heading = level ? `${pretty(level).replace(/^./, (c) => c.toUpperCase())} targets` : "Target management";
  const canAssignNow = can("create") && caps?.can_assign !== false;   // hidden only once the server says no
  const canDistributeNow = can("create") && !!caps?.can_distribute;

  return (
    <>
      <div className="cd-page-head">
        <div>
          <h1>{heading}</h1>
          <p className="cd-sub">Measurable goals, tracked automatically from real CRM leads, activities and follow-ups.</p>
        </div>
        <div className="tm-row-actions">
          {can("create") && <button type="button" className="cd-btn ghost" onClick={openTypeForm}>New target type</button>}
        </div>
      </div>
      {can("create") && caps && caps.can_assign === false && (
        <p className="tm-hint">Your role ({pretty(caps.role)}) cannot assign targets, so you can view your own targets and progress.</p>
      )}

      {error && <div className="cd-msg bad" role="alert"><span>{error}</span><button type="button" className="cd-btn ghost sm" onClick={load}>Try again</button></div>}
      {notice && <div className="cd-msg ok" role="status"><span>{notice}</span><button type="button" className="cd-btn ghost sm" onClick={() => setNotice("")}>Dismiss</button></div>}
      {summary.uncalculable > 0 && (
        <div className="cd-msg warn" role="status">
          <span>{summary.uncalculable} target(s) cannot be calculated and are not counted below: {summary.errors.map((x) => `${x.name} (${x.error})`).join("; ")}</span>
        </div>
      )}

      <div className="vs-bar">
        <ViewSwitcher value={tab} onChange={setTab} onAdd={() => setNotice("Custom views are not available yet.")} views={[
          { key: "assigned", label: "Main table", icon: "grid" },
          { key: "pipeline", label: "Pipeline", icon: "pipeline" },
          { key: "owners", label: "Owner targets", icon: "list" },
          { key: "planner", label: "Yearly planner", icon: "calendar" },
          { key: "list", label: "Target list", icon: "chart" },
        ]} />
      </div>

      {tab === "planner" && <TargetsProvider><YearlyPlanner inline /></TargetsProvider>}

      {tab === "assigned" && (
        <DealsBoard reloadKey={assignedKey} canEdit={canAssignNow} canEditTargets={can("edit")} canCancel={can("delete")}
          onEditTarget={(row) => openForm(row)} onNew={() => setPlannerOpen({})} />
      )}

      {tab === "pipeline" && <PipelineBoard reloadKey={assignedKey} />}

      {tab === "owners" && (
        <AssignedTargets reloadKey={assignedKey} canEdit={canAssignNow} onNew={() => setPlannerOpen({})} onEdit={(owner) => setPlannerOpen({ owner })} />
      )}

      {tab === "list" && (<>
      <section className="cd-kpis" aria-label="Summary">
        {[["Tracked targets", summary.total_targets], ["Achieved", summary.achieved], ["In progress", summary.in_progress],
          ["Not started", summary.active], ["Partially achieved", summary.partially_achieved], ["Not achieved", summary.not_achieved]]
          .map(([label, v]) => <div className="cd-card cd-kpi" key={label}><span>{label}</span><strong>{v ?? 0}</strong></div>)}
      </section>

      {summary.breakdown?.length > 0 && (
        <section className="cd-card">
          <h2 style={{ marginTop: 0 }}>Target vs achievement</h2>
          <p className="tm-hint">Grouped by type, level and whether the target was assigned or distributed, so the same work is never counted twice (e.g. an admin's target and the user targets split from it).</p>
          <div className="cd-wrap">
            <table className="cd-table">
              <thead><tr><th>Type</th><th>Level</th><th>Targets</th><th>Target</th><th>Amount</th><th>Revenue won</th><th>Pending</th><th>Achieved</th><th>Remaining</th><th>%</th></tr></thead>
              <tbody>
                {summary.breakdown.map((g) => (
                  <tr key={`${g.target_type}|${g.unit}|${g.level}|${g.distributed}`}>
                    <td>{g.target_type}</td>
                    <td style={{ textTransform: "capitalize" }}>{pretty(g.level)}{g.distributed && <span className="tm-cell-sub">distributed</span>}</td>
                    <td>{g.targets}</td>
                    <td>{g.target} <small>{g.unit}</small></td>
                    <td>{num(g.target_amount) > 0 ? g.target_amount : "—"}</td>
                    <td>{num(g.amount_tracked_target) > 0 ? `${g.amount_actual} (${g.amount_attainment_percentage}%)` : "—"}</td>
                    <td>{num(g.amount_tracked_target) > 0 ? g.amount_pending : "—"}</td>
                    <td>{g.actual}</td><td>{g.remaining}</td><td>{g.achievement_percentage}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="cd-card">
        <div className="cd-filters">
          <input className="cd-in" style={{ width: 200 }} type="search" aria-label="Search targets" placeholder="Search by name"
            value={searchText} onChange={(e) => setSearchText(e.target.value)} />
          <select className="cd-sel" aria-label="Status" value={filters.status} onChange={(e) => setFilter("status", e.target.value)}>
            <option value="">All states</option>
            {STORED_STATUS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <select className="cd-sel" aria-label="Period" value={filters.period} onChange={(e) => setFilter("period", e.target.value)}>
            <option value="">All periods</option>
            {PERIODS.map((p) => <option key={p} value={p}>{pretty(p)}</option>)}
          </select>
          <select className="cd-sel" aria-label="Target type" value={filters.target_type} onChange={(e) => setFilter("target_type", e.target.value)}>
            <option value="">All types</option>
            {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <input className="cd-in" style={{ width: 160 }} type="date" aria-label="From date" value={filters.date_from} onChange={(e) => setFilter("date_from", e.target.value)} />
          <input className="cd-in" style={{ width: 160 }} type="date" aria-label="To date" value={filters.date_to} onChange={(e) => setFilter("date_to", e.target.value)} />
          <select className="cd-sel" aria-label="Sort by" value={filters.ordering} onChange={(e) => setFilter("ordering", e.target.value)}>
            {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>

        {busy && !rows.length ? <p className="cd-state" role="status">Loading…</p> : !rows.length ? (
          <div className="cd-empty"><strong>No targets found</strong><p>Create a target or change the filters.</p></div>
        ) : (
          <div className="cd-wrap">
            <table className="cd-table">
              <thead><tr><th>Target</th><th>Assigned to</th><th>Period</th><th>Progress</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {rows.map((r) => {
                  const pct = Math.min(100, Number(r.achievement_percentage || 0));
                  const status = r.calculated_status || r.status;
                  const tracked = r.status !== "DRAFT" && r.status !== "CANCELLED";
                  // Employee-level targets can be split too (an admin's target -> users), but not a user's own slice.
                  const showDistribute = r.status !== "CANCELLED" && (r.level !== "EMPLOYEE" || (canDistributeNow && !r.parent));
                  return (
                    <tr key={r.id}>
                      <td>
                        <strong>{r.name}</strong>
                        <span className="tm-cell-sub">{r.target_type_name} · {pretty(r.level)}</span>
                        {r.parent_name && <span className="tm-cell-sub">Part of: {r.parent_name}</span>}
                      </td>
                      <td>{assigneeLabel(r)}</td>
                      <td>{pretty(r.period)}<span className="tm-cell-sub">{r.start_date} → {r.end_date}</span></td>
                      <td>
                        {r.calculation_error ? <span className="tm-warn">Cannot calculate: {r.calculation_error}</span>
                          : !tracked ? (
                            <span className="tm-cell-sub">
                              {r.target_value} {r.unit}{r.target_amount != null ? ` · amount ${r.target_amount}` : ""} · {r.status === "DRAFT" ? "not tracked until activated" : "no longer tracked"}
                            </span>
                          ) : (
                          <div className="tm-prog">
                            <b>{r.actual ?? "—"} / {r.target_value} <small>{r.unit}</small></b>
                            <div className="tm-track" role="progressbar" aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100">
                              <div className={`tm-fill ${pct >= 100 ? "done" : ""}`} style={{ width: `${pct}%` }} />
                            </div>
                            <small>{r.achievement_percentage ?? "—"}% · remaining {r.remaining ?? "—"}</small>
                            {r.target_amount != null && <AmountProgress r={r} />}
                          </div>
                        )}
                      </td>
                      <td><span className={`tm-pill ${status}`}>{pretty(status)}</span></td>
                      <td>
                        <div className="tm-row-actions">
                          {can("edit") && r.status === "DRAFT" && <button type="button" className="cd-btn sm" onClick={() => act(() => targetService.activate(r.id), "Target activated.")}>Activate</button>}
                          {showDistribute && (
                            <button type="button" className="cd-btn ghost sm" onClick={() => setDistRow(r)}>{canDistributeNow ? "Distribute" : "Distribution"}</button>
                          )}
                          {can("edit") && r.status !== "CANCELLED" && <button type="button" className="cd-btn ghost sm" onClick={() => setPlannerOpen({ owner: r.level === "EMPLOYEE" ? r.employee : "company" })}>Edit</button>}
                          <button type="button" className="cd-btn ghost sm" onClick={() => setHistoryRow(r)}>History</button>
                          {can("delete") && r.status !== "CANCELLED" && <button type="button" className="cd-btn danger sm" onClick={() => { setCancelReason(""); setCancelRow(r); }}>Cancel</button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="cd-pager">
          <button type="button" className="cd-btn ghost sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page} of {pages} · {count} targets</span>
          <button type="button" className="cd-btn ghost sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      </section>

      </>)}

      {distRow && (
        <DistributionModal
          target={distRow} reloadKey={distKey} canCreate={can("create")}
          onAdd={(info) => openForm(null, info)}
          onDistributed={onDistributed}
          onClose={form ? () => {} : () => setDistRow(null)} />
      )}

      {plannerOpen && (
        <TargetsProvider>
          <YearlyPlanner initialOwner={plannerOpen.owner} onClose={() => { setPlannerOpen(null); setAssignedKey((k) => k + 1); load(); }} />
          <Toasts />
        </TargetsProvider>
      )}

      {form && (
        <TargetForm
          initial={form.editing ? fromRow(form.editing) : form.parent ? fromParent(form.parent, options) : blank(level)}
          editing={!!form.editing} fixedLevel={level} parentInfo={form.parent} types={types} options={options}
          busy={saving} errors={formErrors} onSubmit={submit} onClose={() => setForm(null)} />
      )}

      {typeForm && (
        <TargetTypeForm metrics={options.metrics || []} busy={saving} errors={formErrors}
          onSubmit={submitType} onClose={() => setTypeForm(false)} />
      )}

      {cancelRow && (
        <Modal title="Cancel target" onClose={() => setCancelRow(null)}>
          <p className="cd-sub" style={{ margin: 0 }}>Cancel “{cancelRow.name}”? Cancelled targets stop being tracked and cannot be reactivated. Any amount distributed from it to other targets is released.</p>
          <label>Reason (optional)
            <input className="cd-in" maxLength={255} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} />
          </label>
          <div className="cd-actions">
            <button type="button" className="cd-btn danger" onClick={confirmCancel}>Cancel target</button>
            <button type="button" className="cd-btn ghost" onClick={() => setCancelRow(null)}>Keep it</button>
          </div>
        </Modal>
      )}

      {historyRow && <HistoryModal target={historyRow} onClose={() => setHistoryRow(null)} />}
    </>
  );
}