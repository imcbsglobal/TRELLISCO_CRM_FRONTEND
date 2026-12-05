import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { fmtDate, useLoad } from "../ceo_section/orgApi";
import { teamService } from "./teamApi";
import { Card, ConfirmDialog, DataTable, EmptyState, ErrorState, LoadingState, PageHeader } from "../ceo_section/ui";
import { EmployeePicker, TeamSelect, useNotice } from "./TeamBits";

export default function TeamLeaderAssignment() {
  const [params, setParams] = useSearchParams();
  const teamId = params.get("team") || "";
  const [pick, setPick] = useState([]);
  const [confirm, setConfirm] = useState(null); // "assign" | "remove"
  const [busy, setBusy] = useState(false);
  const [bump, setBump] = useState(0);
  const [toast, notify] = useNotice();
  const info = useLoad(() => (teamId ? teamService.leader(teamId) : Promise.resolve(null)), [teamId, bump]);

  const choose = (v) => { setPick([]); setParams(v ? { team: v } : {}); };
  // Only render once the data belongs to the selected team (the load starts after the first render).
  const ready = !!info.data && String(info.data.team.id) === teamId;
  const cur = ready ? info.data.current : null;

  async function run() {
    setBusy(true);
    try {
      if (confirm === "assign") { await teamService.assignLeader(teamId, pick[0]); notify(cur ? "Team leader changed." : "Team leader assigned."); }
      else { await teamService.removeLeader(teamId); notify("Team leader removed."); }
      setPick([]); setBump((n) => n + 1);
    } catch (e) { notify(e.message, true); } finally { setBusy(false); setConfirm(null); }
  }

  return (
    <>
      <PageHeader title="Team Leader Assignment" sub="Assign or change the leader of a team. History is kept." />
      <div className="cd-toolbar"><div style={{ width: 320 }}><TeamSelect value={teamId} onChange={choose} onlyActive /></div></div>
      {!teamId ? <Card><EmptyState title="Select a team" hint="Choose a team to see and change its leader." /></Card>
        : info.error ? <ErrorState message={info.error} onRetry={info.reload} />
        : !ready ? <LoadingState />
        : (
          <div className="cd-grid">
            <Card title={`${info.data.team.name}: current leader`}>
              <div className="cd-cur">
                <div>{cur ? (<><strong>{cur.employee.name}</strong><div className="cd-sub">
                  {[cur.employee.role?.name, cur.employee.designation, cur.employee.department].filter(Boolean).join(" · ")}</div></>)
                  : <span className="cd-sub">No leader assigned.</span>}</div>
                {cur && <button type="button" className="cd-btn ghost sm" onClick={() => setConfirm("remove")}>Remove leader</button>}
              </div>
              <strong style={{ fontSize: ".85rem" }}>{cur ? "Replace with" : "Choose a leader"}</strong>
              <div style={{ marginTop: 8 }}><EmployeePicker purpose="leader" multi={false} value={pick} onChange={setPick} reloadKey={bump} /></div>
              <div className="cd-actions" style={{ marginTop: 12 }}>
                <button type="button" className="cd-btn" disabled={!pick.length} onClick={() => setConfirm("assign")}>
                  {cur ? "Change leader" : "Assign leader"}</button>
              </div>
            </Card>
            <Card title="Assignment history">
              {info.data.history.length ? (
                <DataTable rows={info.data.history} rowKey={(_, i) => i} columns={[
                  { header: "Leader", render: (h) => h.employee.name },
                  { header: "From", render: (h) => fmtDate(h.start_date) },
                  { header: "To", render: (h) => (h.is_active ? "Current" : fmtDate(h.end_date)) },
                  { header: "Assigned by", key: "assigned_by" },
                ]} />
              ) : <EmptyState title="No history yet" />}
            </Card>
          </div>
        )}
      {confirm && (
        <ConfirmDialog title={confirm === "assign" ? (cur ? "Change team leader" : "Assign team leader") : "Remove team leader"}
          message={confirm === "assign"
            ? `${cur ? `Replace ${cur.employee.name} as leader of` : "Make the selected user leader of"} ${info.data.team.name}? Their role and reporting manager do not change.`
            : `Remove ${cur.employee.name} as leader of ${info.data.team.name}?`}
          confirmLabel={confirm === "assign" ? "Confirm" : "Remove"} danger={confirm === "remove"} busy={busy}
          onConfirm={run} onCancel={() => setConfirm(null)} />
      )}
      {toast}
    </>
  );
}