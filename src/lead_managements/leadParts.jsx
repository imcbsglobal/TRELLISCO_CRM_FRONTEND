import { useState } from "react";
import { leadService, person, useLoad } from "./leadService";
import { hasKind, ink, KIND, PRIORITY, SOURCE, STATUS, STATUS_COLOR, STATUS_SWATCHES } from "./leadConstants";
import { ErrorState, Modal } from "../ceo_section/ui"; 
import LogoLoader from "../components/loder/LogoLoader";

// Everything the lead pages need from the shared dashboard UI kit.
export * from "../ceo_section/ui"; 

// Replaces the shared LoadingState (a local export wins over the `export *` above), so every lead page loads with the logo loader.
export const LoadingState = () => <LogoLoader />;

export const StatusBadge = ({ status }) => {
  const color = STATUS_COLOR[status] || "#c4c4c4";   // grey for a lead that has no status yet
  return <span className="cd-pill" style={{ background: color, color: ink(color) }}>{STATUS[status] || status || "No status"}</span>;
};
export const PriorityBadge = ({ priority }) => <span className={`cd-pill p-${priority}`}>{PRIORITY[priority] || priority}</span>;

// Local datetime-local value -> ISO string the API accepts.
const toIso = (v) => (v ? new Date(v).toISOString() : v);

// Generic modal form. fields: [{ name, label, type?: text|textarea|select|datetime-local|date, options?, required? }]
// onSubmit(values) may throw: the message is shown inside the modal. The parent closes it on success.
export function FormModal({ title, fields, initial = {}, submitLabel = "Save", onSubmit, onClose }) {
  const [v, setV] = useState(() => ({ ...Object.fromEntries(fields.map((f) => [f.name, ""])), ...initial }));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function go(e) {
    e.preventDefault();
    setBusy(true); setError("");
    const body = {};
    fields.forEach((f) => {
      if (v[f.name] === "" || v[f.name] == null) return;
      body[f.name] = f.type === "datetime-local" ? toIso(v[f.name]) : v[f.name];
    });
    try { await onSubmit(body); } catch (x) { setError(x.message); setBusy(false); }
  }

  return (
    <Modal title={title} onClose={busy ? () => {} : onClose}>
      <form onSubmit={go} style={{ display: "grid", gap: 12 }}>
        {error && <ErrorState message={error} />}
        {fields.map((f) => (
          <label key={f.name}>{f.label}{f.required ? " *" : ""}
            {f.type === "textarea" ? (
              <textarea className="cd-in" rows={3} style={{ padding: 8 }} value={v[f.name]} required={f.required}
                onChange={(e) => setV({ ...v, [f.name]: e.target.value })} />
            ) : f.type === "select" ? (
              <select className="cd-sel" value={v[f.name]} required={f.required} onChange={(e) => setV({ ...v, [f.name]: e.target.value })}>
                <option value="">Select…</option>
                {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            ) : (
              <input className="cd-in" type={f.type || "text"} value={v[f.name]} required={f.required}
                onChange={(e) => setV({ ...v, [f.name]: e.target.value })} />
            )}
          </label>
        ))}
        <div className="cd-actions">
          <button className="cd-btn" disabled={busy}>{busy ? "Saving…" : submitLabel}</button>
          <button type="button" className="cd-btn ghost" onClick={onClose} disabled={busy}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

// Assign (one or many leads) or transfer (one lead). Team and/or employee; the employee list follows the team.
export function AssignModal({ ids, transfer = false, onClose, onDone }) {
  const [team, setTeam] = useState("");
  const [employee, setEmployee] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const teams = useLoad(() => leadService.teams(), []);
  const people = useLoad(() => leadService.people(team), [team]);

  const teamRows = (Array.isArray(teams.data) ? teams.data : teams.data?.results || []).filter((t) => t.status !== "INACTIVE");
  const peopleRows = (people.data || []).map(person);

  async function go(e) {
    e.preventDefault();
    if (!team && !employee) return setError("Choose a team, an employee, or both.");
    setBusy(true); setError("");
    const target = { ...(team && { team }), ...(employee && { employee }) };
    try {
      if (transfer) await leadService.transfer(ids[0], { ...target, reason: text });
      else await leadService.assign({ lead_ids: ids, ...target, note: text });
      onDone(transfer ? "Lead transferred." : `${ids.length} lead(s) assigned.`);
    } catch (x) { setError(x.message); setBusy(false); }
  }

  return (
    <Modal title={transfer ? "Transfer lead" : `Assign ${ids.length} lead(s)`} onClose={busy ? () => {} : onClose}>
      <form onSubmit={go} style={{ display: "grid", gap: 12 }}>
        {error && <ErrorState message={error} />}
        <label>Team
          <select className="cd-sel" value={team} onChange={(e) => { setTeam(e.target.value); setEmployee(""); }}>
            <option value="">No team</option>
            {teamRows.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
        <label>Employee
          <select className="cd-sel" value={employee} onChange={(e) => setEmployee(e.target.value)}>
            <option value="">{people.loading ? "Loading…" : "No employee"}</option>
            {peopleRows.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          {team && !people.loading && !peopleRows.length && (
            <span className="cd-sub">This team has no members or leader yet. Add some under Team Management.</span>
          )}
        </label>
        <label>{transfer ? "Reason *" : "Note"}
          <input className="cd-in" value={text} required={transfer} onChange={(e) => setText(e.target.value)} />
        </label>
        <div className="cd-actions">
          <button className="cd-btn" disabled={busy}>{busy ? "Saving…" : transfer ? "Transfer" : "Assign"}</button>
          <button type="button" className="cd-btn ghost" onClick={onClose} disabled={busy}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

const KIND_HINT = {
  OPEN: "A new lead that is not being worked yet. New leads start in the default Open status.",
  PROG: "A lead being worked: contacted, demo done, proposal sent... Works like Open.",
  WON: "Qualified: what a lead becomes when you convert it to a customer. You can have one.",
  LOST: "What a lead becomes when you mark it lost. You can have one.",
  HOLD: "Paused. It needs a reason, and the lead can only go back to where it was.",
};

// Add a status: a name, a colour (a swatch, or any colour from the picker) and a type.
export function AddStatusModal({ onClose, onDone, title = "New group of leads", submitLabel = "Create group" }) {
  const [label, setLabel] = useState("");
  const [color, setColor] = useState(STATUS_SWATCHES[12]);
  const [kind, setKind] = useState("OPEN");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function go(e) {
    e.preventDefault();
    if (!label.trim()) return setError("Enter a name for the status.");
    setBusy(true); setError("");
    try { onDone(await leadService.addStatus({ label: label.trim(), color, kind })); } catch (x) { setError(x.message); setBusy(false); }
  }

  return (
    <Modal title={title} onClose={busy ? () => {} : onClose}>
      <form onSubmit={go} style={{ display: "grid", gap: 14 }}>
        {error && <ErrorState message={error} />}
        <label>Group name (a lead status)
          <input className="cd-in" autoFocus maxLength={40} value={label} placeholder="e.g. Site visit done"
            onChange={(e) => setLabel(e.target.value)} />
        </label>
        <label>Type
          <select className="cd-sel" value={kind} onChange={(e) => setKind(e.target.value)}>
            {Object.entries(KIND).map(([v, l]) => (
              <option key={v} value={v} disabled={(v === "WON" || v === "LOST") && hasKind(v)}>{l}</option>
            ))}
          </select>
          <span className="cd-sub">{KIND_HINT[kind]}</span>
        </label>
        <div style={{ display: "grid", gap: 8 }}>
          <span>Colour</span>
          <div className="lb-swatches" role="radiogroup" aria-label="Status colour">
            {STATUS_SWATCHES.map((c) => (
              <button type="button" key={c} role="radio" aria-checked={c === color} aria-label={c}
                className={`lb-swatch${c === color ? " on" : ""}`} style={{ background: c }} onClick={() => setColor(c)} />
            ))}
            <label className="lb-swatch lb-swatch-custom" title="Pick any colour" style={{ background: color }}>
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="Custom colour" />
            </label>
          </div>
        </div>
        <div className="lb-preview" style={{ background: color, color: ink(color) }}>{label.trim() || "Preview"}</div>
        <div className="cd-actions">
          <button className="cd-btn" disabled={busy}>{busy ? "Saving…" : submitLabel}</button>
          <button type="button" className="cd-btn ghost" onClick={onClose} disabled={busy}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

// Rename, recolour, retype, choose the default (where new leads start) or delete the organization's statuses.
// A status that leads still use asks where those leads should go before it is deleted.
export function ManageStatusesModal({ statuses, onClose, onAdd, onChanged }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [moving, setMoving] = useState(null);   // { row, count }
  const [target, setTarget] = useState("");
  const [retyping, setRetyping] = useState(null);   // { row, kind, count }: leads are in a status that is becoming Qualified / Lost
  const [moveTo, setMoveTo] = useState("");
  const targets = statuses.filter((s) => s.id !== moving?.row.id && s.kind !== "WON" && s.kind !== "LOST");
  const retypeTargets = statuses.filter((s) => s.id !== retyping?.row.id && s.kind !== "WON" && s.kind !== "LOST");

  async function change(s, body) {
    setBusy(true); setError("");
    try { await leadService.updateStatus(s.id, body); setRetyping(null); onChanged(); }
    catch (x) {
      if (x.status === 409 && x.data?.code === "kind_in_use") { setRetyping({ row: s, kind: body.kind, count: Number(x.data.lead_count) }); setMoveTo(""); }
      else setError(x.message);
    }
    setBusy(false);
  }
  async function remove(s, moveTo) {
    setBusy(true); setError("");
    try { await leadService.deleteStatus(s.id, moveTo); setMoving(null); onChanged(); }
    catch (x) {
      if (x.status === 409 && x.data?.code === "status_in_use") { setMoving({ row: s, count: Number(x.data.lead_count) }); setTarget(""); }
      else setError(x.message);
    }
    setBusy(false);
  }

  return (
    <Modal title="Manage statuses" onClose={onClose}>
      <div className="ms">
        {error && <ErrorState message={error} />}
        {!statuses.length && <p className="cd-sub">No statuses yet. Add the ones you work with.</p>}
        {statuses.map((s) => (
          <div key={`${s.id}-${s.label}-${s.color}`} className="ms-row">
            <input type="color" className="ms-color" defaultValue={s.color} disabled={busy} aria-label={`Colour of ${s.label}`}
              onBlur={(e) => e.target.value.toLowerCase() !== s.color && change(s, { color: e.target.value })} />
            <input className="cd-in ms-name" defaultValue={s.label} maxLength={40} disabled={busy} aria-label="Status name"
              onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== s.label) change(s, { label: v }); else e.target.value = s.label; }} />
            <select className="cd-sel ms-kind" value={s.kind} disabled={busy} aria-label={`Type of ${s.label}`}
              onChange={(e) => change(s, { kind: e.target.value })}>
              {Object.entries(KIND).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <label className="ms-def" title="New leads start in the default status">
              <input type="radio" name="default-status" className="cd-check" checked={s.is_default}
                disabled={busy || s.kind !== "OPEN"} onChange={() => change(s, { is_default: true })} />Default
            </label>
            <button type="button" className="cd-btn ghost sm ms-del" disabled={busy} onClick={() => remove(s)}>Delete</button>
          </div>
        ))}
        {retyping && (
          <div className="cd-dup" role="alert">
            <strong>{retyping.count} lead(s) are in “{retyping.row.label}”.</strong>
            <p style={{ margin: "6px 0" }}>
              {retyping.kind === "WON"
                ? "Qualified means converted to a customer. Convert them (a customer is created, or an existing match is linked), or move them to another status first."
                : "Lost means the lead is closed. Mark them lost (reason: Other), or move them to another status first."}
            </p>
            <div className="cd-actions">
              <button type="button" className="cd-btn sm" disabled={busy} onClick={() => change(retyping.row, { kind: retyping.kind, leads: "close" })}>
                {retyping.kind === "WON" ? `Convert ${retyping.count} lead(s)` : `Mark ${retyping.count} lead(s) lost`}
              </button>
              <button type="button" className="cd-btn ghost sm" onClick={() => setRetyping(null)}>Cancel</button>
            </div>
            {retypeTargets.length > 0 && (
              <label style={{ display: "block", marginTop: 8 }}>Or move them to
                <select className="cd-sel" value={moveTo} onChange={(e) => setMoveTo(e.target.value)}>
                  <option value="">Select…</option>
                  {retypeTargets.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
                <button type="button" className="cd-btn ghost sm" style={{ marginTop: 6 }} disabled={busy || !moveTo}
                  onClick={() => change(retyping.row, { kind: retyping.kind, move_to: Number(moveTo) })}>Move and change type</button>
              </label>
            )}
          </div>
        )}
        {moving && (
          <div className="cd-dup" role="alert">
            <strong>{moving.count} lead(s) still use “{moving.row.label}”.</strong>
            {targets.length ? (
              <>
                <label>Move them to
                  <select className="cd-sel" value={target} onChange={(e) => setTarget(e.target.value)}>
                    <option value="">Select…</option>
                    {targets.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </select>
                </label>
                <div className="cd-actions" style={{ marginTop: 8 }}>
                  <button type="button" className="cd-btn sm" disabled={busy || !target} onClick={() => remove(moving.row, target)}>Move and delete</button>
                  <button type="button" className="cd-btn ghost sm" onClick={() => setMoving(null)}>Cancel</button>
                </div>
              </>
            ) : <span> Add another Open status first, then delete this one.</span>}
          </div>
        )}
        <div className="cd-actions ms-foot">
          <button type="button" className="cd-btn" onClick={onAdd}>+ Add status</button>
          <button type="button" className="cd-btn ghost" onClick={onClose}>Close</button>
        </div>
      </div>
    </Modal>
  );
}

// Add a lead type (a lead source): a name and a colour (a swatch, or any colour from the picker).
// onDone(row) gets the saved lead type ({ id, key, label, color }).
export function AddSourceModal({ onClose, onDone, title = "Add lead type", fieldLabel = "Lead type", placeholder = "e.g. Website, Exhibition, Cold call", submitLabel = "Save" }) {
  const [label, setLabel] = useState("");
  const [color, setColor] = useState(STATUS_SWATCHES[10]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function go(e) {
    e.preventDefault();
    if (!label.trim()) return setError("Enter a name for the lead type.");
    setBusy(true); setError("");
    try { await onDone(await leadService.addSource({ label: label.trim(), color })); } catch (x) { setError(x.message); setBusy(false); }
  }

  return (
    <Modal title={title} onClose={busy ? () => {} : onClose}>
      <form onSubmit={go} style={{ display: "grid", gap: 14 }}>
        {error && <ErrorState message={error} />}
        <label>{fieldLabel}
          <input className="cd-in" autoFocus maxLength={40} value={label} placeholder={placeholder}
            onChange={(e) => setLabel(e.target.value)} />
        </label>
        <div style={{ display: "grid", gap: 8 }}>
          <span>Colour</span>
          <div className="lb-swatches" role="radiogroup" aria-label="Lead type colour">
            {STATUS_SWATCHES.map((c) => (
              <button type="button" key={c} role="radio" aria-checked={c === color} aria-label={c}
                className={`lb-swatch${c === color ? " on" : ""}`} style={{ background: c }} onClick={() => setColor(c)} />
            ))}
            <label className="lb-swatch lb-swatch-custom" title="Pick any colour" style={{ background: color }}>
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="Custom colour" />
            </label>
          </div>
        </div>
        <div className="lb-preview" style={{ background: color, color: ink(color) }}>{label.trim() || "Preview"}</div>
        <div className="cd-actions">
          <button className="cd-btn" disabled={busy}>{busy ? "Saving…" : submitLabel}</button>
          <button type="button" className="cd-btn ghost" onClick={onClose} disabled={busy}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

// Rename, recolour or delete the organization's own lead types. The built-in ones (Direct, Social Media, Referral)
// are fixed. A lead type that leads still use cannot be deleted: change those leads first.
export function ManageSourcesModal({ sources, onClose, onAdd, onChanged }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const grid = { display: "grid", gridTemplateColumns: "34px minmax(0,1fr) 80px", gap: 8, alignItems: "center" };

  async function run(fn) {
    setBusy(true); setError("");
    try { await fn(); onChanged(); } catch (x) { setError(x.message); }
    setBusy(false);
  }

  return (
    <Modal title="Edit lead types" onClose={onClose}>
      <div style={{ display: "grid", gap: 10, minWidth: "min(480px, 80vw)" }}>
        {error && <ErrorState message={error} />}
        <p className="cd-sub">Built-in: {["DIRECT", "SOCIAL_MEDIA", "REFERRAL"].map((k) => SOURCE[k]).join(", ")}. These cannot be changed.</p>
        {!sources.length && <p className="cd-sub">No lead types of your own yet. Add the ones you work with.</p>}
        {sources.map((s) => (
          <div key={`${s.id}-${s.label}-${s.color}`} style={grid}>
            <input type="color" defaultValue={s.color} disabled={busy} aria-label={`Colour of ${s.label}`}
              onBlur={(e) => e.target.value.toLowerCase() !== s.color && run(() => leadService.updateSource(s.id, { color: e.target.value }))} />
            <input className="cd-in" defaultValue={s.label} maxLength={40} disabled={busy} aria-label="Lead type name"
              onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== s.label) run(() => leadService.updateSource(s.id, { label: v })); else e.target.value = s.label; }} />
            <button type="button" className="cd-btn ghost sm" disabled={busy} onClick={() => run(() => leadService.deleteSource(s.id))}>Delete</button>
          </div>
        ))}
        <div className="cd-actions">
          <button type="button" className="cd-btn" onClick={onAdd}>+ Add lead type</button>
          <button type="button" className="cd-btn ghost" onClick={onClose}>Close</button>
        </div>
      </div>
    </Modal>
  );
}