// Team & Project: ONE page, ONE form.
// Project: name, type, status (the code is generated automatically).
// Team:    team lead (admins and super admins only), members.
// Press Create and it runs the existing APIs in order: create project -> create team (lead + members) -> assign team to project.
// Every id created so far is remembered, so "Retry" after a failure never creates duplicates.
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { projectService, useAsync } from "./api";
import { Async, Field, PageHeader, useToast } from "./ui";
import { teamService } from "../../teams/teamApi";

const LIST = "/dashboard/team-project";          // the Workspace page
const DETAIL = `${LIST}/workspace`;               // one project: DETAIL/:id

// Who can be picked as team lead: every active person whose role name contains one of these words.
// The server filters on LEADER_WORDS (so the list is complete); the organization owner is never included.
// Edit this array to change it.
const LEADER_WORDS = ["super admin", "admin", "ceo", "manager", "team lead"];
const LEADER_ROLE = new RegExp(LEADER_WORDS.join("|"), "i");
const CREATE_STATUSES = ["PLANNING", "ACTIVE", "ON_HOLD"]; // a project cannot be created as Completed / Cancelled

const rand = () => Math.random().toString(36).slice(2, 6).toUpperCase();
const slug = (s) => s.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "");

// ------------------------------------------------------------------ people picker
// Searchable list of eligible employees. value = array of employee objects.
function People({ purpose, multi = true, value, exclude = [], filter, roles, emptyText, onChange }) {
  const [search, setSearch] = useState("");
  const [st, setSt] = useState({ loading: true, rows: [], error: "" });
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      setSt((x) => ({ ...x, loading: true, error: "" }));
      teamService.eligible({ purpose, search: search.trim(), roles: roles ? roles.join(",") : "" })
        .then((d) => live && setSt({ loading: false, rows: d.results || [], error: "" }))
        .catch((e) => live && setSt({ loading: false, rows: [], error: e.message }));
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [purpose, search, roles]);

  const ids = value.map((v) => v.id);
  const toggle = (emp) => onChange(ids.includes(emp.id) ? value.filter((v) => v.id !== emp.id) : multi ? [...value, emp] : [emp]);
  const rows = st.rows.filter((r) => !exclude.includes(r.id) && (!filter || filter(r)));

  return (
    <div>
      <input placeholder="Search name, email or employee ID" aria-label={`Search ${purpose}`} value={search}
        onChange={(e) => setSearch(e.target.value)} style={{ marginBottom: 8 }} />
      {st.error ? <div className="note bad">{st.error}</div> : (
        <div className="pick">
          {st.loading && !rows.length ? <div className="empty">Loading…</div>
            : !rows.length ? <div className="empty">{emptyText}</div>
            : rows.map((e) => (
              <label key={e.id}>
                <input type={multi ? "checkbox" : "radio"} name={`pick-${purpose}`} checked={ids.includes(e.id)} onChange={() => toggle(e)} />
                <span className="grow"><b>{e.name}</b> <span className="muted small">{e.employee_id}</span>
                  <div className="muted small">{[e.role?.name, e.designation, e.department].filter(Boolean).join(" · ") || "-"}</div></span>
              </label>
            ))}
        </div>
      )}
      {value.length > 0 && (
        <div className="row" style={{ marginTop: 8 }}>
          <span className="muted small">{value.length} selected</span>
          <button type="button" className="btn sm" onClick={() => onChange([])}>Clear</button>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ page
export function QuickSetup({ perms }) {
  const state = useAsync(() => projectService.options());
  return <Async state={state}>{(options) => <Body options={options} perms={perms} />}</Async>;
}

function Body({ options, perms }) {
  const nav = useNavigate();
  const toast = useToast();
  const can = options.can || {};
  const canProject = !!can.create;
  const canTeam = !!perms["team_management.create"] && !!perms["team_management.assign"];
  const canLink = !!can.assign;
  const allowed = canProject && canTeam && canLink;

  const types = options.types || [];
  const statuses = (options.statuses || []).filter(([v]) => CREATE_STATUSES.includes(v));

  const [f, setF] = useState({ name: "", type: types[0]?.[0] || "INTERNAL", status: "PLANNING" });
  const [leader, setLeader] = useState([]);
  const [members, setMembers] = useState([]);
  const [errors, setErrors] = useState({});
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [, setTick] = useState(0);

  const suffix = useRef(rand());          // stable part of the generated code
  const led = useRef({});                 // ids created so far (resume on retry)
  const L = led.current;
  const locked = !!L.projectId;

  const base = slug(f.name).slice(0, 12) || "PRJ";
  const code = L.code || `${base}-${suffix.current}`;

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const pickLeader = (v) => { setLeader(v); setMembers((m) => m.filter((x) => x.id !== v[0]?.id)); };

  async function createProject() {
    for (let attempt = 0; ; attempt += 1) {
      try {
        const body = {
          name: f.name.trim(), code: `${base}-${suffix.current}`, category: "OTHER",
          project_type: f.type, status: f.status,
        };
        const p = await projectService.create(body);
        L.projectId = p.id; L.code = p.code; L.projectName = p.name;
        setTick((t) => t + 1);
        return;
      } catch (ex) {
        const d = ex?.response?.data || {};
        if (d.code && !d.name && attempt < 3) { suffix.current = rand(); continue; } // generated code collided: try another
        throw ex;
      }
    }
  }

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const err = {};
    if (!f.name.trim()) err.name = "Project name is required.";
    if (!leader[0]) err.leader = "Select a team lead.";
    setErrors(err);
    if (Object.keys(err).length) return;

    setBusy(true); setNote("");
    try {
      if (!L.projectId) await createProject();
      if (!L.teamId) {
        const team = await teamService.create({
          name: `${(L.projectName || f.name).trim().slice(0, 140)} Team`, code: `${L.code}-T`,
          description: "", department: null, status: "ACTIVE",
          leader: leader[0].id, ...(members.length ? { members: members.map((m) => m.id) } : {}),
        });
        L.teamId = team.id; setTick((t) => t + 1);
      }
      if (!L.linked) {
        await projectService.assignTeams(L.projectId, [L.teamId], null, null);
        L.linked = true; setTick((t) => t + 1);
      }
      toast("Project and team created.");
      nav(`${DETAIL}/${L.projectId}`);
    } catch (ex) {
      const d = ex?.response?.data;
      if (d && typeof d === "object" && d.name) setErrors({ name: [].concat(d.name).join(" ") });
      setNote(ex?.message || "Something went wrong.");
      toast(ex?.message || "Create failed.", true);
      setTick((t) => t + 1);
    } finally { setBusy(false); }
  }

  const retrying = !!L.projectId;

  return (
    <>
      <PageHeader title="Assign workspace" sub="Add the project, then assign its team lead and members.">
        <button type="button" className="btn" onClick={() => nav(LIST)}>Back to workspace</button>
      </PageHeader>

      {!allowed && (
        <div className="note">
          You need permission to create projects, create teams, and assign teams to projects to use this page.
          Ask an administrator to grant {[!canProject && "project create", !canTeam && "team create and assign", !canLink && "project assign"].filter(Boolean).join(", ")}.
        </div>
      )}
      {note && <div className="note bad" role="alert">{note}</div>}
      {retrying && <div className="note info">The project <b>{L.projectName}</b> ({L.code}) is already created. Press Retry to finish the team.</div>}

      <form onSubmit={submit}>
        <fieldset disabled={!allowed || busy}>
          <section className="card" style={{ marginBottom: 14 }}>
            <h2>Project</h2>
            <fieldset disabled={locked}>
              <div className="form-grid">
                <Field label="Project name" error={errors.name}>
                  <input value={f.name} maxLength={150} onChange={set("name")} autoFocus />
                </Field>
                <Field label="Project code (automatic)">
                  <input value={code} readOnly tabIndex={-1} style={{ background: "var(--hover)" }} />
                </Field>
                <Field label="Type">
                  <select value={f.type} onChange={set("type")}>
                    {types.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </Field>
                <Field label="Status">
                  <select value={f.status} onChange={set("status")}>
                    {statuses.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </Field>
              </div>
            </fieldset>
          </section>

          <section className="card" style={{ marginBottom: 14 }}>
            <h2>Team</h2>
            <div className="grid g-2">
              <div>
                <h3>Team lead (CEO / Manager / Team Lead)</h3>
                <People purpose="leader" multi={false} value={leader} onChange={pickLeader}
                  roles={LEADER_WORDS} filter={(e) => e.role?.level !== 0 && LEADER_ROLE.test(e.role?.name || "")} emptyText="No CEO, manager or team lead available." />
                {errors.leader && <div className="err">{errors.leader}</div>}
              </div>
              <div>
                <h3>Members</h3>
                <People purpose="member" value={members} onChange={setMembers} exclude={leader.map((x) => x.id)} emptyText="No eligible people found." />
              </div>
            </div>
          </section>

          <div className="row">
            <button className="btn primary" disabled={!allowed || busy}>{busy ? "Working…" : retrying ? "Retry" : "Create"}</button>
            <button type="button" className="btn" disabled={busy} onClick={() => nav(LIST)}>Cancel</button>
          </div>
        </fieldset>
      </form>
    </>
  );
}

export default QuickSetup;