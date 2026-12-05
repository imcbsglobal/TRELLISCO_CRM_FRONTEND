import { Fragment, useState } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";
import { fmtDate, fmtDateTime, leadService, list, useLoad, useStatusRegistry } from "./leadService";
import { LOST_REASON, PLATFORM, REFERRER, SOURCE, STATUS } from "./leadConstants";
import {
  AssignModal, Card, ConfirmDialog, DataTable, EmptyState, ErrorState, LoadingState, StatusBadge,
} from "./leadParts";
import LeadOverview from "./LeadOverview";

const TABS = [["overview", "Overview"], ["details", "Details"], ["assignments", "Assignments"], ["history", "Status history"]];

export default function LeadDetails() {
  const { id } = useParams();
  const { perms } = useOutletContext();
  useStatusRegistry();   // so the organization's own statuses show their name and colour here too
  const { data: l, error, loading, reload } = useLoad(() => leadService.get(id), [id]);
  const [tab, setTab] = useState("overview");
  const [modal, setModal] = useState(null);
  const [msg, setMsg] = useState("");
  const [fail, setFail] = useState("");
  const [busy, setBusy] = useState(false);
  const [rev, setRev] = useState(0);

  if (loading && !l) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const can = (a) => !!perms[`lead_management.${a}`];
  const done = (ok) => { setModal(null); setMsg(ok); setFail(""); reload(); setRev((r) => r + 1); };
  const confirm = (fn, ok) => async () => {
    setBusy(true);
    try { await fn(); done(ok); } catch (e) { setModal(null); setFail(e.message); } finally { setBusy(false); }
  };
  const terminal = l.is_terminal;   // converted or lost

  const bar = [
    can("edit") && !terminal && <Link key="e" className="cd-btn ghost sm" to={`/dashboard/lead-management/leads/${id}/edit`}>Edit</Link>,
    can("assign") && !terminal && (l.is_unassigned
      ? <button key="a" className="cd-btn sm" onClick={() => setModal({ type: "assign" })}>Assign</button>
      : <button key="t" className="cd-btn ghost sm" onClick={() => setModal({ type: "transfer" })}>Transfer</button>),
    can("delete") && <button key="d" className="cd-btn ghost sm" onClick={() => setModal({ type: "archive" })}>Archive</button>,
    <Link key="b" className="cd-btn ghost sm" to="/dashboard/lead-management/leads">Back to board</Link>,
  ].filter(Boolean);

  return (
    <>
      <header className="dt-head">
        <div>
          <h1 className="dt-title">{l.name}</h1>
          <div className="cd-sub">{l.lead_reference} · <StatusBadge status={l.status} /></div>
        </div>
        <div className="cd-actions">{bar}</div>
      </header>
      {msg && <div className="cd-msg ok" role="status"><span>{msg}</span></div>}
      {fail && <ErrorState message={fail} />}

      <div className="cd-tabs" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={`cd-tab ${tab === k ? "on" : ""}`} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>

      {tab === "overview" && <LeadOverview id={id} perms={perms} onChange={() => { reload(); setRev((r) => r + 1); }} />}
      {tab === "details" && <Details l={l} />}
      {tab === "assignments" && <Assignments id={id} rev={rev} />}
      {tab === "history" && <History id={id} rev={rev} />}

      {(modal?.type === "assign" || modal?.type === "transfer") && (
        <AssignModal ids={[Number(id)]} transfer={modal.type === "transfer"} onClose={() => setModal(null)} onDone={done} />
      )}
      {modal?.type === "archive" && (
        <ConfirmDialog title="Archive lead" message="The lead and its history are kept, but it is hidden from active lists."
          confirmLabel="Archive" danger busy={busy} onCancel={() => setModal(null)} onConfirm={confirm(() => leadService.archive(id), "Lead archived.")} />
      )}
    </>
  );
}

function Details({ l }) {
  const opts = useLoad(() => leadService.options(), []);   // the organization's own columns
  const where = [l.address, l.city, l.state, l.country, l.postal_code].filter(Boolean).join(", ");
  const rows = [
    ["Phone", l.phone], ["Alternate phone", l.alternate_phone], ["Email", l.email],
    ["Company", l.company_name], ["Contact person", l.contact_person], ["Designation", l.designation], ["Address", where],
  ];
  const biz = [
    ["Lead type", [SOURCE[l.source] || l.source, PLATFORM[l.source_platform] || l.source_platform].filter(Boolean).join(" · ")],
    ["Campaign", l.campaign_name], ["Referred by", [REFERRER[l.referrer_type] || l.referrer_type, l.referral_name || l.referrer_employee_name].filter(Boolean).join(" · ")],
    ["Referrer contact", l.referral_contact],
    [l.source === "DIRECT" ? "How they reached us" : "Category", l.lead_category], ["Interest", l.product_or_service_interest],
    ["Expected value", l.expected_value], ["Expected closing", fmtDate(l.expected_closing_date)],
    ["Temperature", l.temperature], ["Potential", l.potential],
    ["Project", l.project_name], ["Team", l.team_name],
    ["Owner", l.assigned_employee_name || (l.is_unassigned ? "Unassigned" : "")],
    ["Team lead", l.team_lead_name], ["Next follow-up", fmtDateTime(l.next_follow_up_at)],
    ["Import batch", l.import_batch],
    ["Lost reason", l.lost_reason && (LOST_REASON[l.lost_reason] || l.lost_reason)],
    ["Description", l.description], ["Remarks", l.remarks], ["Created", fmtDateTime(l.created_at)],
    ...(opts.data?.custom_fields || []).map((f) => [f.label, f.field_type === "DATE" ? fmtDate(l.custom_data?.[f.key]) : l.custom_data?.[f.key]]),
  ];
  const dl = (list) => (
    <dl className="cd-dl">
      {list.filter(([, v]) => v).map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{v}</dd></Fragment>)}
    </dl>
  );
  return (
    <div className="cd-cols">
      <Card title="Contact">{dl(rows)}</Card>
      <Card title="Lead details">{dl(biz)}</Card>
    </div>
  );
}

function Assignments({ id, rev }) {
  const { data, error, loading, reload } = useLoad(() => leadService.assignments(id), [id, rev]);
  const rows = list(data);
  return (
    <Card title="Assignment history">
      {loading && !data && <LoadingState />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && !rows.length && <EmptyState title="Never assigned" hint="Assign this lead to give it an owner." />}
      {rows.length > 0 && (
        <DataTable rows={rows} columns={[
          { header: "Employee", render: (a) => a.employee_name || "—" },
          { header: "Team", render: (a) => a.team_name || "—" },
          { header: "Type", key: "kind" },
          { header: "Status", key: "status" },
          { header: "From", render: (a) => a.previous_employee_name || "—" },
          { header: "Assigned", render: (a) => fmtDateTime(a.assigned_at) },
          { header: "Reason", render: (a) => a.assignment_reason || a.notes || "—" },
        ]} />
      )}
    </Card>
  );
}

function History({ id, rev }) {
  const { data, error, loading, reload } = useLoad(() => leadService.statusHistory(id), [id, rev]);
  const rows = list(data);
  return (
    <Card title="Status history">
      {loading && !data && <LoadingState />}
      {error && <ErrorState message={error} onRetry={reload} />}
      <ul className="cd-timeline">
        {rows.map((h, i) => (
          <li key={h.id ?? i}>
            <strong>{h.previous_status ? `${STATUS[h.previous_status] || h.previous_status} → ` : ""}{STATUS[h.new_status] || h.new_status || "No status"}</strong>
            {h.reason && <div>{h.reason}</div>}
            <small>{fmtDateTime(h.changed_at)}{h.changed_by_name ? ` · ${h.changed_by_name}` : ""}</small>
          </li>
        ))}
      </ul>
    </Card>
  );
}