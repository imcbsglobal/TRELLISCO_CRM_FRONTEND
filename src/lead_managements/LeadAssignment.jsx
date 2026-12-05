import { useState } from "react";
import { Link } from "react-router-dom";
import { leadService, list, useLoad, useStatusRegistry } from "./leadService";
import { PRIORITY, PRIORITY_COLOR, SOURCE, SOURCE_COLOR } from "./leadConstants";
import { AssignModal, EmptyState, ErrorState, LoadingState, PageHeader, Pagination } from "./leadParts";

const COLS = [["", 44], ["Lead", 230], ["Company", 160], ["Phone", 150], ["Project", 150], ["Lead source", 160], ["Priority", 110]];
const BAR = "#00b8d9";

// Unassigned leads -> tick one or many -> assign to a team and/or employee.
export default function LeadAssignment() {
  useStatusRegistry();   // lead type names and colours
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState([]);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const { data, error, loading, reload } = useLoad(() => leadService.unassigned({ page }), [page]);
  const rows = list(data);
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const allOn = rows.length > 0 && rows.every((r) => picked.includes(r.id));

  return (
    <>
      <PageHeader title="Lead assignment" sub="Tick the leads that are waiting for an owner, then assign them." />
      {msg && <div className="cd-msg ok" role="status"><span>{msg}</span></div>}
      {loading && !data && <LoadingState />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && !rows.length && <EmptyState title="Every lead has an owner" hint="New unassigned leads will show up here." />}

      {rows.length > 0 && (
        <section className="lb-group">
          <div className="lb-group-h static" style={{ color: BAR }}>
            <span className="lb-title">Unassigned leads</span>
            <span className="lb-count">{data.count ?? rows.length} Leads</span>
          </div>
          <div className="lb-scroll" style={{ "--bar": BAR }}>
            <table className="lb-table" style={{ minWidth: COLS.reduce((n, [, w]) => n + w, 0) }}>
              <colgroup>{COLS.map(([h, w], i) => <col key={i} style={{ width: w }} />)}</colgroup>
              <thead>
                <tr>
                  <th className="lb-checkcol">
                    <input type="checkbox" className="cd-check" aria-label="Select all" checked={allOn}
                      onChange={() => setPicked(allOn ? [] : rows.map((r) => r.id))} />
                  </th>
                  {COLS.slice(1).map(([h]) => <th key={h} className={h === "Lead" ? "lb-left" : ""}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((l) => (
                  <tr key={l.id} className={picked.includes(l.id) ? "lb-picked" : ""}>
                    <td className="lb-checkcol">
                      <input type="checkbox" className="cd-check" aria-label={`Select ${l.lead_reference}`}
                        checked={picked.includes(l.id)} onChange={() => toggle(l.id)} />
                    </td>
                    <td>
                      <div className="lb-name">
                        <div className="lb-cell" style={{ textAlign: "left" }}>{l.name}</div>
                        <Link className="lb-open" to={`/dashboard/lead-management/leads/${l.id}`} title={`Open ${l.lead_reference}`} aria-label={`Open ${l.lead_reference}`}>⧉</Link>
                      </div>
                    </td>
                    <td><div className="lb-cell">{l.company_name || ""}</div></td>
                    <td><div className="lb-cell">{l.phone}</div></td>
                    <td><div className="lb-cell">{l.project_name || ""}</div></td>
                    <td className="lb-fill"><div className="lb-fixed" style={{ background: SOURCE_COLOR[l.source] || "#c4c4c4" }}>{SOURCE[l.source] || l.source}</div></td>
                    <td className="lb-fill"><div className="lb-fixed" style={{ background: PRIORITY_COLOR[l.priority] }}>{PRIORITY[l.priority] || l.priority}</div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {data && <Pagination page={page} count={data.count ?? rows.length} onPage={(p) => { setPage(p); setPicked([]); }} noun="leads" />}

      {picked.length > 0 && (
        <div className="lb-selbar" role="region" aria-label="Selected leads">
          <strong>{picked.length}</strong> selected
          <button type="button" className="cd-btn sm" onClick={() => setOpen(true)}>Assign</button>
          <button type="button" className="cd-btn ghost sm" onClick={() => setPicked([])}>Clear</button>
        </div>
      )}
      {open && (
        <AssignModal ids={picked} onClose={() => setOpen(false)}
          onDone={(m) => { setOpen(false); setPicked([]); setMsg(m); reload(); }} />
      )}
    </>
  );
}