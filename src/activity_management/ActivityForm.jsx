// Create-activity form. Used by the Create Activity page and, with `leadId`, by the lead details panel.
import { useEffect, useState } from "react";
import { activityApi } from "./activityService";
import { Feedback, Field, NextFollowUp, Select, emptyNext, nextPayload, people, splitLocal, toIso, useOptions, useSubmit } from "./activityUi";

const CREATE_STATUSES = ["PENDING", "IN_PROGRESS", "COMPLETED"]; // mirrors constants.CREATE_STATUSES

function LeadPicker({ value, onPick }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState([]);
  useEffect(() => {
    if (q.trim().length < 2) { setHits([]); return undefined; }
    let live = true;
    const t = setTimeout(() => activityApi.searchLeads(q.trim()).then((r) => live && setHits(r)).catch(() => live && setHits([])), 300);
    return () => { live = false; clearTimeout(t); };
  }, [q]);
  if (value) {
    return (
      <div className="am-chip"><span>{value.label}</span>
        <button type="button" className="cd-btn ghost sm" onClick={() => onPick(null)}>Change</button></div>
    );
  }
  return (
    <div className="am-picker">
      <input className="cd-in" placeholder="Search lead by name, phone or reference" value={q} onChange={(e) => setQ(e.target.value)} />
      {hits.length > 0 && (
        <ul>{hits.map((l) => (
          <li key={l.id}><button type="button" onClick={() => onPick({ id: l.id, label: `${l.lead_reference || ""} ${l.name}`.trim() })}>
            <strong>{l.name}</strong><small>{l.lead_reference} {l.phone}</small></button></li>
        ))}</ul>
      )}
    </div>
  );
}

function Inner({ o, leadId, defaultStatus, onSaved, onCancel }) {
  const [f, setF] = useState({
    title: "", activity_type: (o.activity_types.find((t) => t[0] === "CALL") || o.activity_types[0] || [""])[0],
    lead: null, assigned_to: o.me.id, priority: (o.priorities.find((p) => p[0] === "MEDIUM") || o.priorities[0] || [""])[0],
    status: defaultStatus, ...splitLocal(), description: "", outcome: "", next: emptyNext(),
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const { busy, error, run } = useSubmit(() => {
    const lead = leadId ?? f.lead?.id;
    if (!lead) throw new Error("Select a lead for this activity.");
    return activityApi.createActivity({
      lead, title: f.title, activity_type: f.activity_type, description: f.description, activity_at: toIso(f.date, f.time),
      priority: f.priority, status: f.status, outcome: f.outcome, next_follow_up: nextPayload(f.next),
      ...(o.can.assign && f.assigned_to ? { assigned_to: Number(f.assigned_to) } : {}),
    });
  }, onSaved);
  const statuses = o.activity_statuses.filter((s) => CREATE_STATUSES.includes(s[0]));
  return (
    <form onSubmit={run} className="cd-form">
      <Field label="Title" className="cd-span"><input className="cd-in" value={f.title} onChange={set("title")} maxLength={150} placeholder="Optional. Generated from the type and lead when blank" /></Field>
      <Field label="Activity type"><Select value={f.activity_type} onChange={set("activity_type")} options={o.activity_types} /></Field>
      {!leadId && <Field label="Lead"><LeadPicker value={f.lead} onPick={(lead) => setF({ ...f, lead })} /></Field>}
      <Field label="Employee">
        {o.can.assign
          ? <Select value={f.assigned_to} onChange={set("assigned_to")} options={people(o.assignable_employees)} placeholder="Me" />
          : <input className="cd-in" value={o.me.name} disabled />}
      </Field>
      <Field label="Date"><input type="date" className="cd-in" required value={f.date} onChange={set("date")} /></Field>
      <Field label="Time"><input type="time" className="cd-in" required value={f.time} onChange={set("time")} /></Field>
      <Field label="Priority"><Select value={f.priority} onChange={set("priority")} options={o.priorities} /></Field>
      <Field label="Status"><Select value={f.status} onChange={set("status")} options={statuses} /></Field>
      <Field label="Description" className="cd-span"><textarea className="cd-in" rows={3} value={f.description} onChange={set("description")} /></Field>
      <Field label={f.status === "COMPLETED" ? "Outcome (required when completed)" : "Outcome"} className="cd-span">
        <input className="cd-in" value={f.outcome} onChange={set("outcome")} required={f.status === "COMPLETED"} maxLength={150} />
      </Field>
      <NextFollowUp value={f.next} onChange={(next) => setF({ ...f, next })} />
      {error && <div className="cd-msg bad cd-span" role="alert">{error}</div>}
      <div className="cd-actions cd-span">
        <button type="submit" className="cd-btn" disabled={busy}>{busy ? "Saving…" : "Save activity"}</button>
        {onCancel && <button type="button" className="cd-btn ghost" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

export default function ActivityForm({ leadId, defaultStatus = "PENDING", onSaved, onCancel }) {
  const { data, loading, error, reload } = useOptions();
  if (loading || error) return <Feedback loading={loading} error={error} onRetry={reload} />;
  return <Inner o={data} leadId={leadId} defaultStatus={defaultStatus} onSaved={onSaved} onCancel={onCancel} />;
}