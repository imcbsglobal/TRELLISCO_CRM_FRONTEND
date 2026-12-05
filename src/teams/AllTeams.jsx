import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { api, fmtDate, list, useDebounced, useLoad } from "../ceo_section/orgApi";
import { teamService } from "./teamApi";
import { Card, ConfirmDialog, DataTable, EmptyState, ErrorState, LoadingState, Modal, PageHeader, Pagination, StatusPill } from "../ceo_section/ui";
import TeamForm from "./TeamForm";
import { useNotice } from "./TeamBits";

const SORTS = [["name", "Name A-Z"], ["-name", "Name Z-A"], ["-created_at", "Newest first"], ["created_at", "Oldest first"],
  ["-member_count", "Most members"], ["code", "Code"]];

export default function AllTeams() {
  const { perms } = useOutletContext();
  const canCreate = !!perms["team_management.create"], canEdit = !!perms["team_management.edit"], canAssign = !!perms["team_management.assign"];
  const [f, setF] = useState({ search: "", department: "", status: "", leader: "", ordering: "name" });
  const search = useDebounced(f.search);
  const [page, setPage] = useState(1);
  const [departments, setDepartments] = useState([]);
  const [leaders, setLeaders] = useState([]);
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toast, notify] = useNotice();

  const { data, error, loading, reload } = useLoad(
    () => teamService.list({ page, search: search.trim(), department: f.department, status: f.status, leader: f.leader, ordering: f.ordering }),
    [page, search, f.department, f.status, f.leader, f.ordering]);
  useEffect(() => {
    api("/departments/").then((d) => setDepartments(list(d))).catch(() => {});
    teamService.eligible({ purpose: "filter" }).then((d) => setLeaders(d.results)).catch(() => {});
  }, []);

  const setFilter = (k) => (e) => { setPage(1); setF({ ...f, [k]: e.target.value }); };

  async function toggle() {
    setBusy(true);
    try {
      await teamService.setStatus(confirm.team.id, confirm.action);
      notify(`${confirm.team.name} ${confirm.action === "activate" ? "activated" : "deactivated"}.`);
      reload();
    } catch (e) { notify(e.message, true); } finally { setBusy(false); setConfirm(null); }
  }

  const columns = [
    { header: "Team", render: (t) => <Link to={`/dashboard/teams/${t.id}`}>{t.name}</Link> },
    { header: "Code", key: "code" },
    { header: "Department", render: (t) => t.department?.name || "—" },
    { header: "Team leader", render: (t) => t.leader?.name || "—" },
    { header: "Members", key: "member_count" },
    { header: "Status", render: (t) => <StatusPill state={t.status} /> },
    { header: "Created", render: (t) => fmtDate(t.created_at) },
    { header: "", render: (t) => (
      <div className="cd-rowact">
        <Link className="cd-btn ghost sm" to={`/dashboard/teams/${t.id}`}>View</Link>
        {canEdit && <button type="button" className="cd-btn ghost sm" onClick={() => setEditing(t)}>Edit</button>}
        {canAssign && <Link className="cd-btn ghost sm" to={`/dashboard/teams/leaders?team=${t.id}`}>Assign leader</Link>}
        {canAssign && <Link className="cd-btn ghost sm" to={`/dashboard/teams/members?team=${t.id}`}>Members</Link>}
        {canEdit && <button type="button" className="cd-btn ghost sm"
          onClick={() => setConfirm({ team: t, action: t.status === "ACTIVE" ? "deactivate" : "activate" })}>
          {t.status === "ACTIVE" ? "Deactivate" : "Activate"}</button>}
      </div>
    ) },
  ];
  const rows = data?.results || [];
  const filtered = !!(search.trim() || f.department || f.status || f.leader);

  return (
    <>
      <PageHeader title="All Teams" sub="Teams you can see in your organization"
        actions={canCreate && <Link className="cd-btn" to="/dashboard/teams/new">Create team</Link>} />
      <div className="cd-filters">
        <input className="cd-in" aria-label="Search teams" placeholder="Search name or code…" value={f.search} onChange={setFilter("search")} />
        <select className="cd-sel" aria-label="Department" value={f.department} onChange={setFilter("department")}>
          <option value="">All departments</option>{departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <select className="cd-sel" aria-label="Status" value={f.status} onChange={setFilter("status")}>
          <option value="">All statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
        </select>
        <select className="cd-sel" aria-label="Team leader" value={f.leader} onChange={setFilter("leader")}>
          <option value="">All leaders</option>{leaders.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
        <select className="cd-sel" aria-label="Sort" value={f.ordering} onChange={setFilter("ordering")}>
          {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>
      {error ? <ErrorState message={error} onRetry={reload} />
        : loading && !rows.length ? <LoadingState />
        : !rows.length ? (
          <Card><EmptyState title={filtered ? "No teams match these filters" : "No teams yet"}
            hint={filtered ? "Try a different search or clear the filters." : "Create the first team to get started."}
            action={!filtered && canCreate ? <Link className="cd-btn" to="/dashboard/teams/new">Create team</Link> : null} /></Card>
        ) : (
          <>
            <Card><DataTable rows={rows} columns={columns} /></Card>
            <Pagination page={page} count={data.count} pageSize={20} onPage={setPage} noun="teams" />
          </>
        )}
      {confirm && (
        <ConfirmDialog title={`${confirm.action === "activate" ? "Activate" : "Deactivate"} team`}
          message={confirm.action === "deactivate"
            ? `Deactivate ${confirm.team.name}? Its leader and members are kept, but nobody can be added or removed until it is activated again.`
            : `Activate ${confirm.team.name}?`}
          confirmLabel={confirm.action === "activate" ? "Activate" : "Deactivate"} danger={confirm.action === "deactivate"}
          busy={busy} onConfirm={toggle} onCancel={() => setConfirm(null)} />
      )}
      {editing && (
        <Modal title={`Edit team: ${editing.name}`} onClose={() => setEditing(null)}>
          <TeamForm team={editing} onCancel={() => setEditing(null)}
            onSaved={(t) => { setEditing(null); notify(`${t.name} updated.`); reload(); }} />
        </Modal>
      )}
      {toast}
    </>
  );
}