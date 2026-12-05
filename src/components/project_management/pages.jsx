// Project Management: pages.
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Async, BarList, Confirm, Donut, Empty, Field, Modal, PageHeader, Pager, ProjectCard, ProjectPicker, ProjectPriorityBadge, ProjectProgressBar, ProjectStatusBadge, useSelectedProject, useToast } from "./ui";
import {
  ActivityList, ActivityPanel, MembersPanel, OverviewPanel, ProgressPanel, ProjectFilters, ProjectForm,
  ProjectMilestoneList, ProjectTable, TeamsPanel, TimelinePanel,
} from "./panels";
import { ACTION_LABEL, BASE_PATH, errText, fmtDate, projectService, useAsync, useProjectAccess } from "./api";

// ---------------------------------------------------------------- ProjectDashboard.jsx
const CARDS = [
  ["total", "Total projects"], ["active", "Active"], ["planning", "Planning"], ["completed", "Completed"],
  ["on_hold", "On hold"], ["cancelled", "Cancelled"], ["overdue", "Overdue", true], ["upcoming", "Upcoming"],
  ["assigned_teams", "Assigned teams"], ["assigned_employees", "Assigned employees"],
];

function MiniList({ rows, dateKey = "expected_end_date", empty }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  return rows.map((p) => (
    <div className="list-item" key={p.id}>
      <div><Link className="link" to={`${BASE_PATH}/projects/${p.id}`}>{p.name}</Link>
        <div className="muted small">{p.code} · {p.project_manager_name || "No manager"}</div></div>
      <div style={{ textAlign: "right" }}><div className="small">{fmtDate(p[dateKey])}</div><ProjectStatusBadge status={p.status} /></div>
    </div>
  ));
}

export function ProjectDashboard() {
  const state = useAsync(() => projectService.dashboard());
  const can = useProjectAccess();
  return (
    <>
      <PageHeader title="Project dashboard" sub="Everything below is limited to the projects you are allowed to see.">
        {can.create && <Link className="btn primary" to={`${BASE_PATH}/create`}>New project</Link>}
      </PageHeader>
      <Async state={state}>
        {(d) => d.cards.total === 0 ? <Empty>No projects yet. Create your first project to see statistics here.</Empty> : (
          <div className="grid" style={{ gap: 16 }}>
            <div className="grid g-cards">{CARDS.map(([k, l, warn]) => <ProjectCard key={k} label={l} value={d.cards[k]} warn={warn} />)}</div>
            <div className="grid g-2">
              <section className="card"><h2>Status distribution</h2><Donut rows={d.status_distribution.map((r) => ({ label: r.label, count: r.count }))} /></section>
              <section className="card"><h2>Priority distribution</h2><BarList rows={d.priority_distribution.map((r) => ({ label: r.label, count: r.count }))} /></section>
              <section className="card"><h2>Progress overview</h2><BarList color="#2f8f5b" rows={d.progress_overview} /></section>
              <section className="card"><h2>Team distribution</h2><BarList color="#6b8e9b" rows={d.team_distribution.map((r) => ({ label: r.name, count: r.count }))} /></section>
              <section className="card"><h2>Upcoming deadlines (14 days)</h2><MiniList rows={d.upcoming_deadlines} empty="No deadlines in the next 14 days." /></section>
              <section className="card"><h2>Overdue projects</h2><MiniList rows={d.overdue_projects} empty="Nothing is overdue." /></section>
              <section className="card"><h2>Recently created</h2><MiniList rows={d.recently_created} dateKey="created_at" empty="None." /></section>
              <section className="card"><h2>Recently updated</h2><MiniList rows={d.recently_updated} dateKey="updated_at" empty="None." /></section>
            </div>
            <section className="card">
              <h2>Project manager overview</h2>
              {d.manager_overview.length === 0 ? <Empty>No managers assigned yet.</Empty> : (
                <div className="tbl-wrap"><table style={{ minWidth: 480 }}>
                  <thead><tr><th>Manager</th><th>Projects</th><th>Active</th><th>Overdue</th><th>Load</th></tr></thead>
                  <tbody>{d.manager_overview.map((m) => (
                    <tr key={m.id}><td><b>{m.name}</b></td><td>{m.total}</td><td>{m.active}</td><td>{m.overdue}</td>
                      <td style={{ width: 160 }}><ProjectProgressBar value={Math.round((m.total / Math.max(1, d.cards.total)) * 100)} /></td></tr>))}</tbody>
                </table></div>
              )}
            </section>
          </div>
        )}
      </Async>
    </>
  );
}

// ---------------------------------------------------------------- CreateProject.jsx
/** Used for both "Create Project" and "Edit Project" (/projects/:id/edit). */
export function CreateProject() {
  const { id } = useParams();
  const editing = Boolean(id);
  const nav = useNavigate();
  const toast = useToast();
  const can = useProjectAccess();
  const state = useAsync(async () => ({
    options: await projectService.options(),
    project: editing ? await projectService.get(id) : null,
  }), [id]);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});

  const submit = async (body) => {
    setBusy(true); setErrors({});
    try {
      const saved = editing ? await projectService.update(id, body) : await projectService.create(body);
      toast(editing ? "Project updated." : "Project created.");
      nav(`${BASE_PATH}/projects/${saved.id}`);
    } catch (e) {
      const d = e?.response?.data;
      setErrors(d && typeof d === "object" ? d : {});
      toast(errText(e), true);
    } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title={editing ? "Edit project" : "Create project"} sub={editing ? "Changes to dates, manager and budget are recorded in the activity history." : "Name and code are required. Everything else can be added later."} />
      <Async state={state}>
        {({ options, project }) => (
          <div style={{ maxWidth: 920 }}>
            <ProjectForm initial={project} options={options} can={{ ...options.can, ...can }} editing={editing}
              submitting={busy} errors={errors} onSubmit={submit} onCancel={() => nav(-1)} />
          </div>
        )}
      </Async>
    </>
  );
}

// ---------------------------------------------------------------- AllProjects.jsx
const PAGE_SIZE = 20;

export function AllProjects() {
  const toast = useToast();
  const [filters, setFilters] = useState({ page: 1, ordering: "-created_at" });
  const [debounced, setDebounced] = useState(filters);
  const [dialog, setDialog] = useState(null); // {type, project}
  const [newStatus, setNewStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const opts = useAsync(() => projectService.options());

  useEffect(() => { const t = setTimeout(() => setDebounced(filters), 300); return () => clearTimeout(t); }, [filters]);
  const params = Object.fromEntries(Object.entries({ ...debounced, page_size: PAGE_SIZE }).filter(([, v]) => v !== "" && v != null));
  const state = useAsync(() => projectService.list(params), [JSON.stringify(params)]);
  const can = opts.data?.can || {};

  const run = async () => {
    const { type, project } = dialog;
    setBusy(true);
    try {
      if (type === "archive") await projectService.archive(project.id);
      if (type === "restore") await projectService.restore(project.id);
      if (type === "status") await projectService.changeStatus(project.id, newStatus);
      toast("Done."); setDialog(null); state.reload();
    } catch (e) { toast(errText(e), true); } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="All projects">{can.create && <Link className="btn primary" to={`${BASE_PATH}/create`}>New project</Link>}</PageHeader>
      <ProjectFilters filters={filters} onChange={setFilters} options={opts.data || {}} />
      <Async state={state} empty={(d) => d.results.length === 0}>
        {(d) => (
          <>
            <ProjectTable rows={d.results} can={can} ordering={filters.ordering}
              onSort={(o) => setFilters({ ...filters, ordering: o, page: 1 })}
              onAction={(type, project) => { setNewStatus(""); setDialog({ type, project }); }} />
            <Pager page={filters.page} count={d.count} size={PAGE_SIZE} onPage={(p) => setFilters({ ...filters, page: p })} />
          </>
        )}
      </Async>

      {dialog?.type === "status" && (
        <Modal title={`Update status: ${dialog.project.name}`} onClose={() => setDialog(null)} footer={<>
          <button className="btn" onClick={() => setDialog(null)}>Cancel</button>
          <button className="btn primary" disabled={!newStatus || busy} onClick={run}>Update status</button></>}>
          <Field label="New status">
            <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
              <option value="">Select...</option>
              {opts.data?.statuses.filter(([s]) => s !== dialog.project.status).map(([s, l]) => <option key={s} value={s}>{l}</option>)}
            </select>
          </Field>
          <p className="muted small">A project can only be completed once all of its milestones are completed.</p>
        </Modal>
      )}
      {(dialog?.type === "archive" || dialog?.type === "restore") && (
        <Confirm danger={dialog.type === "archive"} busy={busy} onClose={() => setDialog(null)} onConfirm={run}
          title={dialog.type === "archive" ? "Archive project" : "Restore project"}
          confirmLabel={dialog.type === "archive" ? "Archive" : "Restore"}
          message={dialog.type === "archive" ? `Archive ${dialog.project.name}? It becomes read-only and leaves active lists. History is kept.` : `Restore ${dialog.project.name}?`} />
      )}
    </>
  );
}

// ---------------------------------------------------------------- ProjectDetails.jsx
const TABS = ["Overview", "Teams", "Members", "Milestones", "Progress", "Timeline", "Activity History", "Documents", "Settings"];

export function ProjectDetails() {
  const { id } = useParams();
  const [tab, setTab] = useState("Overview");
  const state = useAsync(() => projectService.get(id), [id]);
  const can = useProjectAccess();

  return (
    <Async state={state}>
      {(p) => {
        const archived = p.is_archived;
        const common = { projectId: p.id, can, archived, onChanged: state.reload };
        return (
          <>
            <PageHeader title={p.name} sub={<span className="row" style={{ gap: 8 }}>
              <span className="muted">{p.code}</span><ProjectStatusBadge status={p.status} /><ProjectPriorityBadge priority={p.priority} />
              {archived && <span className="tag gray">Archived</span>}{p.is_overdue && <span className="tag red">Overdue</span>}</span>}>
              {can.edit && !archived && <Link className="btn" to={`${BASE_PATH}/projects/${p.id}/edit`}>Edit</Link>}
            </PageHeader>
            <div style={{ maxWidth: 360, marginBottom: 18 }}><ProjectProgressBar value={p.progress} /></div>
            <div className="tabs" role="tablist">
              {TABS.map((t) => <button key={t} role="tab" className="tab" aria-selected={tab === t} disabled={t === "Documents"}
                title={t === "Documents" ? "Planned for a later phase (needs secure file storage)" : undefined} onClick={() => setTab(t)}>{t}</button>)}
            </div>
            {tab === "Overview" && <OverviewPanel project={p} can={can} />}
            {tab === "Teams" && <TeamsPanel {...common} />}
            {tab === "Members" && <MembersPanel {...common} />}
            {tab === "Milestones" && <ProjectMilestoneList projectId={p.id} canEdit={can.edit} archived={archived} onChanged={state.reload} />}
            {tab === "Progress" && <ProgressPanel {...common} />}
            {tab === "Timeline" && <TimelinePanel projectId={p.id} />}
            {tab === "Activity History" && <ActivityPanel projectId={p.id} />}
            {tab === "Settings" && (
              <section className="card">
                <h2>Settings</h2>
                <p className="muted">Edit details, change the manager or update budget from the edit page. Status changes and archiving are available from All Projects.</p>
                <div className="row">
                  {can.edit && !archived && <Link className="btn" to={`${BASE_PATH}/projects/${p.id}/edit`}>Edit project</Link>}
                  <Link className="btn" to={`${BASE_PATH}/projects`}>Back to all projects</Link>
                </div>
              </section>
            )}
          </>
        );
      }}
    </Async>
  );
}

// ---------------------------------------------------------------- ProjectTeamAssignment.jsx
export function ProjectTeamAssignment() {
  const [projectId, setProjectId] = useSelectedProject();
  const can = useProjectAccess();
  return (
    <>
      <PageHeader title="Project team assignment" sub="Assign existing teams to a project and keep a history of every assignment." />
      <ProjectPicker value={projectId} onChange={setProjectId} />
      {projectId ? <TeamsPanel key={projectId} projectId={projectId} can={can} /> : <Empty>Select a project to continue.</Empty>}
    </>
  );
}

// ---------------------------------------------------------------- ProjectMemberAssignment.jsx
export function ProjectMemberAssignment() {
  const [projectId, setProjectId] = useSelectedProject();
  const can = useProjectAccess();
  return (
    <>
      <PageHeader title="Project member assignment" sub="Give people a project responsibility without changing their organization role." />
      <ProjectPicker value={projectId} onChange={setProjectId} />
      {projectId ? <MembersPanel key={projectId} projectId={projectId} can={can} /> : <Empty>Select a project to continue.</Empty>}
    </>
  );
}

// ---------------------------------------------------------------- ProjectProgress.jsx
export function ProjectProgress() {
  const [projectId, setProjectId] = useSelectedProject();
  const can = useProjectAccess();
  return (
    <>
      <PageHeader title="Project progress" sub="Milestone-based completion, delays and progress history." />
      <ProjectPicker value={projectId} onChange={setProjectId} />
      {projectId ? <ProgressPanel key={projectId} projectId={projectId} can={can} /> : <Empty>Select a project to continue.</Empty>}
    </>
  );
}

// ---------------------------------------------------------------- ProjectTimeline.jsx
export function ProjectTimeline() {
  const [projectId, setProjectId] = useSelectedProject();
  const can = useProjectAccess();
  return (
    <>
      <PageHeader title="Project timeline" sub="Key dates and milestones in chronological order." />
      <ProjectPicker value={projectId} onChange={setProjectId} />
      {projectId ? <TimelinePanel key={projectId} projectId={projectId} /> : <Empty>Select a project to continue.</Empty>}
    </>
  );
}

// ---------------------------------------------------------------- ProjectActivityHistory.jsx
export function ProjectActivityHistory() {
  const [projectId, setProjectId] = useSelectedProject();
  const [action, setAction] = useState("");
  const [range, setRange] = useState({ date_from: "", date_to: "" });
  const q = (p) => ({ ...p, ...(projectId ? { project: projectId } : {}), ...(action ? { action } : {}),
    ...(range.date_from ? { date_from: range.date_from } : {}), ...(range.date_to ? { date_to: range.date_to } : {}) });
  return (
    <>
      <PageHeader title="Project activity history" sub="A permanent, read-only record of what changed, by whom and when." />
      <ProjectPicker value={projectId} onChange={setProjectId} />
      <div className="filters" style={{ maxWidth: 720 }}>
        <Field label="Activity type"><select value={action} onChange={(e) => setAction(e.target.value)}>
          <option value="">All</option>{Object.entries(ACTION_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Field label="From"><input type="date" value={range.date_from} onChange={(e) => setRange({ ...range, date_from: e.target.value })} /></Field>
        <Field label="To"><input type="date" value={range.date_to} onChange={(e) => setRange({ ...range, date_to: e.target.value })} /></Field>
      </div>
      <ActivityList showProject={!projectId} fetcher={(p) => projectService.activityFeed(q(p))} deps={[projectId, action, range.date_from, range.date_to]} />
    </>
  );
}