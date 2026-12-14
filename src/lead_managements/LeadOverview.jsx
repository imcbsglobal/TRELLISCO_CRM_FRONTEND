import { Fragment, useMemo, useRef, useState } from "react";
import { fmtDateTime, leadService, list, useLoad, useStatusRegistry } from "./leadService";
import {
  ACTIVITY_MENU, ACTIVITY_TYPE, hasKind, LOST_REASON, opts, PRIORITY, PRIORITY_COLOR, SOURCE, SOURCE_COLOR,
  ink, STATUS, STATUS_COLOR, STATUS_KIND,
} from "./leadConstants";
import { ErrorState, FormModal, LoadingState, Modal, StatusBadge } from "./leadParts";
import { ActivityBar, Icon, LabelCell, TextCell } from "./boardCells";
import WhatsAppPanel from "./WhatsAppPanel";

const META = Object.fromEntries(ACTIVITY_MENU.map(([type, , icon, color]) => [type, { icon, color }]));
const initials = (n = "") => n.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
const money = (v) => (v === "" || v == null ? "" : Number(v).toLocaleString());
const monthOf = (d) => (d ? new Date(d).toLocaleDateString(undefined, { month: "short", year: "numeric" }) : "");
const localNow = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

// Flying banknotes and dollar signs, shown when a lead is confirmed. Some drop from the top, some fly up from the bottom.
const isConfirmed = (st) => st?.kind === "WON" || String(st?.label || "").trim().toLowerCase() === "confirmed";
function DollarRain() {
  const bits = useMemo(() => Array.from({ length: 56 }, (_, n) => ({
    note: n % 3 !== 0, up: n % 2 === 0, left: Math.random() * 100, delay: Math.random() * 1.4, dur: 2.4 + Math.random() * 1.8,
    size: 22 + Math.random() * 26, dx: Math.round(Math.random() * 240 - 120), rot: Math.round(Math.random() * 600 - 300),
  })), []);
  return (
    <div className="dt-rain" aria-hidden="true">
      {bits.map((b, n) => (
        <span key={n} className={b.up ? "up" : "down"}
          style={{ left: `${b.left}%`, fontSize: b.size, animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s`, "--dx": `${b.dx}px`, "--rot": `${b.rot}deg` }}>
          {b.note ? "💵" : "$"}
        </span>
      ))}
    </div>
  );
}

// ---- status path ----
// Like monday's lead pipeline: one step per working status the organization created (in the order it created them), then a
// final "Closed" step. The statuses that end a lead (Won / Lost, or one named Qualified / Unqualified) are not steps: they are
// the two buttons at the top right, and the Closed step turns green or red once the lead has ended one way or the other.
const norm = (v) => String(v || "").trim().toLowerCase();
// "WON" | "LOST" for a status that ends the lead, "" for a working status.
function closingOf(key) {
  const kind = STATUS_KIND[key];
  if (kind === "WON" || kind === "LOST") return kind;
  const n = norm(STATUS[key]);
  return n === "qualified" ? "WON" : n === "unqualified" ? "LOST" : "";
}

// `reach(key)` says whether the person may move to a step; clicking calls onPick(key). Clicking Closed calls onClosed().
function StatusPath({ l, reach, onPick, onClosed, canClose, busy }) {
  const steps = Object.keys(STATUS).filter((k) => !closingOf(k));
  if (!steps.length) return null;
  const end = closingOf(l.status) || (l.is_terminal ? "WON" : "");
  const at = end ? steps.length : steps.indexOf(l.status);
  const color = end ? "#00854d" : STATUS_COLOR[l.status] || "#00854d";
  const items = [...steps.map((key) => ({ key, label: STATUS[key] })), { key: "__closed", label: "Closed" }];
  return (
    <ol className="sp-path" aria-label="Lead status">
      {items.map(({ key, label }, i) => {
        const isClosed = i === steps.length;
        const current = isClosed ? !!end : i === at;
        const go = !busy && !current && !end && (isClosed ? canClose : reach(key));
        const bg = isClosed ? (end === "LOST" ? "#e2445c" : end ? "#00854d" : "#c5c7d4") : i <= at ? color : "#c5c7d4";
        const fg = isClosed ? "#fff" : i <= at ? ink(color) : "#fff";
        return (
          <li key={key}>
            <button type="button" className={`sp-step${i ? " mid" : ""}${current ? " cur" : ""}`}
              style={{ background: bg, color: fg, textTransform: "uppercase" }}
              disabled={!go} aria-current={current ? "step" : undefined}
              title={go ? (isClosed ? "Close this lead as qualified" : `Set status to ${label}`) : undefined}
              onClick={() => (isClosed ? onClosed() : onPick(key))}>{label}</button>
          </li>
        );
      })}
    </ol>
  );
}


// The lead's working view (stage path, activity feed, editable fields). Shown on the lead page and in the
// side panel that opens from the board's timeline bar. `onChange` tells the parent that something was saved.
export default function LeadOverview({ id, perms, onChange = () => {} }) {
  useStatusRegistry();   // so the Status field shows the organization's own statuses
  const { data: l, error, loading, reload } = useLoad(() => leadService.get(id), [id]);
  const [modal, setModal] = useState(null); // { type, fid?, initial? }
  const [msg, setMsg] = useState("");
  const [fail, setFail] = useState("");
  const [busy, setBusy] = useState(false);
  const [rev, setRev] = useState(0);
  const [typeFilter, setTypeFilter] = useState("");
  const [q, setQ] = useState("");
  const [searching, setSearching] = useState(false);
  const [rain, setRain] = useState(0);   // bumps each time a lead is qualified (flying dollars)
  const rainTimer = useRef(null);
  const acts = useLoad(() => leadService.activities(id), [id, rev]);
  const activities = list(acts.data);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return activities.filter((a) => (!typeFilter || a.activity_type === typeFilter)
      && (!needle || [a.notes, a.outcome, a.performed_by_name, ACTIVITY_TYPE[a.activity_type]].join(" ").toLowerCase().includes(needle)));
  }, [activities, typeFilter, q]);

  if (loading && !l) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const has = (code) => !!perms[code];
  const can = (a) => has(`lead_management.${a}`);
  const canActivity = has("activity_management.create") || can("edit");
  const canFollowUp = has("followup_management.create") || can("edit");
  const canComplete = has("followup_management.edit") || can("edit");
  const done = (ok) => { setModal(null); setMsg(ok); setFail(""); reload(); setRev((r) => r + 1); onChange(); };
  const form = (fn, ok) => async (body) => { await fn(body); done(ok); };
  const save = async (key, value) => {
    try { await leadService.update(id, { [key]: value }); setFail(""); reload(); onChange(); } catch (e) { setFail(e.message); }
  };

  const terminal = l.is_terminal;   // converted or lost
  const celebrate = () => { setRain((n) => n + 1); clearTimeout(rainTimer.current); rainTimer.current = setTimeout(() => setRain(0), 4500); };
  const kind = STATUS_KIND[l.status];
  const next = l.allowed_next_statuses || [];
  const canConvert = !!l.can_convert && !terminal && hasKind("WON") && kind !== "HOLD";   // l.can_convert: approvers, and editors when allowed
  const canLose = can("edit") && !terminal && hasKind("LOST");

  const closed = terminal || !!closingOf(l.status);   // qualified / unqualified: converted or lost, or one of those statuses
  const canReopen = closed && (terminal ? !!l.can_reopen : can("edit"));   // l.can_reopen: approvers, editors and the lead's own owner
  // Reopen: back to the status the lead had before it was closed (Contacted, say). No confirmation.
  async function reopen() {
    setBusy(true); setFail(""); setMsg("");
    try {
      if (terminal) await leadService.reopen(id, { note: "Reopened" });   // converted / lost: the API restores the previous status
      else {
        const rows = list(await leadService.statusHistory(id));          // newest first
        const working = (key) => !!key && !!STATUS[key] && !closingOf(key) && next.includes(key);
        const target = rows.map((h) => h.previous_status).find(working) || Object.keys(STATUS).find(working);
        if (!target) throw new Error("There is no earlier status to go back to.");
        await leadService.changeStatus(id, { status: target, note: "Reopened" });
      }
      done("Lead reopened.");
    } catch (e) { setFail(e.message); } finally { setBusy(false); }
  }

  const stepReach = (key) => can("edit") && !terminal && !closingOf(l.status) && next.includes(key);   // only the statuses this lead may move to

  // The two ways a lead ends: the Won status (Qualified) and the Lost status (Unqualified).
  const wonKey = Object.keys(STATUS).find((k) => closingOf(k) === "WON");
  const lostKey = Object.keys(STATUS).find((k) => closingOf(k) === "LOST");
  const canFinish = (key) => !!key && !terminal && !busy && !closingOf(l.status)
    && (STATUS_KIND[key] === "WON" ? canConvert : STATUS_KIND[key] === "LOST" ? canLose : can("edit") && next.includes(key));
  const finish = (key) => (STATUS_KIND[key] === "LOST"
    ? setModal({ type: "lost" })                                   // Lost asks for a reason
    : pickStage({ key, kind: STATUS_KIND[key], label: STATUS[key] }));   // Won opens the convert dialog
  const finishBtn = (key, won) => key && (
    <button key={key} type="button" className="cd-btn sm" disabled={!canFinish(key)} onClick={() => finish(key)}
      style={{ background: won ? "#00854d" : "#e2445c", borderColor: won ? "#00854d" : "#e2445c", color: "#fff" }}>{STATUS[key]}</button>
  );

  // Qualified: no confirmation. The dialog only appears when the API finds an existing customer to link (409).
  async function quickConvert() {
    setBusy(true);
    try { await leadService.convert(id, {}); done("Lead qualified."); celebrate(); }
    catch (x) {
      if (x.status === 409 && x.data?.customers) setModal({ type: "convert", matches: x.data.customers });
      else setFail(x.message);
    } finally { setBusy(false); }
  }

  async function pickStage(s) {
    if (s.kind === "WON") return canConvert ? quickConvert() : setFail("Converting a lead needs the convert permission and a lead that is not on hold.");
    if (s.kind === "HOLD") return setModal({ type: "status", initial: { status: s.key } });
    setBusy(true);
    try {
      await leadService.changeStatus(id, { status: s.key });
      const win = isConfirmed(s) || closingOf(s.key) === "WON";   // Qualified, whatever it is called or typed
      done(win ? (closingOf(s.key) === "WON" ? "Lead qualified." : "Lead confirmed.") : "Status updated.");
      if (win) celebrate();
    } catch (e) { setFail(e.message); } finally { setBusy(false); }
  }

  const chip = (label, v) => <span key={label} className="dt-chip" title={label}>{v || "N/A"}</span>;
  const rowsByMonth = [];
  shown.forEach((a) => {
    const m = monthOf(a.is_follow_up && !a.completed_at ? a.due_at : a.activity_at || a.due_at);
    if (rowsByMonth[rowsByMonth.length - 1]?.m !== m) rowsByMonth.push({ m, items: [] });
    rowsByMonth[rowsByMonth.length - 1].items.push(a);
  });
  const field = (label, node) => <div className="dt-field"><span className="dt-label">{label}</span>{node}</div>;
  const text = (label, key, extra = {}) => field(label, <div className="dt-box"><TextCell value={l[key]} disabled={!can("edit")} onSave={(v) => save(key, v)} {...extra} /></div>);

  return (
    <>
      {rain > 0 && <DollarRain key={rain} />}
      {msg && <div className="cd-msg ok" role="status"><span>{msg}</span></div>}
      {fail && <ErrorState message={fail} />}
          <section className="dt-path">
            <div className="dt-path-top">
              <div className="dt-chips">
                {chip("Priority", PRIORITY[l.priority])}{chip("Temperature", l.temperature)}{chip("Potential", l.potential)}
              </div>
              <div className="dt-path-actions">
                {canReopen && <button type="button" className="cd-btn ghost sm" disabled={busy} onClick={reopen}>{busy ? "Reopening…" : "Reopen lead"}</button>}
                {!closed && <>{finishBtn(wonKey, true)}{finishBtn(lostKey, false)}</>}
              </div>
            </div>
            <StatusPath l={l} reach={stepReach} onPick={(key) => pickStage({ key, kind: STATUS_KIND[key], label: STATUS[key] })}
              onClosed={() => finish(wonKey)} canClose={canFinish(wonKey)} busy={busy} />
          </section>

          <div className="dt-cols">
            <section className="dt-main">
              <div className="dt-tools">
                {l.email ? <a className="cd-btn sm" href={`mailto:${l.email}`}>New email</a> : <button type="button" className="cd-btn sm" disabled>New email</button>}
                {l.phone ? <a className="cd-btn ghost sm" href={`tel:${l.phone}`}>Call</a> : <button type="button" className="cd-btn ghost sm" disabled>Call</button>}
                <button type="button" className="cd-btn sm wa-btn" disabled={!l.phone} onClick={() => setModal({ type: "whatsapp" })}>WhatsApp</button>
                {canActivity && <button type="button" className="dt-tool" onClick={() => setModal({ type: "activity" })}>+ Add activity</button>}
                {canFollowUp && !terminal && <button type="button" className="dt-tool" onClick={() => setModal({ type: "followup" })}>Schedule follow-up</button>}
                <span className="dt-grow" />
                <StatusBadge status={l.status} />
                <select className="cd-sel dt-filter" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="Filter by activity type">
                  <option value="">All activities</option>
                  {opts(ACTIVITY_TYPE).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                {searching
                  ? <input autoFocus className="cd-in dt-search" placeholder="Search activities" value={q} onChange={(e) => setQ(e.target.value)}
                      onBlur={() => !q && setSearching(false)} onKeyDown={(e) => e.key === "Escape" && (setQ(""), setSearching(false))} />
                  : <button type="button" className="dt-tool" onClick={() => setSearching(true)}><Icon name="search" size={16} /> Search</button>}
              </div>

              <div className="dt-feed">
                {acts.loading && !acts.data && <LoadingState />}
                {acts.error && <ErrorState message={acts.error} onRetry={acts.reload} />}
                <ol className="ap-list">
                  {rowsByMonth.map((g) => (
                    <Fragment key={g.m}>
                      <li className="dt-month"><span>{g.m}</span></li>
                      {g.items.map((a) => {
                        const m = META[a.activity_type] || META.OTHER;
                        const pending = a.is_follow_up && !a.completed_at;
                        return (
                          <li key={a.id}>
                            <div className="ap-row">
                              <span className="ap-ic" style={{ background: m.color }}><Icon name={m.icon} size={16} /></span>
                              <span className="ap-type">
                                {ACTIVITY_TYPE[a.activity_type] || a.activity_type}
                                {a.is_follow_up && <em className={`ap-tag${a.is_overdue ? " late" : ""}`}>{pending ? (a.is_overdue ? "Overdue follow-up" : "Follow-up") : "Follow-up done"}</em>}
                              </span>
                              <time>{fmtDateTime(pending ? a.due_at : a.activity_at || a.due_at)}</time>
                            </div>
                            <div className="ap-card">
                              <div className="ap-who">
                                <span className="ap-av">{initials(a.performed_by_name)}</span>
                                <strong>{a.performed_by_name || "Someone"}</strong>
                                {a.assigned_to_name && <span className="cd-sub">→ {a.assigned_to_name}</span>}
                              </div>
                              {a.notes && <p>{a.notes}</p>}
                              {a.outcome && <p className="ap-out"><strong>Outcome:</strong> {a.outcome}</p>}
                              {a.completed_at && <p className="ap-out">Done {fmtDateTime(a.completed_at)}</p>}
                              {canComplete && pending && (
                                <button type="button" className="cd-btn ghost sm" style={{ marginTop: 8 }} onClick={() => setModal({ type: "complete", fid: a.id })}>Mark done</button>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </Fragment>
                  ))}
                  {acts.data && !shown.length && (
                    <li><div className="ap-card cd-sub">{activities.length ? "No activity matches your filter." : "No activity yet. Log a call or schedule a follow-up."}</div></li>
                  )}
                  <li>
                    <div className="ap-row">
                      <span className="ap-ic" style={{ background: "#0d7a86" }}><Icon name="item" size={16} /></span>
                      <span className="ap-type">Item created</span>
                      <time>{fmtDateTime(l.created_at)}</time>
                    </div>
                    <div className="ap-card"><strong>{l.created_by_name || "Someone"}</strong> added {l.name}</div>
                  </li>
                </ol>
              </div>
            </section>

            <aside className="dt-side" aria-label="Lead fields">
              {text("Name", "name")}
              {field("Activities timeline", <div className="dt-box"><ActivityBar count={l.activity_count ?? l.activities_count} marks={l.recent_activities}
                types={canActivity ? ACTIVITY_MENU : undefined} onPick={(type) => setModal({ type: "activity", initial: { activity_type: type } })} /></div>)}
              {field("Status", <LabelCell value={l.status} labels={STATUS} colors={STATUS_COLOR} allowed={next} disabled={!can("edit") || terminal}
                onPick={(key) => pickStage({ key, kind: STATUS_KIND[key], label: STATUS[key] })} />)}
              {text("Company", "company_name")}
              {text("Title", "designation")}
              {text("Email", "email", { type: "email", tone: "link" })}
              {text("Phone", "phone", { type: "tel" })}
              {field("Lead source", <div className="lb-fixed" style={{ background: SOURCE_COLOR[l.source] || "#c4c4c4" }}>{SOURCE[l.source] || l.source}</div>)}
              {field("Last interaction", <div className="dt-box"><div className="lb-cell">{fmtDateTime(l.last_activity_at || l.last_interaction_at) || ""}</div></div>)}
              {field("Owner", <div className="dt-box"><div className="lb-cell">{l.assigned_employee_name || (l.is_unassigned ? "Unassigned" : "")}</div></div>)}
              {field("Priority", <LabelCell value={l.priority} labels={PRIORITY} colors={PRIORITY_COLOR} disabled={!can("edit")} onPick={(v) => save("priority", v)} />)}
              {text("Estimated deal", "expected_value", { type: "number", display: money })}
              {text("Service interested", "product_or_service_interest")}
              {field("Next follow-up", <div className="dt-box"><div className="lb-cell">{fmtDateTime(l.next_follow_up_at) || ""}</div></div>)}
              {field("Project", <div className="dt-box"><div className="lb-cell">{l.project_name || ""}</div></div>)}
              {field("Team", <div className="dt-box"><div className="lb-cell">{l.team_name || ""}</div></div>)}
              {text("Notes", "remarks")}
            </aside>
          </div>

      {modal?.type === "status" && (
        <FormModal title="Change status" submitLabel="Update status" onClose={() => setModal(null)} initial={modal.initial}
          fields={[{ name: "status", label: "New status", type: "select", required: true, options: next.map((s) => ({ value: s, label: STATUS[s] || s })) },
                   { name: "note", label: "Note (required for an on-hold status)", type: "textarea" }]}
          onSubmit={form((b) => leadService.changeStatus(id, b), "Status updated.")} />
      )}
      {modal?.type === "lost" && (
        <FormModal title="Mark lead as lost" submitLabel="Mark lost" onClose={() => setModal(null)}
          fields={[{ name: "reason", label: "Reason", type: "select", required: true, options: opts(LOST_REASON) },
                   { name: "notes", label: "Notes (required for Other)", type: "textarea" }]}
          onSubmit={form((b) => leadService.markLost(id, b), "Lead marked as lost.")} />
      )}
      {modal?.type === "followup" && (
        <FormModal title="Schedule follow-up" submitLabel="Schedule" onClose={() => setModal(null)}
          fields={[{ name: "due_at", label: "Due", type: "datetime-local", required: true },
                   { name: "activity_type", label: "Type", type: "select", options: opts(ACTIVITY_TYPE) },
                   { name: "notes", label: "Notes", type: "textarea" }]}
          onSubmit={form((b) => leadService.addFollowUp(id, b), "Follow-up scheduled.")} />
      )}
      {modal?.type === "activity" && (
        <FormModal key={modal.initial?.activity_type || "activity"} title={modal.title || "Log activity"} submitLabel="Save activity" onClose={() => setModal(null)}
          initial={{ activity_type: "CALL", activity_at: localNow(), ...(modal.initial || {}) }}
          fields={[{ name: "activity_type", label: "Type", type: "select", required: true, options: opts(ACTIVITY_TYPE) },
                   { name: "activity_at", label: "Date and time", type: "datetime-local", required: true },
                   { name: "notes", label: "Notes", type: "textarea" },
                   { name: "outcome", label: "Outcome" },
                   ...(can("edit") && !terminal && next.length
                     ? [{ name: "status", label: `Update status (now ${STATUS[l.status] || "none"})`, type: "select",
                          options: next.map((s) => ({ value: s, label: STATUS[s] || s })) }] : []),
                   { name: "next_follow_up_at", label: "Next follow-up", type: "datetime-local" }]}
          onSubmit={form((b) => leadService.addActivity(id, b), "Activity saved.")} />
      )}
      {modal?.type === "complete" && (
        <FormModal title="Complete follow-up" submitLabel="Mark done" onClose={() => setModal(null)}
          fields={[{ name: "outcome", label: "Outcome" }]}
          onSubmit={form((b) => leadService.completeFollowUp(id, modal.fid, b), "Follow-up completed.")} />
      )}
      {modal?.type === "whatsapp" && (
        <WhatsAppPanel lead={l} canSend={canActivity} onClose={() => setModal(null)} onSent={() => { setRev((r) => r + 1); onChange(); }} />
      )}
      {modal?.type === "convert" && (
        <ConvertModal id={id} initialMatches={modal.matches} onClose={() => setModal(null)} onDone={() => { done("Lead qualified and converted to customer."); celebrate(); }} />
      )}
    </>
  );
}

// Convert: the API answers 409 with the matching customers when the lead looks like an existing one.
// The person then links one of them or confirms that a new customer is wanted.
export function ConvertModal({ id, onClose, onDone, initialMatches = null }) {
  const [matches, setMatches] = useState(initialMatches);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function go(body = {}) {
    setBusy(true); setError("");
    try {
      await leadService.convert(id, body);
      onDone();
    } catch (x) {
      if (x.status === 409 && x.data?.customers) setMatches(x.data.customers);
      else setError(x.message);
      setBusy(false);
    }
  }

  return (
    <Modal title="Convert to customer" onClose={busy ? () => {} : onClose}>
      <div style={{ display: "grid", gap: 12 }}>
        {error && <ErrorState message={error} />}
        {!matches ? (
          <>
            <p>This creates or links a customer record. A lead can be converted only once.</p>
            <div className="cd-actions">
              <button type="button" className="cd-btn" disabled={busy} onClick={() => go()}>{busy ? "Converting…" : "Convert"}</button>
              <button type="button" className="cd-btn ghost" disabled={busy} onClick={onClose}>Cancel</button>
            </div>
          </>
        ) : (
          <>
            <p>Existing customers match this lead. Link one of them, or create a new customer anyway.</p>
            <ul className="cd-timeline">
              {matches.map((m) => (
                <li key={m.id}>
                  <strong>{m.name}</strong>
                  <small>{[m.phone, m.email].filter(Boolean).join(" · ")}</small>
                  <button type="button" className="cd-btn sm" style={{ marginTop: 6 }} disabled={busy}
                    onClick={() => go({ customer_id: m.id })}>Link this customer</button>
                </li>
              ))}
            </ul>
            <div className="cd-actions">
              <button type="button" className="cd-btn ghost" disabled={busy} onClick={() => go({ confirm_new: true })}>Create new customer anyway</button>
              <button type="button" className="cd-btn ghost" disabled={busy} onClick={onClose}>Cancel</button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}