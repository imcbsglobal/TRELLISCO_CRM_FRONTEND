import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { fmtDate, useLoad } from "../ceo_section/orgApi";
import { teamService } from "./teamApi";
import { Card, ConfirmDialog, DataTable, EmptyState, ErrorState, LoadingState, PageHeader, StatusPill } from "../ceo_section/ui";
import { EmployeePicker, TeamSelect, useNotice } from "./TeamBits";

export default function TeamMemberAssignment() {
  const [params, setParams] = useSearchParams();
  const teamId = params.get("team") || "";
  const [add, setAdd] = useState([]);
  const [rem, setRem] = useState([]);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bump, setBump] = useState(0);
  const [toast, notify] = useNotice();
  const info = useLoad(() => (teamId ? teamService.members(teamId) : Promise.resolve(null)), [teamId, bump]);
  // Only render once the data belongs to the selected team (the load starts after the first render).
  const ready = !!info.data && String(info.data.team.id) === teamId;

  const choose = (v) => { setAdd([]); setRem([]); setParams(v ? { team: v } : {}); };
  const after = () => { setAdd([]); setRem([]); setBump((n) => n + 1); };

  async function addNow() {
    setBusy(true);
    try { await teamService.addMembers(teamId, add); notify(`${add.length} member(s) added.`); after(); }
    catch (e) { notify(e.message, true); } finally { setBusy(false); }
  }
  async function removeNow() {
    setBusy(true);
    try { await teamService.removeMembers(teamId, rem); notify(`${rem.length} member(s) removed.`); after(); }
    catch (e) { notify(e.message, true); } finally { setBusy(false); setConfirm(false); }
  }
  const toggleRem = (id) => setRem(rem.includes(id) ? rem.filter((x) => x !== id) : [...rem, id]);

  return (
    <>
      <PageHeader title="Team Member Assignment" sub="Add or remove team members. Roles and reporting managers are never changed here." />
      <div className="cd-toolbar"><div style={{ width: 320 }}><TeamSelect value={teamId} onChange={choose} onlyActive /></div></div>
      {!teamId ? <Card><EmptyState title="Select a team" hint="Choose a team to manage its members." /></Card>
        : info.error ? <ErrorState message={info.error} onRetry={info.reload} />
        : !ready ? <LoadingState />
        : (
          <div className="cd-grid">
            <Card title={`${info.data.team.name}: members (${info.data.members.length})`}>
              {info.data.members.length ? (
                <>
                  <DataTable rows={info.data.members} rowKey={(r) => r.employee.id} columns={[
                    { header: "", render: (r) => <input type="checkbox" aria-label={`Select ${r.employee.name}`} checked={rem.includes(r.employee.id)} onChange={() => toggleRem(r.employee.id)} /> },
                    { header: "Name", render: (r) => r.employee.name },
                    { header: "Role", render: (r) => r.employee.role?.name || "—" },
                    { header: "Department", render: (r) => r.employee.department || "—" },
                    { header: "Status", render: (r) => <StatusPill state={r.employee.state} /> },
                    { header: "Joined", render: (r) => fmtDate(r.joined_at) },
                  ]} />
                  <div className="cd-actions" style={{ marginTop: 12 }}>
                    <button type="button" className="cd-btn danger" disabled={!rem.length} onClick={() => setConfirm(true)}>Remove selected ({rem.length})</button>
                  </div>
                </>
              ) : <EmptyState title="No members yet" hint="Add people from the list." />}
            </Card>
            <Card title="Add members">
              <EmployeePicker purpose="member" team={teamId} value={add} onChange={setAdd} reloadKey={bump} />
              <div className="cd-actions" style={{ marginTop: 12 }}>
                <button type="button" className="cd-btn" disabled={!add.length || busy} onClick={addNow}>{busy ? "Working…" : `Add selected (${add.length})`}</button>
              </div>
            </Card>
          </div>
        )}
      {confirm && (
        <ConfirmDialog title="Remove members" message={`Remove ${rem.length} member(s) from ${info.data.team.name}? Their history is kept.`}
          confirmLabel="Remove" danger busy={busy} onConfirm={removeNow} onCancel={() => setConfirm(false)} />
      )}
      {toast}
    </>
  );
}