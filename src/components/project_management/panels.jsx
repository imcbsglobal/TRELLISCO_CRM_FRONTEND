// Project Management: feature components (form, filters, table, assignment dialogs, milestones, timeline, detail panels).
import { useState } from "react";
import { Link } from "react-router-dom";
import { Async, Badge, Confirm, Empty, Field, Modal, Pager, ProjectPriorityBadge, ProjectProgressBar, ProjectStatusBadge, useToast } from "./ui";
import { ACTION_LABEL, BASE_PATH, MS_STATUS, errText, fmtDate, fmtDateTime, projectService, useAsync } from "./api";

// ---------------------------------------------------------------- ProjectForm.jsx
const EMPTY = {
  name: "", code: "", description: "", category: "SOFTWARE", project_type: "INTERNAL", client_name: "",
  priority: "MEDIUM", status: "PLANNING", start_date: "", expected_end_date: "", actual_start_date: "",
  project_manager: "", project_coordinator: "", responsible_department: "",
  estimated_budget: "", approved_budget: "", currency: "INR", budget_notes: "", notes: "",
};
const DATES = ["start_date", "expected_end_date", "actual_start_date"];
const IDS = ["project_manager", "project_coordinator", "responsible_department"];
const MONEY = ["estimated_budget", "approved_budget"];

function toBody(v, editing, can) {
  const b = {};
  Object.entries(v).forEach(([k, val]) => {
    if (editing && k === "status") return;                // changed through its own action
    if (!can.budget && (MONEY.includes(k) || k === "currency" || k === "budget_notes")) return;
    if (DATES.includes(k) || IDS.includes(k)) b[k] = val === "" ? null : (IDS.includes(k) ? Number(val) : val);
    else if (MONEY.includes(k)) b[k] = val === "" ? null : val;
    else b[k] = val;
  });
  return b;
}

export function ProjectForm({ initial, options, can, editing, submitting, errors = {}, onSubmit, onCancel }) {
  const [v, setV] = useState(() => ({
    ...EMPTY,
    ...Object.fromEntries(Object.entries(initial || {}).filter(([k]) => k in EMPTY).map(([k, x]) => [k, x ?? ""])),
  }));
  const [localErr, setLocalErr] = useState({});
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const err = (k) => localErr[k] || errors[k];

  const submit = (e) => {
    e.preventDefault();
    const le = {};
    if (!v.name.trim()) le.name = "Project name is required.";
    if (!v.code.trim()) le.code = "Project code is required.";
    if (v.start_date && v.expected_end_date && v.expected_end_date < v.start_date) le.expected_end_date = "Expected end date cannot be earlier than the start date.";
    setLocalErr(le);
    if (Object.keys(le).length) return;
    onSubmit(toBody(v, editing, can));
  };

  const sel = (k, list) => (
    <select value={v[k]} onChange={set(k)}>{list?.map(([val, label]) => <option key={val} value={val}>{label}</option>)}</select>
  );

  return (
    <form onSubmit={submit} noValidate className="grid" style={{ gap: 16 }}>
      <section className="card">
        <h2>Basic information</h2>
        <div className="form-grid">
          <Field label="Project name *" error={err("name")}><input value={v.name} onChange={set("name")} maxLength={150} /></Field>
          <Field label="Project code *" error={err("code")}><input value={v.code} onChange={set("code")} maxLength={30} placeholder="e.g. WEB-2026" /></Field>
          <Field label="Category" error={err("category")}>{sel("category", options.categories)}</Field>
          <Field label="Project type" error={err("project_type")}>{sel("project_type", options.types)}</Field>
          <Field label="Client / customer" error={err("client_name")}><input value={v.client_name} onChange={set("client_name")} /></Field>
          <Field label="Priority" error={err("priority")}>{sel("priority", options.priorities)}</Field>
          {!editing && <Field label="Initial status" error={err("status")}>{sel("status", options.statuses?.filter(([s]) => s !== "COMPLETED"))}</Field>}
          <Field label="Description" className="span2" error={err("description")}><textarea value={v.description} onChange={set("description")} /></Field>
        </div>
      </section>

      <section className="card">
        <h2>Schedule</h2>
        <div className="form-grid">
          <Field label="Start date" error={err("start_date")}><input type="date" value={v.start_date} onChange={set("start_date")} /></Field>
          <Field label="Expected end date" error={err("expected_end_date")}><input type="date" value={v.expected_end_date} onChange={set("expected_end_date")} /></Field>
          {editing && <Field label="Actual start date" error={err("actual_start_date")}><input type="date" value={v.actual_start_date} onChange={set("actual_start_date")} /></Field>}
        </div>
      </section>

      <section className="card">
        <h2>Assignment</h2>
        <div className="form-grid">
          <Field label="Project manager" error={err("project_manager")}>
            <select value={v.project_manager} onChange={set("project_manager")} disabled={!can.assign && editing}>
              <option value="">Not assigned</option>
              {options.managers?.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.employee_id})</option>)}
            </select>
          </Field>
          <Field label="Project coordinator (optional)" error={err("project_coordinator")}>
            <select value={v.project_coordinator} onChange={set("project_coordinator")} disabled={!can.assign && editing}>
              <option value="">None</option>
              {options.managers?.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.employee_id})</option>)}
            </select>
          </Field>
          <Field label="Responsible department" error={err("responsible_department")}>
            <select value={v.responsible_department} onChange={set("responsible_department")}>
              <option value="">None</option>
              {options.departments?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </Field>
        </div>
      </section>

      {can.budget && (
        <section className="card">
          <h2>Budget</h2>
          <div className="form-grid">
            <Field label="Estimated budget" error={err("estimated_budget")}><input type="number" min="0" step="0.01" value={v.estimated_budget} onChange={set("estimated_budget")} /></Field>
            <Field label="Approved budget" error={err("approved_budget")}><input type="number" min="0" step="0.01" value={v.approved_budget} onChange={set("approved_budget")} /></Field>
            <Field label="Currency" error={err("currency")}>{sel("currency", options.currencies)}</Field>
            <Field label="Budget notes" className="span2" error={err("budget_notes")}><textarea value={v.budget_notes} onChange={set("budget_notes")} /></Field>
          </div>
        </section>
      )}

      <section className="card">
        <h2>Notes</h2>
        <Field label="Additional project notes" error={err("notes")}><textarea value={v.notes} onChange={set("notes")} /></Field>
      </section>

      {errors.detail && <div className="err">{[].concat(errors.detail).join(" ")}</div>}
      <div className="row">
        <button className="btn primary" type="submit" disabled={submitting}>{submitting ? "Saving..." : editing ? "Save changes" : "Save project"}</button>
        <button className="btn" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------- ProjectFilters.jsx
export function ProjectFilters({ filters, onChange, options }) {
  const set = (k) => (e) => onChange({ ...filters, [k]: e.target.value, page: 1 });
  return (
    <div className="filters">
      <Field label="Search"><input placeholder="Name or code" value={filters.search || ""} onChange={set("search")} /></Field>
      <Field label="Status">
        <select value={filters.status || ""} onChange={set("status")}>
          <option value="">All</option>{options.statuses?.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </Field>
      <Field label="Priority">
        <select value={filters.priority || ""} onChange={set("priority")}>
          <option value="">All</option>{options.priorities?.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </Field>
      <Field label="Project manager">
        <select value={filters.manager || ""} onChange={set("manager")}>
          <option value="">All</option>{options.managers?.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      </Field>
      <Field label="Assigned team">
        <select value={filters.team || ""} onChange={set("team")}>
          <option value="">All</option>{options.teams?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </Field>
      <Field label="Client"><input placeholder="Client name" value={filters.client || ""} onChange={set("client")} /></Field>
      <Field label="Ends after"><input type="date" value={filters.date_from || ""} onChange={set("date_from")} /></Field>
      <Field label="Starts before"><input type="date" value={filters.date_to || ""} onChange={set("date_to")} /></Field>
      <Field label="Show">
        <select value={filters.archived ? "archived" : filters.overdue ? "overdue" : ""}
          onChange={(e) => onChange({ ...filters, archived: e.target.value === "archived" ? 1 : "", overdue: e.target.value === "overdue" ? 1 : "", page: 1 })}>
          <option value="">Current projects</option><option value="overdue">Overdue only</option><option value="archived">Archived</option>
        </select>
      </Field>
    </div>
  );
}

// ---------------------------------------------------------------- ProjectTable.jsx
const COLS = [
  ["name", "Project", true], ["code", "Code", true], ["client_name", "Client"], ["manager", "Manager"],
  ["teams", "Teams"], ["members", "Members"], ["start_date", "Start", true],
  ["expected_end_date", "Expected end", true], ["priority", "Priority", true], ["status", "Status", true],
  ["progress", "Progress", true],
];

export function ProjectTable({ rows, ordering, onSort, can, onAction }) {
  const arrow = (k) => (ordering === k ? " ↑" : ordering === `-${k}` ? " ↓" : "");
  return (
    <div className="tbl-wrap">
      <table>
        <thead>
          <tr>
            {COLS.map(([k, label, sortable]) => (
              <th key={k} className={sortable ? "sort" : ""} aria-sort={ordering === k ? "ascending" : ordering === `-${k}` ? "descending" : "none"}
                onClick={sortable ? () => onSort(ordering === k ? `-${k}` : k) : undefined}>{label}{sortable && arrow(k)}</th>
            ))}
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id}>
              <td><Link className="link" to={`${BASE_PATH}/projects/${p.id}`}>{p.name}</Link>{p.is_overdue && <span className="tag red" style={{ marginLeft: 8 }}>Overdue</span>}</td>
              <td className="muted">{p.code}</td>
              <td>{p.client_name || <span className="muted">-</span>}</td>
              <td>{p.project_manager_name || <span className="muted">Unassigned</span>}</td>
              <td title={p.team_names?.join(", ")}>{p.team_count}</td>
              <td>{p.member_count}</td>
              <td>{fmtDate(p.start_date)}</td>
              <td>{fmtDate(p.expected_end_date)}</td>
              <td><ProjectPriorityBadge priority={p.priority} /></td>
              <td><ProjectStatusBadge status={p.status} /></td>
              <td style={{ minWidth: 130 }}><ProjectProgressBar value={p.progress} /></td>
              <td>
                <div className="row" style={{ gap: 4, flexWrap: "nowrap" }}>
                  <Link className="btn sm" to={`${BASE_PATH}/projects/${p.id}`}>View</Link>
                  {!p.is_archived && can.edit && <Link className="btn sm" to={`${BASE_PATH}/projects/${p.id}/edit`}>Edit</Link>}
                  {!p.is_archived && can.assign && <Link className="btn sm" to={`${BASE_PATH}/team-assignment?project=${p.id}`}>Teams</Link>}
                  {!p.is_archived && can.assign && <Link className="btn sm" to={`${BASE_PATH}/member-assignment?project=${p.id}`}>Members</Link>}
                  {!p.is_archived && can.edit && <button className="btn sm" onClick={() => onAction("status", p)}>Status</button>}
                  <Link className="btn sm" to={`${BASE_PATH}/activity?project=${p.id}`}>Activity</Link>
                  {can.archive && (p.is_archived
                    ? <button className="btn sm" onClick={() => onAction("restore", p)}>Restore</button>
                    : <button className="btn sm danger" onClick={() => onAction("archive", p)}>Archive</button>)}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------- ProjectTeamSelector.jsx
/** Modal: pick one or many available (active, same-organization) teams and assign them. */
export function ProjectTeamSelector({ projectId, onClose, onDone }) {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState([]);
  const [dates, setDates] = useState({ start_date: "", end_date: "" });
  const [busy, setBusy] = useState(false);
  const state = useAsync(() => projectService.availableTeams(projectId, search), [projectId, search]);
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const save = async () => {
    setBusy(true);
    try {
      await projectService.assignTeams(projectId, picked, dates.start_date || null, dates.end_date || null);
      toast(`${picked.length} team(s) assigned.`);
      onDone();
    } catch (e) { toast(errText(e), true); } finally { setBusy(false); }
  };

  return (
    <Modal title="Assign teams" onClose={onClose} wide footer={<>
      <button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn primary" disabled={!picked.length || busy} onClick={save}>Assign {picked.length || ""} team{picked.length === 1 ? "" : "s"}</button>
    </>}>
      <input placeholder="Search teams" value={search} onChange={(e) => setSearch(e.target.value)} style={{ marginBottom: 10 }} />
      <div className="pick">
        <Async state={state} empty="No available teams. Teams already on this project are not listed.">
          {(rows) => rows.map((t) => (
            <label key={t.id}>
              <input type="checkbox" checked={picked.includes(t.id)} onChange={() => toggle(t.id)} />
              <span className="grow"><b>{t.name}</b><div className="muted small">Lead: {t.lead_name || "none"}{t.department ? ` · ${t.department}` : ""}</div></span>
              <span className="tag gray">{t.member_count} members</span>
            </label>
          ))}
        </Async>
      </div>
      <div className="form-grid" style={{ marginTop: 12 }}>
        <label className="f"><span>Assignment start (optional)</span><input type="date" value={dates.start_date} onChange={(e) => setDates({ ...dates, start_date: e.target.value })} /></label>
        <label className="f"><span>Assignment end (optional)</span><input type="date" value={dates.end_date} onChange={(e) => setDates({ ...dates, end_date: e.target.value })} /></label>
      </div>
      <p className="muted small" style={{ marginBottom: 0 }}>Assigning a team does not add its people as individual project members.</p>
    </Modal>
  );
}

// ---------------------------------------------------------------- ProjectMemberSelector.jsx
/** Modal: search eligible active employees, tick several, give each a project responsibility. */
export function ProjectMemberSelector({ projectId, onClose, onDone }) {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState({}); // employeeId -> responsibility
  const [dates, setDates] = useState({ start_date: "", end_date: "" });
  const [busy, setBusy] = useState(false);
  const state = useAsync(() => projectService.availableMembers(projectId, search), [projectId, search]);
  const ids = Object.keys(picked);
  const toggle = (id) => setPicked((p) => { const n = { ...p }; if (id in n) delete n[id]; else n[id] = ""; return n; });

  const save = async () => {
    setBusy(true);
    try {
      const members = ids.map((id) => ({ employee: Number(id), responsibility: picked[id] }));
      await projectService.assignMembers(projectId, members, dates.start_date || null, dates.end_date || null);
      toast(`${members.length} member(s) assigned.`);
      onDone();
    } catch (e) { toast(errText(e), true); } finally { setBusy(false); }
  };

  return (
    <Modal title="Assign members" onClose={onClose} wide footer={<>
      <button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn primary" disabled={!ids.length || busy} onClick={save}>Assign {ids.length || ""}</button>
    </>}>
      <input placeholder="Search by name, username or employee ID" value={search} onChange={(e) => setSearch(e.target.value)} style={{ marginBottom: 10 }} />
      <div className="pick">
        <Async state={state} empty="No eligible employees found.">
          {(rows) => rows.map((e) => (
            <label key={e.id}>
              <input type="checkbox" checked={e.id in picked} onChange={() => toggle(e.id)} />
              <span className="grow"><b>{e.name}</b> <span className="muted small">{e.employee_id}</span>
                <div className="muted small">{[e.role, e.department].filter(Boolean).join(" · ")}</div></span>
              {e.id in picked && (
                <input style={{ width: 190 }} placeholder="Responsibility" value={picked[e.id]} maxLength={150}
                  onClick={(ev) => ev.preventDefault()} onChange={(ev) => setPicked({ ...picked, [e.id]: ev.target.value })} />
              )}
            </label>
          ))}
        </Async>
      </div>
      <div className="form-grid" style={{ marginTop: 12 }}>
        <label className="f"><span>Assignment start</span><input type="date" value={dates.start_date} onChange={(e) => setDates({ ...dates, start_date: e.target.value })} /></label>
        <label className="f"><span>Assignment end (optional)</span><input type="date" value={dates.end_date} onChange={(e) => setDates({ ...dates, end_date: e.target.value })} /></label>
      </div>
      <p className="muted small" style={{ marginBottom: 0 }}>A project responsibility is separate from the person's organization role and never changes it.</p>
    </Modal>
  );
}

// ---------------------------------------------------------------- ProjectMilestoneList.jsx
const BLANK = { name: "", description: "", start_date: "", due_date: "", priority: "MEDIUM", status: "NOT_STARTED", progress_percentage: 0, weight: 1, assigned_team: "", responsible_user: "" };

function MilestoneForm({ projectId, milestone, teams, people, onClose, onDone }) {
  const toast = useToast();
  const [v, setV] = useState(milestone ? Object.fromEntries(Object.keys(BLANK).map((k) => [k, milestone[k] ?? ""])) : BLANK);
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });

  const save = async () => {
    if (!v.name.trim()) return setErrs({ name: "Milestone name is required." });
    const body = { ...v, progress_percentage: Number(v.progress_percentage), weight: Number(v.weight),
      start_date: v.start_date || null, due_date: v.due_date || null,
      assigned_team: v.assigned_team ? Number(v.assigned_team) : null, responsible_user: v.responsible_user ? Number(v.responsible_user) : null };
    setBusy(true);
    try {
      milestone ? await projectService.updateMilestone(projectId, milestone.id, body) : await projectService.createMilestone(projectId, body);
      toast(milestone ? "Milestone updated." : "Milestone created.");
      onDone();
    } catch (e) {
      setErrs(e?.response?.data && typeof e.response.data === "object" ? e.response.data : {});
      toast(errText(e), true);
    } finally { setBusy(false); }
  };

  return (
    <Modal title={milestone ? "Edit milestone" : "New milestone"} onClose={onClose} wide footer={<>
      <button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn primary" disabled={busy} onClick={save}>Save milestone</button>
    </>}>
      <div className="form-grid">
        <Field label="Name *" error={errs.name} className="span2"><input value={v.name} onChange={set("name")} /></Field>
        <Field label="Description" className="span2"><textarea value={v.description} onChange={set("description")} /></Field>
        <Field label="Start date" error={errs.start_date}><input type="date" value={v.start_date} onChange={set("start_date")} /></Field>
        <Field label="Due date" error={errs.due_date}><input type="date" value={v.due_date} onChange={set("due_date")} /></Field>
        <Field label="Status"><select value={v.status} onChange={set("status")}>{Object.entries(MS_STATUS).map(([k, m]) => <option key={k} value={k}>{m.label}</option>)}</select></Field>
        <Field label="Priority"><select value={v.priority} onChange={set("priority")}>{["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((p) => <option key={p}>{p}</option>)}</select></Field>
        <Field label="Completion %" error={errs.progress_percentage}><input type="number" min="0" max="100" value={v.progress_percentage} onChange={set("progress_percentage")} /></Field>
        <Field label="Weight (relative)" error={errs.weight}><input type="number" min="1" max="100" value={v.weight} onChange={set("weight")} /></Field>
        <Field label="Assigned team"><select value={v.assigned_team} onChange={set("assigned_team")}><option value="">None</option>{teams.map((t) => <option key={t.team_id} value={t.team_id}>{t.team_name}</option>)}</select></Field>
        <Field label="Responsible user"><select value={v.responsible_user} onChange={set("responsible_user")}><option value="">None</option>{people.map((m) => <option key={m.employee_id} value={m.employee_id}>{m.name}</option>)}</select></Field>
      </div>
    </Modal>
  );
}

export function ProjectMilestoneList({ projectId, canEdit, archived, onChanged }) {
  const toast = useToast();
  const state = useAsync(() => projectService.milestones(projectId), [projectId]);
  const teams = useAsync(() => projectService.teams(projectId), [projectId]);
  const members = useAsync(() => projectService.members(projectId), [projectId]);
  const [editing, setEditing] = useState(null); // null | {} (new) | milestone
  const refresh = () => { state.reload(); onChanged?.(); };

  const quick = async (m, status) => {
    try { await projectService.milestoneStatus(projectId, m.id, status); toast("Milestone updated."); refresh(); }
    catch (e) { toast(errText(e), true); }
  };

  return (
    <div>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>Milestones</h2>
        {canEdit && !archived && <button className="btn primary" onClick={() => setEditing({})}>Add milestone</button>}
      </div>
      <Async state={state} empty="No milestones yet. Milestones drive the project's progress.">
        {(rows) => (
          <div className="tbl-wrap"><table style={{ minWidth: 760 }}>
            <thead><tr><th>Milestone</th><th>Due</th><th>Responsible</th><th>Priority</th><th>Status</th><th>Progress</th><th>Weight</th>{canEdit && !archived && <th />}</tr></thead>
            <tbody>{rows.map((m) => (
              <tr key={m.id}>
                <td><b>{m.name}</b>{m.is_delayed && <span className="tag red" style={{ marginLeft: 8 }}>Delayed</span>}
                  {m.assigned_team_name && <div className="muted small">{m.assigned_team_name}</div>}</td>
                <td>{fmtDate(m.due_date)}</td><td>{m.responsible_user_name || "-"}</td>
                <td><ProjectPriorityBadge priority={m.priority} /></td>
                <td><Badge map={MS_STATUS} value={m.status} /></td>
                <td style={{ minWidth: 120 }}><ProjectProgressBar value={m.progress_percentage} /></td>
                <td>{m.weight}</td>
                {canEdit && !archived && <td><div className="row" style={{ gap: 4, flexWrap: "nowrap" }}>
                  {m.status !== "COMPLETED" && <button className="btn sm" onClick={() => quick(m, "COMPLETED")}>Complete</button>}
                  <button className="btn sm" onClick={() => setEditing(m)}>Edit</button></div></td>}
              </tr>))}</tbody>
          </table></div>
        )}
      </Async>
      {editing && (
        <MilestoneForm projectId={projectId} milestone={editing.id ? editing : null}
          teams={teams.data || []} people={members.data || []}
          onClose={() => setEditing(null)} onDone={() => { setEditing(null); refresh(); }} />
      )}
    </div>
  );
}

// ---------------------------------------------------------------- ProjectTimelineView.jsx
const day = (d) => new Date(d).getTime();

/** Chronological event list + simple bars. Data shape (start/end per milestone) is Gantt-ready. */
export function ProjectTimelineView({ data }) {
  const today = Date.now();
  const bars = data.milestones.filter((m) => m.start && m.end);
  const all = [...bars.flatMap((m) => [day(m.start), day(m.end)]), data.project.start && day(data.project.start), data.project.end && day(data.project.end)].filter(Boolean);
  const lo = Math.min(...all), hi = Math.max(...all), span = Math.max(1, hi - lo);

  return (
    <div className="grid" style={{ gap: 20 }}>
      {bars.length > 0 && (
        <section className="card">
          <h2>Schedule</h2>
          <div className="gantt">
            {bars.map((m) => {
              const late = m.status !== "COMPLETED" && day(m.end) < today;
              return (
                <div className="g" key={m.id}>
                  <span title={m.name} style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.name}</span>
                  <div className="track"><div className={`seg ${m.status === "COMPLETED" ? "done" : late ? "late" : ""}`}
                    style={{ left: `${((day(m.start) - lo) / span) * 100}%`, width: `${Math.max(1.5, ((day(m.end) - day(m.start)) / span) * 100)}%` }} /></div>
                </div>
              );
            })}
          </div>
          <div className="row muted small" style={{ justifyContent: "space-between", marginTop: 8 }}><span>{fmtDate(new Date(lo))}</span><span>{fmtDate(new Date(hi))}</span></div>
        </section>
      )}
      <section className="card">
        <h2>Chronology</h2>
        {data.events.length === 0 ? <Empty>Add start/end dates or milestones to build the timeline.</Empty> : (
          <div className="tl">
            {data.events.map((e, i) => {
              const done = e.type.endsWith("completed");
              const late = !done && e.type === "milestone_due" && e.status !== "COMPLETED" && day(e.date) < today;
              return (
                <div key={i} className={`tl-item ${e.type.startsWith("project") ? "proj" : ""} ${done ? "done" : ""} ${late ? "late" : ""}`}>
                  <div className="small muted">{fmtDate(e.date)}</div>
                  <div><b>{e.title}</b> {late && <span className="tag red">Overdue</span>}</div>
                </div>
              );
            })}
          </div>
        )}
        <div className="muted small">Project status: <ProjectStatusBadge status={data.project.status} /></div>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------- ProjectPanels.jsx
const Item = ({ k, children }) => <div><div className="muted small">{k}</div><div>{children || <span className="muted">-</span>}</div></div>;

export function OverviewPanel({ project: p, can }) {
  return (
    <div className="grid" style={{ gap: 16 }}>
      <section className="card">
        <div className="form-grid">
          <Item k="Project name">{p.name}</Item><Item k="Code">{p.code}</Item>
          <Item k="Client">{p.client_name}</Item><Item k="Project manager">{p.project_manager_name}</Item>
          <Item k="Coordinator">{p.project_coordinator_name}</Item><Item k="Department">{p.responsible_department_name}</Item>
          <Item k="Priority"><ProjectPriorityBadge priority={p.priority} /></Item>
          <Item k="Status"><ProjectStatusBadge status={p.status} />{p.is_overdue && <span className="tag red" style={{ marginLeft: 8 }}>Overdue</span>}</Item>
          <Item k="Start date">{fmtDate(p.start_date)}</Item><Item k="Expected end">{fmtDate(p.expected_end_date)}</Item>
          <Item k="Actual start">{p.actual_start_date && fmtDate(p.actual_start_date)}</Item>
          <Item k="Completed on">{p.actual_completion_date && fmtDate(p.actual_completion_date)}</Item>
          <Item k="Teams assigned">{p.team_count}</Item><Item k="Members assigned">{p.member_count}</Item>
          <div className="span2"><div className="muted small">Progress</div><ProjectProgressBar value={p.progress} /></div>
          {p.description && <div className="span2"><div className="muted small">Description</div><div style={{ whiteSpace: "pre-wrap" }}>{p.description}</div></div>}
          {p.notes && <div className="span2"><div className="muted small">Notes</div><div style={{ whiteSpace: "pre-wrap" }}>{p.notes}</div></div>}
        </div>
      </section>
      {can.budget && "estimated_budget" in p && (
        <section className="card">
          <h2>Budget</h2>
          <div className="form-grid">
            <Item k="Estimated">{p.estimated_budget != null && `${p.currency} ${Number(p.estimated_budget).toLocaleString()}`}</Item>
            <Item k="Approved">{p.approved_budget != null && `${p.currency} ${Number(p.approved_budget).toLocaleString()}`}</Item>
            {p.budget_notes && <div className="span2"><div className="muted small">Budget notes</div>{p.budget_notes}</div>}
          </div>
        </section>
      )}
    </div>
  );
}

export function TeamsPanel({ projectId, can, archived, onChanged }) {
  const toast = useToast();
  const [history, setHistory] = useState(false);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(null);
  const state = useAsync(() => projectService.teams(projectId, history), [projectId, history]);
  const done = () => { setAdding(false); state.reload(); onChanged?.(); };
  const remove = async () => {
    try { await projectService.removeTeam(projectId, removing.id); toast("Team removed."); setRemoving(null); done(); }
    catch (e) { toast(errText(e), true); setRemoving(null); }
  };
  return (
    <div>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>Assigned teams</h2>
        <div className="row">
          <label className="row small"><input type="checkbox" style={{ width: "auto" }} checked={history} onChange={(e) => setHistory(e.target.checked)} /> Show history</label>
          {can.assign && !archived && <button className="btn primary" onClick={() => setAdding(true)}>Assign teams</button>}
        </div>
      </div>
      <Async state={state} empty="No teams assigned to this project.">
        {(rows) => (
          <div className="tbl-wrap"><table style={{ minWidth: 640 }}>
            <thead><tr><th>Team</th><th>Leader</th><th>Members</th><th>Assigned</th><th>Status</th>{can.assign && !archived && <th />}</tr></thead>
            <tbody>{rows.map((t) => (
              <tr key={t.id}>
                <td><b>{t.team_name}</b></td><td>{t.team_lead || "-"}</td><td>{t.member_count}</td>
                <td>{fmtDate(t.assigned_at)}{t.assigned_by_name && <div className="muted small">by {t.assigned_by_name}</div>}</td>
                <td><span className={`tag ${t.status === "ACTIVE" ? "green" : "gray"}`}>{t.status === "ACTIVE" ? "Active" : `Ended ${fmtDate(t.end_date)}`}</span></td>
                {can.assign && !archived && <td>{t.status === "ACTIVE" && <button className="btn sm danger" onClick={() => setRemoving(t)}>Remove</button>}</td>}
              </tr>))}</tbody>
          </table></div>
        )}
      </Async>
      {adding && <ProjectTeamSelector projectId={projectId} onClose={() => setAdding(false)} onDone={done} />}
      {removing && <Confirm danger title="Remove team" confirmLabel="Remove" onClose={() => setRemoving(null)} onConfirm={remove}
        message={`Remove ${removing.team_name} from this project? The assignment is kept in the history.`} />}
    </div>
  );
}

function EditMember({ member, projectId, onClose, onDone }) {
  const toast = useToast();
  const [v, setV] = useState({ responsibility: member.responsibility || "", start_date: member.start_date || "", end_date: member.end_date || "" });
  const save = async () => {
    try {
      await projectService.updateMember(projectId, member.id, { responsibility: v.responsibility, start_date: v.start_date || null, end_date: v.end_date || null });
      toast("Member updated."); onDone();
    } catch (e) { toast(errText(e), true); }
  };
  return (
    <Modal title={`Edit ${member.name}`} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" onClick={save}>Save</button></>}>
      <div className="form-grid">
        <Field label="Project responsibility" className="span2"><input value={v.responsibility} maxLength={150} onChange={(e) => setV({ ...v, responsibility: e.target.value })} /></Field>
        <Field label="Start date"><input type="date" value={v.start_date} onChange={(e) => setV({ ...v, start_date: e.target.value })} /></Field>
        <Field label="End date"><input type="date" value={v.end_date} onChange={(e) => setV({ ...v, end_date: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

export function MembersPanel({ projectId, can, archived, onChanged }) {
  const toast = useToast();
  const [history, setHistory] = useState(false);
  const [adding, setAdding] = useState(false);
  const [edit, setEdit] = useState(null);
  const [removing, setRemoving] = useState(null);
  const state = useAsync(() => projectService.members(projectId, history), [projectId, history]);
  const done = () => { setAdding(false); setEdit(null); state.reload(); onChanged?.(); };
  const remove = async () => {
    try { await projectService.removeMember(projectId, removing.id); toast("Member removed."); setRemoving(null); done(); }
    catch (e) { toast(errText(e), true); setRemoving(null); }
  };
  return (
    <div>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>Project members</h2>
        <div className="row">
          <label className="row small"><input type="checkbox" style={{ width: "auto" }} checked={history} onChange={(e) => setHistory(e.target.checked)} /> Show history</label>
          {can.assign && !archived && <button className="btn primary" onClick={() => setAdding(true)}>Assign members</button>}
        </div>
      </div>
      <Async state={state} empty="No members on this project yet.">
        {(rows) => (
          <div className="tbl-wrap"><table style={{ minWidth: 900 }}>
            <thead><tr><th>Employee</th><th>ID</th><th>Organization role</th><th>Department</th><th>Teams</th><th>Responsibility</th><th>Start</th><th>End</th><th>Status</th>{can.assign && !archived && <th />}</tr></thead>
            <tbody>{rows.map((m) => (
              <tr key={m.id}>
                <td><b>{m.name}</b></td><td className="muted">{m.employee_code}</td><td>{m.role || "-"}</td><td>{m.department || "-"}</td>
                <td>{m.teams.join(", ") || "-"}</td><td>{m.responsibility || "-"}</td><td>{fmtDate(m.start_date)}</td><td>{fmtDate(m.end_date)}</td>
                <td><span className={`tag ${m.status === "ACTIVE" ? "green" : "gray"}`}>{m.status === "ACTIVE" ? "Active" : "Ended"}</span></td>
                {can.assign && !archived && <td>{m.status === "ACTIVE" && <div className="row" style={{ gap: 4, flexWrap: "nowrap" }}>
                  <button className="btn sm" onClick={() => setEdit(m)}>Edit</button>
                  <button className="btn sm danger" onClick={() => setRemoving(m)}>Remove</button></div>}</td>}
              </tr>))}</tbody>
          </table></div>
        )}
      </Async>
      {adding && <ProjectMemberSelector projectId={projectId} onClose={() => setAdding(false)} onDone={done} />}
      {edit && <EditMember member={edit} projectId={projectId} onClose={() => setEdit(null)} onDone={done} />}
      {removing && <Confirm danger title="Remove member" confirmLabel="Remove" onClose={() => setRemoving(null)} onConfirm={remove}
        message={`Remove ${removing.name} from this project? Their membership stays in the history.`} />}
    </div>
  );
}

export function ProgressPanel({ projectId, can, archived, onChanged }) {
  const toast = useToast();
  const state = useAsync(() => projectService.progress(projectId), [projectId]);
  const hist = useAsync(() => projectService.progressHistory(projectId), [projectId]);
  const [value, setValue] = useState("");
  const [note, setNote] = useState("");
  const save = async () => {
    try { await projectService.updateProgress(projectId, Number(value), note); toast("Progress updated."); setValue(""); setNote(""); state.reload(); hist.reload(); onChanged?.(); }
    catch (e) { toast(errText(e), true); }
  };
  return (
    <div className="grid" style={{ gap: 16 }}>
      <Async state={state}>
        {(d) => (
          <>
            <section className="card">
              <div className="row" style={{ justifyContent: "space-between" }}>
                <h2 style={{ margin: 0 }}>Overall completion</h2>
                <span className="muted small">{d.mode === "MILESTONES" ? "Weighted average of milestone completion" : "Updated manually (no milestones yet)"}</span>
              </div>
              <div style={{ margin: "12px 0" }}><ProjectProgressBar value={d.progress} /></div>
              <div className="grid g-cards">
                {[["Milestones", d.counts.total], ["Completed", d.counts.completed], ["Upcoming", d.counts.upcoming], ["Delayed", d.counts.delayed]].map(([l, n]) =>
                  <div className="stat" key={l}><b>{n}</b><span>{l}</span></div>)}
              </div>
              <div className="muted small" style={{ marginTop: 10 }}>
                Expected completion: {fmtDate(d.expected_end_date)}{d.projected_end_date && d.projected_end_date !== d.expected_end_date && <> · projected {fmtDate(d.projected_end_date)} (delayed milestones)</>}
              </div>
              {d.mode === "MANUAL" && can.edit && !archived && (
                <div className="row" style={{ marginTop: 14, alignItems: "flex-end" }}>
                  <Field label="New progress (0-100)"><input type="number" min="0" max="100" style={{ width: 120 }} value={value} onChange={(e) => setValue(e.target.value)} /></Field>
                  <Field label="Note" className="grow"><input value={note} onChange={(e) => setNote(e.target.value)} maxLength={255} /></Field>
                  <button className="btn primary" disabled={value === ""} onClick={save}>Update</button>
                </div>
              )}
            </section>
            <section className="card">
              <h2>Milestones</h2>
              {d.milestones.length === 0 ? <Empty>No milestones yet.</Empty> : d.milestones.map((m) => (
                <div className="list-item" key={m.id}>
                  <div><b>{m.name}</b> <Badge map={MS_STATUS} value={m.status} /><div className="muted small">Due {fmtDate(m.due_date)}</div></div>
                  <div style={{ width: 160 }}><ProjectProgressBar value={m.progress_percentage} /></div>
                </div>))}
            </section>
          </>
        )}
      </Async>
      <section className="card">
        <h2>Progress history</h2>
        <Async state={hist} empty={(d) => !d.results.length}>
          {(d) => d.results.map((h) => (
            <div className="list-item" key={h.id}>
              <div>{h.previous_progress}% → <b>{h.new_progress}%</b> <span className="tag gray">{h.source === "MANUAL" ? "Manual" : "Milestones"}</span>
                {h.update_note && <div className="muted small">{h.update_note}</div>}</div>
              <div className="muted small" style={{ textAlign: "right" }}>{h.updated_by_name}<br />{fmtDateTime(h.created_at)}</div>
            </div>))}
        </Async>
      </section>
    </div>
  );
}

export function TimelinePanel({ projectId }) {
  const state = useAsync(() => projectService.timeline(projectId), [projectId]);
  return <Async state={state}>{(d) => <ProjectTimelineView data={d} />}</Async>;
}

export function ActivityList({ fetcher, deps, showProject }) {
  const [page, setPage] = useState(1);
  const state = useAsync(() => fetcher({ page }), [...deps, page]);
  return (
    <Async state={state} empty={(d) => !d.results.length}>
      {(d) => (
        <>
          <div className="tbl-wrap"><table style={{ minWidth: 820 }}>
            <thead><tr><th>When</th><th>Activity</th>{showProject && <th>Project</th>}<th>Performed by</th><th>Affected</th><th>Previous</th><th>New</th></tr></thead>
            <tbody>{d.results.map((a) => (
              <tr key={a.id}>
                <td className="small">{fmtDateTime(a.created_at)}</td>
                <td><b>{ACTION_LABEL[a.action] || a.action}</b>{a.field && <div className="muted small">{a.field.replace(/_/g, " ")}</div>}</td>
                {showProject && <td><Link className="link" to={`${BASE_PATH}/projects/${a.project}`}>{a.project_name}</Link></td>}
                <td>{a.actor_label || "System"}</td><td>{a.target_label || "-"}</td>
                <td className="muted">{a.old_value || "-"}</td><td>{a.new_value || "-"}</td>
              </tr>))}</tbody>
          </table></div>
          <Pager page={page} count={d.count} onPage={setPage} />
        </>
      )}
    </Async>
  );
}

export function ActivityPanel({ projectId }) {
  return <ActivityList fetcher={(p) => projectService.activity(projectId, p)} deps={[projectId]} />;
}