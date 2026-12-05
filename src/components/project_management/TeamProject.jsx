// Team & Project Management: ONE sidebar entry, ONE setup wizard, ONE combined workspace.
// Frontend-only integration. It calls the existing project_management and team_management APIs
// (projectService / teamService) in order; no backend models or endpoints are added or merged.
//
// Routes (mounted in CeoDashboard at /dashboard/team-project/*):
//   /dashboard/team-project                 the setup wizard
//   /dashboard/team-project/assign          assign an existing project to teams and people
//   /dashboard/team-project/workspace       combined list of projects and their teams
//   /dashboard/team-project/workspace/:id  combined workspace for one project
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, Route, Routes, useNavigate, useOutletContext, useParams } from "react-router-dom";
import "./project-management.css";
import { fmtDate, projectService, useAsync } from "./api";
import { Async, Confirm, Empty, Field, PageHeader, Pager, ProjectPicker, ProjectStatusBadge, ToastProvider, useSelectedProject, useToast } from "./ui";
import { MembersPanel, OverviewPanel, TeamsPanel } from "./panels";
import { teamService } from "../../teams/teamApi";
import { QuickSetup } from "./QuickSetup";

const TP = "/dashboard/team-project";
const WORKSPACE = `${TP}/workspace`;

const STEPS = [
  { id: "project", title: "Project Info", hint: "Optional, can be skipped" },
  { id: "team", title: "Team Members", hint: "Team, lead and people" },
  { id: "tasks", title: "Task Structure", hint: "Not available yet" },
  { id: "milestones", title: "Milestones & Deadlines", hint: "Needs project info" },
  { id: "review", title: "Review & Launch", hint: "Check, then create" },
];

const slug = (s) => s.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30);
const newKey = () => `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const blankMilestone = () => ({ key: newKey(), name: "", description: "", start_date: "", due_date: "", priority: "MEDIUM", responsible: "" });
const initial = (canNewTeam) => ({
  project: { name: "", code: "", description: "", priority: "MEDIUM", status: "PLANNING", start_date: "", expected_end_date: "", project_manager: "" },
  teamMode: canNewTeam ? "new" : "existing",
  team: { name: "", code: "", codeEdited: false, description: "", department: "" },
  existing: null,
  leader: [], members: [], resp: {}, milestones: [],
});

// ------------------------------------------------------------------ people picker
// Searchable list of eligible employees (same endpoint the Team module uses). value = array of employee objects.
function EmployeePick({ purpose, team, multi = true, value, exclude = [], onChange }) {
  const [search, setSearch] = useState("");
  const [st, setSt] = useState({ loading: true, rows: [], error: "" });
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      setSt((x) => ({ ...x, loading: true, error: "" }));
      teamService.eligible({ purpose, team, search: search.trim() })
        .then((d) => live && setSt({ loading: false, rows: d.results || [], error: "" }))
        .catch((e) => live && setSt({ loading: false, rows: [], error: e.message }));
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [purpose, team, search]);
  const ids = value.map((v) => v.id);
  const toggle = (emp) => onChange(ids.includes(emp.id) ? value.filter((v) => v.id !== emp.id) : multi ? [...value, emp] : [emp]);
  const rows = st.rows.filter((r) => !exclude.includes(r.id));
  return (
    <div>
      <input placeholder="Search name, email or employee ID" value={search} onChange={(e) => setSearch(e.target.value)} style={{ marginBottom: 8 }} />
      {st.error ? <div className="note bad">{st.error}</div> : (
        <div className="pick">
          {st.loading && !rows.length ? <div className="empty">Loading…</div> : !rows.length ? <div className="empty">No eligible people found.</div> : rows.map((e) => (
            <label key={e.id}>
              <input type={multi ? "checkbox" : "radio"} name={`pick-${purpose}`} checked={ids.includes(e.id)} onChange={() => toggle(e)} />
              <span className="grow"><b>{e.name}</b> <span className="muted small">{e.employee_id}</span>
                <div className="muted small">{[e.role?.name, e.designation, e.department].filter(Boolean).join(" · ") || "-"}</div></span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ the wizard
export function Wizard({ perms }) {
  const state = useAsync(() => projectService.options());
  return <Async state={state}>{(options) => <WizardBody options={options} perms={perms} />}</Async>;
}

function WizardBody({ options, perms }) {
  const nav = useNavigate();
  const toast = useToast();
  const can = options.can || {};
  const canProject = !!can.create;
  const canProjAssign = !!can.assign;
  const canNewTeam = !!perms["team_management.create"];
  const canTeamAssign = !!perms["team_management.assign"];

  const [s, setS] = useState(() => initial(canNewTeam));
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState(false);
  const [leave, setLeave] = useState(false);
  const [busy, setBusy] = useState(false);
  const [launchErr, setLaunchErr] = useState("");
  const [result, setResult] = useState(null);
  const led = useRef({ ms: {} });            // ids created so far, so a retry never creates duplicates
  const [, setTick] = useState(0);
  const bump = () => setTick((t) => t + 1);
  const L = led.current;
  const teams = useAsync(() => teamService.list({ page_size: 100, ordering: "name", status: "ACTIVE" }), []);

  const set = (k, v) => { setTouched(true); setS((x) => ({ ...x, [k]: typeof v === "function" ? v(x[k]) : v })); };
  const setIn = (k, f, v) => set(k, (o) => ({ ...o, [f]: v }));
  const p = s.project;

  // Warn before the tab is closed or reloaded with unsaved setup data.
  const dirty = touched && !result;
  useEffect(() => {
    if (!dirty) return undefined;
    const h = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  // ---- derived
  const projectFilled = !!(p.name.trim() || p.code.trim() || p.description.trim() || p.start_date || p.expected_end_date || p.project_manager);
  const hasProject = canProject && !!(p.name.trim() && p.code.trim());
  const hasNewTeam = s.teamMode === "new" && canNewTeam && !!(s.team.name.trim() && s.team.code.trim());
  const hasTeam = hasNewTeam || (s.teamMode === "existing" && !!s.existing);
  const people = [...s.leader.map((x) => ({ ...x, lead: true })), ...s.members];
  const respList = people.filter((x) => (s.resp[x.id] || "").trim());
  const existingChanges = s.teamMode === "existing" && s.existing && canTeamAssign
    && (s.members.length > 0 || (s.leader[0] && !s.existing.leader));
  const lockedProject = !!L.projectId;
  const lockedTeam = !!L.teamId;

  const plan = [];
  if (hasProject) plan.push({ label: `Create project: ${p.name.trim()}`, done: !!L.projectId });
  if (hasNewTeam) plan.push({ label: `Create team: ${s.team.name.trim()}${s.leader[0] || s.members.length ? " (with lead and members)" : ""}`, done: !!L.teamId });
  if (existingChanges) plan.push({ label: `Update team: ${s.existing.name}`, done: !!L.teamUpdated });
  if (hasProject && hasTeam && canProjAssign) plan.push({ label: "Assign the team to the project", done: !!L.linked });
  if (hasProject && respList.length && canProjAssign) plan.push({ label: `Register ${respList.length} project responsibilit${respList.length === 1 ? "y" : "ies"}`, done: !!L.resp });
  if (hasProject && s.milestones.length) plan.push({ label: `Create ${s.milestones.length} milestone${s.milestones.length === 1 ? "" : "s"}`, done: s.milestones.every((m) => L.ms[m.key]) });

  const warnings = [];
  if (projectFilled && !hasProject && canProject) warnings.push("Project info is incomplete (name and code are both needed), so no project will be created.");
  if (!canProject && projectFilled) warnings.push("You do not have permission to create projects, so the project will not be created.");
  if (!hasProject && s.milestones.length) warnings.push("Milestones belong to a project. Without project info they will not be saved.");
  if (hasProject && hasTeam && !canProjAssign) warnings.push("You cannot assign teams to projects, so the team will not be linked to the project.");
  if (hasProject && respList.length && !canProjAssign) warnings.push("You cannot assign project members, so responsibilities will not be saved.");
  if (s.teamMode === "existing" && s.existing && (s.members.length || s.leader.length) && !canTeamAssign) warnings.push("You cannot change team members or leaders, so those changes will not be saved.");
  const blocking = !hasProject && !hasTeam ? "There is nothing to create yet. Add project info or choose a team." : "";

  // ---- navigation
  const validate = (i) => {
    const e = {};
    if (i === 0 && projectFilled && canProject) {
      if (!p.name.trim()) e.name = "Project name is required.";
      if (!p.code.trim()) e.code = "Project code is required.";
      if (p.start_date && p.expected_end_date && p.expected_end_date < p.start_date) e.expected_end_date = "End date cannot be earlier than the start date.";
    }
    if (i === 1) {
      if (s.teamMode === "new") {
        const t = s.team;
        if (t.name.trim() || t.code.trim()) {
          if (!t.name.trim()) e.team_name = "Team name is required.";
          if (!t.code.trim()) e.team_code = "Team code is required.";
        }
      }
      if (!hasTeam && !hasProject && !Object.keys(e).length) e.team = "Choose or create a team, or go back and add project info. Something has to be created.";
    }
    if (i === 3 && hasProject) {
      const m = {};
      s.milestones.forEach((x) => {
        if (L.ms[x.key]) return;
        if (!x.name.trim()) m[x.key] = "Milestone name is required.";
        else if (!x.due_date) m[x.key] = "Pick a deadline.";
      });
      if (Object.keys(m).length) e.milestones = m;
    }
    return e;
  };
  const go = (i) => { setStep(i); setReached((r) => Math.max(r, i)); setErrors({}); window.scrollTo?.({ top: 0 }); };
  const next = () => { const e = validate(step); setErrors(e); if (!Object.keys(e).length) go(step + 1); };
  const exit = (to) => { if (dirty) setLeave(to); else nav(to); };

  const stepStatus = (i) => {
    if (result) return "done";
    if (i === 0) return hasProject ? "done" : reached > 0 && !projectFilled ? "skipped" : "todo";
    if (i === 1) return hasTeam ? "done" : reached > 1 ? "skipped" : "todo";
    if (i === 2) return reached > 2 ? "skipped" : "todo";
    if (i === 3) return hasProject && s.milestones.length ? "done" : reached > 3 ? "skipped" : "todo";
    return "todo";
  };

  // ---- launch: runs the existing APIs in order; every created id is remembered so Retry resumes where it stopped.
  async function launch() {
    if (busy || blocking) return;
    setBusy(true); setLaunchErr("");
    try {
      if (hasProject && !L.projectId) {
        const body = {
          name: p.name.trim(), code: p.code.trim(), description: p.description.trim(),
          category: "SOFTWARE", project_type: "INTERNAL", priority: p.priority, status: p.status,
          start_date: p.start_date || null, expected_end_date: p.expected_end_date || null,
          project_manager: p.project_manager ? Number(p.project_manager) : null,
        };
        L.projectId = (await projectService.create(body)).id; bump();
      }
      if (hasNewTeam && !L.teamId) {
        const t = s.team;
        const body = { name: t.name.trim(), code: t.code.trim(), description: t.description.trim(), department: t.department ? Number(t.department) : null, status: "ACTIVE" };
        if (canTeamAssign) {
          if (s.leader[0]) body.leader = s.leader[0].id;
          if (s.members.length) body.members = s.members.map((m) => m.id);
        }
        L.teamId = (await teamService.create(body)).id; bump();
      }
      if (s.teamMode === "existing" && s.existing) {
        L.teamId = s.existing.id;
        if (existingChanges && !L.teamUpdated) {
          if (s.leader[0] && !s.existing.leader && !L.leaderDone) { await teamService.assignLeader(L.teamId, s.leader[0].id); L.leaderDone = true; }
          if (s.members.length && !L.membersDone) { await teamService.addMembers(L.teamId, s.members.map((m) => m.id)); L.membersDone = true; }
          L.teamUpdated = true; bump();
        }
      }
      if (L.projectId && L.teamId && canProjAssign && !L.linked) {
        await projectService.assignTeams(L.projectId, [L.teamId], null, null); L.linked = true; bump();
      }
      if (L.projectId && respList.length && canProjAssign && !L.resp) {
        await projectService.assignMembers(L.projectId, respList.map((x) => ({ employee: x.id, responsibility: s.resp[x.id].trim() })), null, null);
        L.resp = true; bump();
      }
      if (L.projectId) {
        for (const m of s.milestones) {
          if (L.ms[m.key]) continue;
          const resp = respList.some((x) => String(x.id) === String(m.responsible)) ? Number(m.responsible) : null;
          const created = await projectService.createMilestone(L.projectId, {
            name: m.name.trim(), description: m.description.trim(), start_date: m.start_date || null, due_date: m.due_date || null,
            priority: m.priority, status: "NOT_STARTED", progress_percentage: 0, weight: 1, assigned_team: null, responsible_user: resp,
          });
          L.ms[m.key] = created.id; bump();
        }
      }
      setResult({ projectId: L.projectId, teamId: L.teamId, milestones: Object.keys(L.ms).length });
      toast(hasProject ? "Project launched." : "Team created.");
    } catch (e) {
      setLaunchErr(e?.message || "Something went wrong.");
      toast(e?.message || "Launch failed.", true);
      bump();
    } finally { setBusy(false); }
  }

  const restart = () => { led.current = { ms: {} }; setS(initial(canNewTeam)); setStep(0); setReached(0); setResult(null); setLaunchErr(""); setTouched(false); setErrors({}); };

  // ---- finished
  if (result) {
    return (
      <>
        <PageHeader title="All set" sub={hasProject ? "The project and its team were created." : "The team was created."} />
        <section className="card" style={{ maxWidth: 620 }}>
          <ul className="plan">{plan.map((x) => <li key={x.label} className="done"><i>✓</i>{x.label}</li>)}</ul>
          {warnings.length > 0 && <div className="note" style={{ marginTop: 14 }}>{warnings.map((w) => <div key={w}>{w}</div>)}</div>}
          <div className="row" style={{ marginTop: 18 }}>
            {result.projectId && <Link className="btn primary" to={`${WORKSPACE}/${result.projectId}`}>Open project workspace</Link>}
            <Link className="btn" to={WORKSPACE}>{result.projectId ? "View all" : "Open workspace"}</Link>
            <button className="btn" onClick={restart}>Set up another</button>
          </div>
        </section>
      </>
    );
  }

  // ---- step bodies
  const err = (k) => errors[k];

  const stepProject = (
    <fieldset disabled={lockedProject || !canProject}>
      {!canProject && <div className="note">You do not have permission to create projects, so this step is skipped for you.</div>}
      {lockedProject && <div className="note ok">The project has been created. Change its details later from the workspace.</div>}
      <p className="muted" style={{ marginTop: 0 }}>Optional. Leave this empty and press Skip to set up only a team.</p>
      <div className="form-grid">
        <Field label="Project name" error={err("name")}><input value={p.name} maxLength={150} onChange={(e) => setIn("project", "name", e.target.value)} /></Field>
        <Field label="Project code" error={err("code")}><input value={p.code} maxLength={30} placeholder="e.g. WEB-2026" onChange={(e) => setIn("project", "code", e.target.value)} /></Field>
        <Field label="Description" className="span2"><textarea value={p.description} onChange={(e) => setIn("project", "description", e.target.value)} /></Field>
        <Field label="Start date"><input type="date" value={p.start_date} onChange={(e) => setIn("project", "start_date", e.target.value)} /></Field>
        <Field label="End date" error={err("expected_end_date")}><input type="date" value={p.expected_end_date} onChange={(e) => setIn("project", "expected_end_date", e.target.value)} /></Field>
        <Field label="Status">
          <select value={p.status} onChange={(e) => setIn("project", "status", e.target.value)}>
            {(options.statuses || []).filter(([v]) => v !== "COMPLETED").map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
        <Field label="Priority">
          <select value={p.priority} onChange={(e) => setIn("project", "priority", e.target.value)}>
            {(options.priorities || []).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
        <Field label="Project manager (optional)">
          <select value={p.project_manager} onChange={(e) => setIn("project", "project_manager", e.target.value)}>
            <option value="">Not assigned</option>
            {(options.managers || []).map((m) => <option key={m.id} value={m.id}>{m.name} ({m.employee_id})</option>)}
          </select>
        </Field>
      </div>
    </fieldset>
  );

  const removePerson = (id) => { set("leader", (l) => l.filter((x) => x.id !== id)); set("members", (m) => m.filter((x) => x.id !== id)); };
  const existing = s.existing;
  const stepTeam = (
    <fieldset disabled={lockedTeam}>
      {lockedTeam && <div className="note ok">The team has been handled. Manage it later from the workspace.</div>}
      {err("team") && <div className="note bad">{err("team")}</div>}
      <div className="seg2" role="group" aria-label="Team source">
        <button type="button" aria-pressed={s.teamMode === "new"} disabled={!canNewTeam} onClick={() => set("teamMode", "new")}>Create new team</button>
        <button type="button" aria-pressed={s.teamMode === "existing"} onClick={() => set("teamMode", "existing")}>Use existing team</button>
      </div>
      {!canNewTeam && <div className="note">You do not have permission to create teams. You can still pick an existing one.</div>}

      {s.teamMode === "new" ? (
        <div className="form-grid">
          <Field label="Team name" error={err("team_name")}>
            <input value={s.team.name} maxLength={150} onChange={(e) => set("team", (t) => ({ ...t, name: e.target.value, code: t.codeEdited ? t.code : slug(e.target.value) }))} />
          </Field>
          <Field label="Team code" error={err("team_code")}>
            <input value={s.team.code} maxLength={30} placeholder="e.g. SALES-1" onChange={(e) => set("team", (t) => ({ ...t, code: e.target.value.toUpperCase(), codeEdited: true }))} />
          </Field>
          <Field label="Department (optional)">
            <select value={s.team.department} onChange={(e) => setIn("team", "department", e.target.value)}>
              <option value="">None</option>{(options.departments || []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </Field>
          <Field label="Description (optional)"><input value={s.team.description} onChange={(e) => setIn("team", "description", e.target.value)} /></Field>
        </div>
      ) : (
        <Async state={teams} empty="No active teams yet. Create a new one instead.">
          {(d) => (
            <Field label="Team">
              <select value={existing?.id || ""} onChange={(e) => set("existing", d.results.find((t) => String(t.id) === e.target.value) || null)}>
                <option value="">Select a team…</option>
                {d.results.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.code})</option>)}
              </select>
            </Field>
          )}
        </Async>
      )}
      {existing && s.teamMode === "existing" && (
        <p className="muted small">Leader: <b>{existing.leader?.name || "none"}</b> · {existing.member_count} current member{existing.member_count === 1 ? "" : "s"}{canTeamAssign ? ". Anything you pick below is added to the team." : "."}</p>
      )}

      {canTeamAssign && (s.teamMode === "new" || existing) && (
        <div className="grid g-2" style={{ marginTop: 14 }}>
          {(s.teamMode === "new" || (existing && !existing.leader)) && (
            <div><h3>Team lead (optional)</h3>
              <EmployeePick purpose="leader" multi={false} value={s.leader} exclude={s.members.map((m) => m.id)}
                team={s.teamMode === "existing" ? existing.id : undefined} onChange={(v) => set("leader", v)} /></div>
          )}
          <div><h3>{s.teamMode === "new" ? "Team members" : "Add members"}</h3>
            <EmployeePick purpose="member" value={s.members} exclude={s.leader.map((m) => m.id)}
              team={s.teamMode === "existing" ? existing.id : undefined} onChange={(v) => set("members", v)} /></div>
        </div>
      )}

      {people.length > 0 && (
        <div style={{ marginTop: 18 }}>
          <h3>Selected people ({people.length})</h3>
          <div className="tbl-wrap"><table style={{ minWidth: 560 }}>
            <thead><tr><th>Name</th><th>Team role</th><th>Project responsibility</th><th /></tr></thead>
            <tbody>{people.map((x) => (
              <tr key={x.id}>
                <td><b>{x.name}</b> <span className="muted small">{x.employee_id}</span></td>
                <td>{x.lead ? <span className="tag amber">Team lead</span> : "Member"}</td>
                <td><input aria-label={`Responsibility for ${x.name}`} maxLength={150} placeholder={canProjAssign ? "Optional" : "Not available"} disabled={!canProjAssign}
                  value={s.resp[x.id] || ""} onChange={(e) => setIn("resp", x.id, e.target.value)} /></td>
                <td><button type="button" className="btn sm danger" onClick={() => removePerson(x.id)}>Remove</button></td>
              </tr>))}</tbody>
          </table></div>
          <p className="muted small">Typing a responsibility also registers the person as a project member with that responsibility. It never changes their organization role.</p>
        </div>
      )}
    </fieldset>
  );

  const stepTasks = (
    <div className="note info">
      <b>Tasks are not available yet.</b> The current project and team APIs have no task endpoints, so there is nowhere to save tasks and this step is a placeholder.
      Press Next to continue. Progress is tracked through milestones in the meantime.
    </div>
  );

  const updMs = (key, f, v) => set("milestones", (list) => list.map((m) => (m.key === key ? { ...m, [f]: v } : m)));
  const stepMilestones = !hasProject ? (
    <div className="note info">
      Milestones belong to a project, so they need Project Info. <button type="button" className="btn sm" onClick={() => go(0)}>Go to Project Info</button>
    </div>
  ) : (
    <div>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
        <p className="muted" style={{ margin: 0 }}>Optional. Milestones drive the project's progress.</p>
        <button type="button" className="btn primary" onClick={() => set("milestones", (l) => [...l, blankMilestone()])}>Add milestone</button>
      </div>
      {!s.milestones.length && <Empty>No milestones yet.</Empty>}
      {s.milestones.map((m, i) => {
        const done = !!L.ms[m.key];
        return (
          <fieldset key={m.key} disabled={done} className="ms-card">
            <div className="row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
              <b>Milestone {i + 1}</b>
              {done ? <span className="tag green">Created</span> : <button type="button" className="btn sm danger" onClick={() => set("milestones", (l) => l.filter((x) => x.key !== m.key))}>Remove</button>}
            </div>
            {errors.milestones?.[m.key] && <div className="err" style={{ marginBottom: 8 }}>{errors.milestones[m.key]}</div>}
            <div className="form-grid">
              <Field label="Name"><input value={m.name} onChange={(e) => updMs(m.key, "name", e.target.value)} /></Field>
              <Field label="Deadline"><input type="date" value={m.due_date} onChange={(e) => updMs(m.key, "due_date", e.target.value)} /></Field>
              <Field label="Description" className="span2"><textarea value={m.description} onChange={(e) => updMs(m.key, "description", e.target.value)} /></Field>
              <Field label="Start date (optional)"><input type="date" value={m.start_date} onChange={(e) => updMs(m.key, "start_date", e.target.value)} /></Field>
              <Field label="Priority">
                <select value={m.priority} onChange={(e) => updMs(m.key, "priority", e.target.value)}>
                  {[["LOW", "Low"], ["MEDIUM", "Medium"], ["HIGH", "High"], ["CRITICAL", "Critical"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </Field>
              <Field label="Responsible (optional)">
                <select value={m.responsible} onChange={(e) => updMs(m.key, "responsible", e.target.value)}>
                  <option value="">None</option>{respList.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
              </Field>
            </div>
          </fieldset>
        );
      })}
      {respList.length === 0 && s.milestones.length > 0 && <p className="muted small">To pick a responsible person, give someone a project responsibility in the Team Members step.</p>}
    </div>
  );

  const edit = (i) => <button type="button" className="btn sm" onClick={() => go(i)}>Edit</button>;
  const stepReview = (
    <div className="grid" style={{ gap: 14 }}>
      {blocking && <div className="note bad">{blocking}</div>}
      {warnings.length > 0 && <div className="note">{warnings.map((w) => <div key={w}>{w}</div>)}</div>}
      {launchErr && <div className="note bad" role="alert"><b>Launch stopped:</b> {launchErr}<div className="small">Records created so far are kept. Press Retry to continue from where it stopped.</div></div>}

      <section className="card">
        <div className="row" style={{ justifyContent: "space-between" }}><h2 style={{ margin: 0 }}>Project</h2>{!lockedProject && edit(0)}</div>
        {hasProject ? (
          <div className="form-grid" style={{ marginTop: 10 }}>
            <div><div className="muted small">Name</div>{p.name} <span className="muted">({p.code})</span></div>
            <div><div className="muted small">Status</div>{(options.statuses || []).find(([v]) => v === p.status)?.[1] || p.status}</div>
            <div><div className="muted small">Dates</div>{fmtDate(p.start_date)} to {fmtDate(p.expected_end_date)}</div>
            <div><div className="muted small">Manager</div>{(options.managers || []).find((m) => String(m.id) === String(p.project_manager))?.name || "-"}</div>
            {p.description && <div className="span2"><div className="muted small">Description</div>{p.description}</div>}
          </div>
        ) : <p className="muted" style={{ marginBottom: 0 }}>Not included. Only the team will be created.</p>}
      </section>

      <section className="card">
        <div className="row" style={{ justifyContent: "space-between" }}><h2 style={{ margin: 0 }}>Team</h2>{!lockedTeam && edit(1)}</div>
        {hasTeam ? (
          <div style={{ marginTop: 10 }}>
            <div><b>{hasNewTeam ? s.team.name.trim() : existing.name}</b> <span className="muted">({hasNewTeam ? s.team.code : existing.code})</span> <span className="tag gray">{hasNewTeam ? "New" : "Existing"}</span></div>
            <div className="muted small" style={{ margin: "4px 0 10px" }}>Lead: {s.leader[0]?.name || (existing?.leader?.name && s.teamMode === "existing" ? existing.leader.name : "none")}</div>
            {people.length ? (
              <div className="tbl-wrap"><table style={{ minWidth: 480 }}>
                <thead><tr><th>Name</th><th>Team role</th><th>Project responsibility</th></tr></thead>
                <tbody>{people.map((x) => <tr key={x.id}><td>{x.name}</td><td>{x.lead ? "Team lead" : "Member"}</td><td>{s.resp[x.id]?.trim() || "-"}</td></tr>)}</tbody>
              </table></div>
            ) : <p className="muted small" style={{ margin: 0 }}>No people selected{s.teamMode === "existing" ? " to add" : ""}.</p>}
          </div>
        ) : <p className="muted" style={{ marginBottom: 0 }}>No team selected.</p>}
      </section>

      <section className="card">
        <div className="row" style={{ justifyContent: "space-between" }}><h2 style={{ margin: 0 }}>Tasks</h2></div>
        <p className="muted" style={{ marginBottom: 0 }}>Not available yet. The backend has no task endpoints.</p>
      </section>

      <section className="card">
        <div className="row" style={{ justifyContent: "space-between" }}><h2 style={{ margin: 0 }}>Milestones and deadlines</h2>{edit(3)}</div>
        {s.milestones.length ? (
          <div className="tbl-wrap" style={{ marginTop: 10 }}><table style={{ minWidth: 520 }}>
            <thead><tr><th>Milestone</th><th>Deadline</th><th>Priority</th><th>Responsible</th></tr></thead>
            <tbody>{s.milestones.map((m) => <tr key={m.key}><td>{m.name || <span className="muted">Untitled</span>}</td><td>{fmtDate(m.due_date)}</td><td>{m.priority}</td>
              <td>{respList.find((x) => String(x.id) === String(m.responsible))?.name || "-"}</td></tr>)}</tbody>
          </table></div>
        ) : <p className="muted" style={{ marginBottom: 0 }}>None.</p>}
      </section>

      {plan.length > 0 && (
        <section className="card">
          <h2>What Launch will do</h2>
          <ul className="plan">{plan.map((x) => <li key={x.label} className={x.done ? "done" : ""}><i>{x.done ? "✓" : ""}</i>{x.label}</li>)}</ul>
        </section>
      )}
    </div>
  );

  const bodies = [stepProject, stepTeam, stepTasks, stepMilestones, stepReview];
  const retrying = Object.keys(L).some((k) => k !== "ms") || Object.keys(L.ms).length > 0;

  return (
    <>
      <PageHeader title="Team & Project Management" sub="Set up a project and its team in one flow. You can skip the project and create just a team.">
        <button type="button" className="btn" onClick={() => exit(WORKSPACE)}>View workspace</button>
      </PageHeader>
      <div className="wz">
        <nav className="wz-nav" aria-label="Setup steps">
          <div className="wz-title">Setup steps</div>
          {STEPS.map((st, i) => {
            const status = stepStatus(i);
            return (
              <button type="button" key={st.id} className={`wz-step ${status}`} aria-current={i === step ? "step" : undefined} disabled={i > reached} onClick={() => go(i)}>
                <span className="wz-dot">{status === "done" ? "✓" : status === "skipped" ? "–" : i + 1}</span>
                <span><b>{st.title}</b><small>{st.hint}</small></span>
              </button>
            );
          })}
        </nav>
        <div className="wz-main">
          <div className="wz-top">
            <div><h2 style={{ margin: 0 }}>{STEPS[step].title}</h2><span className="muted small">Step {step + 1} of {STEPS.length}</span></div>
            <button type="button" className="btn sm" onClick={() => exit(WORKSPACE)}>Cancel</button>
          </div>
          <div className="bar" style={{ marginBottom: 18 }} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((step / (STEPS.length - 1)) * 100)}>
            <i style={{ width: `${(step / (STEPS.length - 1)) * 100}%` }} />
          </div>
          <div className="wz-body" key={step}>{bodies[step]}</div>
          <div className="wz-foot">
            <button type="button" className="btn" disabled={step === 0 || busy} onClick={() => go(step - 1)}>Back</button>
            <div className="row">
              {step === 0 && <button type="button" className="btn" onClick={() => go(1)}>Skip</button>}
              {step < 4 && <button type="button" className="btn primary" onClick={next}>Next</button>}
              {step === 4 && <button type="button" className="btn primary" disabled={busy || !!blocking} onClick={launch}>
                {busy ? "Working…" : retrying && launchErr ? "Retry" : hasProject ? "Launch Project" : "Create Team"}</button>}
            </div>
          </div>
        </div>
      </div>
      {leave && <Confirm danger title="Discard this setup?" message="You have unsaved setup data. If you leave now it will be lost."
        confirmLabel="Discard and leave" onClose={() => setLeave(false)} onConfirm={() => nav(leave)} />}
    </>
  );
}

// ------------------------------------------------------------------ combined workspace: list
const useTeamInfo = (rows) => {
  const [info, setInfo] = useState({});
  useEffect(() => {
    let live = true;
    setInfo({});
    Promise.all((rows || []).map((r) => projectService.teams(r.id)
      .then((t) => Promise.all(t.filter((x) => x.status === "ACTIVE")
        .map(async (x) => ({ ...x, roster: await teamService.members(x.team_id).catch(() => null) }))))
      .then((t) => [r.id, t]).catch(() => [r.id, null])))
      .then((es) => live && setInfo(Object.fromEntries(es)));
    return () => { live = false; };
  }, [rows]);
  return info;
};

const typeLabel = (v) => (v ? v.charAt(0) + v.slice(1).toLowerCase().replace(/_/g, " ") : "-");

// "Ann, Ben, Cal +2 more" with the full list on hover.
function MemberNames({ teams }) {
  const names = (teams || []).flatMap((x) => (x.roster?.members || []).map((m) => m.employee.name));
  if (!names.length) return <span className="muted">No members</span>;
  const shown = names.slice(0, 3).join(", ");
  return <span title={names.join(", ")}>{shown}{names.length > 3 ? ` +${names.length - 3} more` : ""} <span className="muted">({names.length})</span></span>;
}

function ProjectRows({ filters, setFilters }) {
  const [debounced, setDebounced] = useState(filters);
  useEffect(() => { const t = setTimeout(() => setDebounced(filters), 300); return () => clearTimeout(t); }, [filters]);
  const params = { page: debounced.page, page_size: 20, ordering: "-created_at", search: debounced.search, status: debounced.status };
  const state = useAsync(() => projectService.list(params), [JSON.stringify(params)]);
  const info = useTeamInfo(state.data?.results);
  return (
    <Async state={state} empty={(d) => d.results.length === 0}>
      {(d) => (
        <>
          <div className="tbl-wrap"><table>
            <thead><tr><th>Project</th><th>Type</th><th>Team</th><th>Team lead</th><th>Members</th><th>Status</th><th>Dates</th></tr></thead>
            <tbody>{d.results.map((r) => {
              const t = info[r.id];
              return (
                <tr key={r.id}>
                  <td><Link className="link" to={`${WORKSPACE}/${r.id}`}>{r.name}</Link><div className="muted small">{r.code}</div></td>
                  <td className="small">{typeLabel(r.project_type)}</td>
                  <td>{t === undefined ? <span className="muted">…</span> : t?.length ? t.map((x) => x.team_name).join(", ") : <span className="muted">No team</span>}</td>
                  <td>{t === undefined ? "…" : t?.map((x) => x.team_lead).filter(Boolean).join(", ") || <span className="muted">-</span>}</td>
                  <td className="small" style={{ minWidth: 160 }}>{t === undefined ? "…" : <MemberNames teams={t} />}</td>
                  <td><ProjectStatusBadge status={r.status} /></td>
                  <td className="small">{fmtDate(r.start_date)} to {fmtDate(r.expected_end_date)}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
          <Pager page={filters.page} count={d.count} size={20} onPage={(page) => setFilters({ ...filters, page })} />
        </>
      )}
    </Async>
  );
}

// Teams created without a project (the wizard allows that).
function TeamOnlyRows() {
  const state = useAsync(async () => {
    const [t, p] = await Promise.all([teamService.list({ page_size: 100, ordering: "name", status: "ACTIVE" }), projectService.list({ page_size: 100 })]);
    const used = new Set(p.results.flatMap((x) => x.team_names || []));
    return t.results.filter((x) => !used.has(x.name));
  }, []);
  return (
    <Async state={state} empty="Every active team is already on a project.">
      {(rows) => (
        <div className="tbl-wrap"><table style={{ minWidth: 640 }}>
          <thead><tr><th>Team</th><th>Code</th><th>Team lead</th><th>Members</th><th>Department</th></tr></thead>
          <tbody>{rows.map((t) => <tr key={t.id}><td><b>{t.name}</b></td><td className="muted">{t.code}</td><td>{t.leader?.name || "-"}</td><td>{t.member_count}</td><td>{t.department?.name || "-"}</td></tr>)}</tbody>
        </table></div>
      )}
    </Async>
  );
}

export function WorkspaceList() {
  const { perms } = useOutletContext();
  const [view, setView] = useState("projects");
  const [filters, setFilters] = useState({ page: 1, search: "", status: "" });
  const opts = useAsync(() => projectService.options());
  const canAdd = !!opts.data?.can?.create && !!perms["team_management.create"] && !!perms["team_management.assign"];
  const setF = (k) => (e) => setFilters({ ...filters, [k]: e.target.value, page: 1 });
  return (
    <>
      <PageHeader title="Workspace" sub="Projects with their teams, leads and members.">
        {canAdd && <Link className="btn primary" to={`${TP}/new`}>Assign workspace</Link>}
      </PageHeader>
      <div className="seg2" role="group" aria-label="View">
        <button type="button" aria-pressed={view === "projects"} onClick={() => setView("projects")}>Projects and teams</button>
        <button type="button" aria-pressed={view === "teams"} onClick={() => setView("teams")}>Teams without a project</button>
      </div>
      {view === "projects" ? (
        <>
          <div className="filters" style={{ maxWidth: 520 }}>
            <Field label="Search"><input placeholder="Name or code" value={filters.search} onChange={setF("search")} /></Field>
            <Field label="Status"><select value={filters.status} onChange={setF("status")}>
              <option value="">All</option>{opts.data?.statuses?.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          </div>
          <ProjectRows filters={filters} setFilters={setFilters} />
        </>
      ) : <TeamOnlyRows />}
    </>
  );
}

// ------------------------------------------------------------------ combined workspace: one project
function TeamRoster({ projectId }) {
  const state = useAsync(async () => {
    const rows = (await projectService.teams(projectId)).filter((t) => t.status === "ACTIVE");
    return Promise.all(rows.map(async (t) => ({ ...t, roster: await teamService.members(t.team_id).catch(() => null) })));
  }, [projectId]);
  return (
    <Async state={state} empty="No team is assigned yet.">
      {(rows) => rows.map((t) => (
        <section className="card" key={t.id} style={{ marginTop: 14 }}>
          <h2>{t.team_name} <span className="muted small">Lead: {t.team_lead || "none"}</span></h2>
          {t.roster?.members?.length ? (
            <div className="tbl-wrap"><table style={{ minWidth: 520 }}>
              <thead><tr><th>Name</th><th>Role</th><th>Department</th><th>Joined</th></tr></thead>
              <tbody>{t.roster.members.map((m) => <tr key={m.employee.id}><td>{m.employee.name}</td><td>{m.employee.role?.name || "-"}</td><td>{m.employee.department || "-"}</td><td>{fmtDate(m.joined_at)}</td></tr>)}</tbody>
            </table></div>
          ) : <p className="muted" style={{ margin: 0 }}>No members listed.</p>}
        </section>
      ))}
    </Async>
  );
}

// ------------------------------------------------------------------ assign an existing project
// Pick a project, then give it teams and people. Reuses the existing assignment panels (same APIs and history).
function AssignBody({ projectId, can }) {
  const state = useAsync(() => projectService.get(projectId), [projectId]);
  return (
    <Async state={state}>
      {(p) => {
        const common = { projectId: p.id, can, archived: p.is_archived, onChanged: state.reload };
        return (
          <div className="grid" style={{ gap: 18 }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div className="row" style={{ gap: 8 }}><b>{p.name}</b><span className="muted">{p.code}</span><ProjectStatusBadge status={p.status} />
                {p.is_archived && <span className="tag gray">Archived</span>}</div>
              <Link className="btn sm" to={`${WORKSPACE}/${p.id}`}>Open workspace</Link>
            </div>
            {p.is_archived && <div className="note">This project is archived, so assignments are read-only. Restore it first.</div>}
            {!can.assign && <div className="note">You can view assignments but not change them.</div>}
            <section className="card"><TeamsPanel {...common} /></section>
            <section className="card"><MembersPanel {...common} /></section>
          </div>
        );
      }}
    </Async>
  );
}

export function AssignProject() {
  const [projectId, setProjectId] = useSelectedProject();
  const opts = useAsync(() => projectService.options());
  return (
    <>
      <PageHeader title="Assign Project" sub="Assign an existing project to teams and give people project responsibilities. Every change is kept in the history." />
      <ProjectPicker value={projectId} onChange={setProjectId} />
      {projectId ? <AssignBody key={projectId} projectId={projectId} can={opts.data?.can || {}} /> : <Empty>Select a project to continue.</Empty>}
    </>
  );
}

const TABS = ["Overview", "Team", "Members"];

export function ProjectWorkspace() {
  const { id } = useParams();
  const [tab, setTab] = useState("Overview");
  const state = useAsync(() => projectService.get(id), [id]);
  const opts = useAsync(() => projectService.options());
  const can = opts.data?.can || {};
  return (
    <Async state={state}>
      {(p) => {
        const common = { projectId: p.id, can, archived: p.is_archived, onChanged: state.reload };
        return (
          <>
            <PageHeader title={p.name} sub={<span className="row" style={{ gap: 8 }}><span className="muted">{p.code}</span><ProjectStatusBadge status={p.status} />{p.is_archived && <span className="tag gray">Archived</span>}</span>}>
              <Link className="btn" to={TP}>Back to workspace</Link>
              {can.assign && !p.is_archived && <Link className="btn" to={`${TP}/assign?project=${p.id}`}>Assign</Link>}
              <Link className="btn primary" to={`${TP}/new`}>Assign workspace</Link>
            </PageHeader>
            <div className="tabs" role="tablist">
              {TABS.map((t) => <button key={t} role="tab" className="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{t}</button>)}
            </div>
            {tab === "Overview" && <OverviewPanel project={p} can={can} />}
            {tab === "Team" && <><TeamsPanel {...common} /><TeamRoster projectId={p.id} /></>}
            {tab === "Members" && <MembersPanel {...common} />}
          </>
        );
      }}
    </Async>
  );
}

// ------------------------------------------------------------------ entry
export default function TeamProjectRoutes() {
  const { perms } = useOutletContext();
  return (
    <ToastProvider>
      <div className="pm">
        <Routes>
          <Route index element={<WorkspaceList />} />
          <Route path="new" element={<QuickSetup perms={perms} />} />
          <Route path="workspace" element={<Navigate to={TP} replace />} />
          <Route path="assign" element={<AssignProject />} />
          <Route path="workspace/:id" element={<ProjectWorkspace />} />
          <Route path="*" element={<Navigate to={TP} replace />} />
        </Routes>
      </div>
    </ToastProvider>
  );
}