import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useLoad } from "../ceo_section/orgApi";
import { teamService } from "./teamApi";
import { Card, EmptyState, ErrorState, LoadingState, PageHeader, StatusPill } from "../ceo_section/ui";

function Node({ n, open, toggle, selected, onSelect }) {
  const kids = n.children || [];
  const isOpen = open.has(n.id);
  return (
    <li>
      <div className={`cd-node ${n.state !== "ACTIVE" ? "cd-dim" : ""} ${selected === n.id ? "sel" : ""}`}>
        {kids.length
          ? <button type="button" className="cd-tog" aria-expanded={isOpen} aria-label={isOpen ? "Collapse" : "Expand"} onClick={() => toggle(n.id)}>{isOpen ? "−" : "+"}</button>
          : <span className="cd-tog-sp" />}
        <button type="button" className="cd-link" onClick={() => onSelect(n)}>{n.name}</button>
        <span className="cd-chip">{n.role?.name || "—"}</span>
        {n.teams.filter((t) => t.is_leader).map((t) => <span key={`l${t.id}`} className="cd-chip lead">Leads {t.name}</span>)}
        {n.state !== "ACTIVE" && <StatusPill state={n.state} />}
        {kids.length > 0 && <small className="cd-sub">{kids.length} direct</small>}
      </div>
      {kids.length > 0 && isOpen && (
        <ul>{kids.map((k) => <Node key={k.id} n={k} open={open} toggle={toggle} selected={selected} onSelect={onSelect} />)}</ul>
      )}
    </li>
  );
}

const withKids = (nodes) => nodes.flatMap((n) => (n.children.length ? [n.id, ...withKids(n.children)] : []));

export default function TeamHierarchy() {
  const { data, error, loading, reload } = useLoad(() => teamService.hierarchy(), []);
  const [open, setOpen] = useState(null);
  const [sel, setSel] = useState(null);
  const tree = data?.tree || [];
  const all = useMemo(() => withKids(tree), [tree]);
  const isOpen = open || new Set(tree.flatMap((r) => [r.id, ...r.children.map((c) => c.id)]).filter((id) => all.includes(id)));
  const toggle = (id) => { const s = new Set(isOpen); s.has(id) ? s.delete(id) : s.add(id); setOpen(s); };
  const header = <PageHeader title="Team Hierarchy" sub="Reporting lines (who reports to whom) with team membership shown alongside"
    actions={tree.length > 0 && <><button type="button" className="cd-btn ghost" onClick={() => setOpen(new Set(all))}>Expand all</button>
      <button type="button" className="cd-btn ghost" onClick={() => setOpen(new Set())}>Collapse all</button></>} />;
  if (loading) return <>{header}<LoadingState /></>;
  if (error) return <>{header}<ErrorState message={error} onRetry={reload} /></>;

  return (
    <>
      {header}
      <div className="cd-grid">
        <Card title={data.organization}>
          {tree.length ? <ul className="cd-tree">{tree.map((r) => <Node key={r.id} n={r} open={isOpen} toggle={toggle} selected={sel?.id} onSelect={setSel} />)}</ul>
            : <EmptyState title="No people to show" />}
        </Card>
        <Card title="Employee details">
          {sel ? (
            <dl className="cd-dl">
              <dt>Name</dt><dd>{sel.name} ({sel.employee_id})</dd>
              <dt>Status</dt><dd><StatusPill state={sel.state} /></dd>
              <dt>Role</dt><dd>{sel.role?.name || "—"}</dd>
              <dt>Designation</dt><dd>{sel.designation || "—"}</dd>
              <dt>Department</dt><dd>{sel.department || "—"}</dd>
              <dt>Email</dt><dd>{sel.email}</dd>
              <dt>Reports to</dt><dd>{sel.reporting_manager_name || "—"}</dd>
              <dt>Teams</dt>
              <dd>{sel.teams.length ? sel.teams.map((t) => (
                <div key={`${t.id}-${t.is_leader}`}><Link to={`/dashboard/teams/${t.id}`}>{t.name}</Link> <small className="cd-sub">({t.is_leader ? "Leader" : "Member"})</small></div>
              )) : "None"}</dd>
            </dl>
          ) : <EmptyState title="Select a person" hint="Click a name in the tree to see details." />}
        </Card>
      </div>
    </>
  );
}