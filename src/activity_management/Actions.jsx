// Row actions and their modals, shared by every list, the dashboards and the lead panel.
import { useState } from "react";
import { Ban, CalendarClock, CheckCircle2, ClipboardCheck, Eye, Pencil, Phone, Play } from "lucide-react";
import { Modal } from "../ceo_section/ui";
import { activityApi, errorMessage } from "./activityService";
import { useDialer } from "./CallActions";
import {
  Badge, Feedback, Field, NextFollowUp, Select, Timeline, emptyNext, fmtDateTime, nextPayload, people,
  splitLocal, toIso, useAsync, useOptions, useSubmit,
} from "./activityUi";

const Body = ({ children }) => <div className="am-body am-wide">{children}</div>;

const Foot = ({ onClose, busy, error, label }) => (
  <>
    {error && <div className="cd-msg bad cd-span" role="alert">{error}</div>}
    <div className="cd-actions cd-span">
      <button type="submit" className="cd-btn" disabled={busy}>{busy ? "Saving…" : label}</button>
      <button type="button" className="cd-btn ghost" onClick={onClose}>Cancel</button>
    </div>
  </>
);

function CompleteModal({ kind, row, onClose, onDone }) {
  const [f, setF] = useState({ outcome: row.outcome || "", remarks: "", next: emptyNext() });
  const call = kind === "activity" ? activityApi.completeActivity : activityApi.completeFollowUp;
  const { busy, error, run } = useSubmit(
    () => call(row.id, { outcome: f.outcome, remarks: f.remarks, next_follow_up: nextPayload(f.next) }), onDone);
  return (
    <Modal title={`Complete ${row.reference}`} onClose={onClose}>
      <Body><form onSubmit={run} className="cd-form">
        <Field label="Outcome" className="cd-span"><input className="cd-in" required value={f.outcome} onChange={(e) => setF({ ...f, outcome: e.target.value })} placeholder="e.g. Interested, asked for a quote" /></Field>
        <Field label="Remarks" className="cd-span"><textarea className="cd-in" rows={3} value={f.remarks} onChange={(e) => setF({ ...f, remarks: e.target.value })} /></Field>
        <NextFollowUp value={f.next} onChange={(next) => setF({ ...f, next })} />
        <Foot onClose={onClose} busy={busy} error={error} label="Mark complete" />
      </form></Body>
    </Modal>
  );
}

function RescheduleModal({ row, onClose, onDone }) {
  const [f, setF] = useState({ ...splitLocal(row.due_at), reason: "" });
  const { busy, error, run } = useSubmit(
    () => activityApi.rescheduleFollowUp(row.id, { due_at: toIso(f.date, f.time), reason: f.reason }), onDone);
  return (
    <Modal title={`Reschedule ${row.reference}`} onClose={onClose}>
      <Body><form onSubmit={run} className="cd-form">
        <p className="cd-sub cd-span">Currently due {fmtDateTime(row.due_at)}. The previous time stays in the history.</p>
        <Field label="New date"><input type="date" className="cd-in" required value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="New time"><input type="time" className="cd-in" required value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></Field>
        <Field label={row.reschedule_requires_reason ? "Reason (required)" : "Reason"} className="cd-span">
          <input className="cd-in" required={row.reschedule_requires_reason} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} />
        </Field>
        <Foot onClose={onClose} busy={busy} error={error} label="Reschedule" />
      </form></Body>
    </Modal>
  );
}

function CancelModal({ kind, row, onClose, onDone }) {
  const [reason, setReason] = useState("");
  const isAct = kind === "activity";
  const { busy, error, run } = useSubmit(
    () => (isAct ? activityApi.cancelActivity : activityApi.cancelFollowUp)(row.id, reason), onDone);
  return (
    <Modal title={`Cancel ${row.reference}`} onClose={onClose}>
      <Body><form onSubmit={run} className="cd-form">
        <Field label="Reason" className="cd-span"><input className="cd-in" required value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <Foot onClose={onClose} busy={busy} error={error} label={isAct ? "Cancel activity" : "Cancel follow-up"} />
      </form></Body>
    </Modal>
  );
}

function EditModal({ kind, row, onClose, onDone }) {
  const { data: o } = useOptions();
  const isAct = kind === "activity";
  const [f, setF] = useState({
    title: row.title || "", type: isAct ? row.activity_type : row.follow_up_type, description: row.description || "",
    priority: row.priority, remarks: row.remarks || "", outcome: row.outcome || "", assigned_to: row.assigned_to ?? "",
    ...splitLocal(row.activity_at),
  });
  const [orig] = useState(() => splitLocal(row.activity_at));
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const assign = o?.can.assign && f.assigned_to ? { assigned_to: Number(f.assigned_to) } : {};
  // send the date/time only when the person changed it (the inputs drop seconds, which would log a false change)
  const when = f.date !== orig.date || f.time !== orig.time ? { activity_at: toIso(f.date, f.time) } : {};
  const { busy, error, run } = useSubmit(() => (isAct
    ? activityApi.updateActivity(row.id, { title: f.title, activity_type: f.type, description: f.description,
        ...when, priority: f.priority, outcome: f.outcome, remarks: f.remarks, ...assign })
    : activityApi.updateFollowUp(row.id, { follow_up_type: f.type, description: f.description, priority: f.priority,
        remarks: f.remarks, ...assign })), onDone);
  return (
    <Modal title={`Edit ${row.reference}`} onClose={onClose}>
      <Body><form onSubmit={run} className="cd-form">
        {isAct && <Field label="Title" className="cd-span"><input className="cd-in" value={f.title} onChange={set("title")} /></Field>}
        <Field label="Type"><Select value={f.type} onChange={set("type")} options={o?.activity_types} /></Field>
        <Field label="Priority"><Select value={f.priority} onChange={set("priority")} options={o?.priorities} /></Field>
        {isAct && <>
          <Field label="Date"><input type="date" className="cd-in" required value={f.date} onChange={set("date")} /></Field>
          <Field label="Time"><input type="time" className="cd-in" required value={f.time} onChange={set("time")} /></Field>
        </>}
        {o?.can.assign && <Field label="Assigned to" className="cd-span"><Select value={f.assigned_to} onChange={set("assigned_to")} placeholder="Unassigned" options={people(o.assignable_employees)} /></Field>}
        <Field label="Description" className="cd-span"><textarea className="cd-in" rows={3} value={f.description} onChange={set("description")} /></Field>
        {isAct && <Field label="Outcome" className="cd-span"><input className="cd-in" value={f.outcome} onChange={set("outcome")} /></Field>}
        <Field label="Remarks" className="cd-span"><textarea className="cd-in" rows={2} value={f.remarks} onChange={set("remarks")} /></Field>
        <Foot onClose={onClose} busy={busy} error={error} label="Save changes" />
      </form></Body>
    </Modal>
  );
}

// Create a follow-up (used from the lead details page).
export function ScheduleFollowUpModal({ leadId, activityId, onClose, onDone }) {
  const { data: o } = useOptions();
  const [f, setF] = useState({ ...splitLocal(new Date(Date.now() + 864e5).toISOString()), type: "CALL", priority: "MEDIUM", description: "", assigned_to: "" });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const { busy, error, run } = useSubmit(() => activityApi.createFollowUp({
    lead: leadId, due_at: toIso(f.date, f.time), follow_up_type: f.type, priority: f.priority, description: f.description,
    ...(activityId ? { activity: activityId } : {}),
    ...(o?.can.assign && f.assigned_to ? { assigned_to: Number(f.assigned_to) } : {}),
  }), onDone);
  return (
    <Modal title="Schedule follow-up" onClose={onClose}>
      <Body><form onSubmit={run} className="cd-form">
        <Field label="Date"><input type="date" className="cd-in" required value={f.date} onChange={set("date")} /></Field>
        <Field label="Time"><input type="time" className="cd-in" required value={f.time} onChange={set("time")} /></Field>
        <Field label="Type"><Select value={f.type} onChange={set("type")} options={o?.activity_types} /></Field>
        <Field label="Priority"><Select value={f.priority} onChange={set("priority")} options={o?.priorities} /></Field>
        {o?.can.assign && <Field label="Assigned to" className="cd-span"><Select value={f.assigned_to} onChange={set("assigned_to")} placeholder="Me" options={people(o.assignable_employees)} /></Field>}
        <Field label="Note" className="cd-span"><textarea className="cd-in" rows={3} value={f.description} onChange={set("description")} /></Field>
        <Foot onClose={onClose} busy={busy} error={error} label="Schedule" />
      </form></Body>
    </Modal>
  );
}

function DetailsModal({ kind, row, onClose }) {
  const isAct = kind === "activity";
  const hist = useAsync(() => (isAct
    ? activityApi.activityTimeline(row.id).then((items) => items.map((i) => ({
        key: `${i.kind}-${i.id}`, action: i.action, at: i.at, meta: `${i.reference} · ${i.by}`, reason: i.reason })))
    : activityApi.followUpHistoryOf(row.id).then((items) => items.map((h) => ({
        key: h.id, action: h.action, at: h.changed_at, meta: h.changed_by_name, reason: h.reason,
        note: h.new_due_at ? `${fmtDateTime(h.previous_due_at)} → ${fmtDateTime(h.new_due_at)}` : "" })))), [row.id]);
  const info = [
    ["Lead", `${row.lead_name} (${row.lead_reference})`], ["Type", row.type_label],
    [isAct ? "Date & time" : "Due", fmtDateTime(isAct ? row.activity_at : row.due_at)],
    ["Assigned to", row.assigned_to_name || "—"], ["Created by", row.created_by_name || "—"],
    ["Priority", <Badge value={row.priority} label={row.priority_label} />],
    ["Status", <Badge value={isAct ? row.status : row.display_status} label={isAct ? row.status_label : undefined} />],
    ["Outcome", row.outcome || "—"], ["Description", row.description || "—"], ["Remarks", row.remarks || "—"],
  ];
  return (
    <Modal title={`${row.reference} · ${row.title}`} onClose={onClose}>
      <Body>
        <dl className="am-dl">{info.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <h3 className="am-sub-h">History</h3>
        <Feedback loading={hist.loading} error={hist.error} empty={!hist.loading && !hist.error && !hist.data?.length && "No history yet."} onRetry={hist.reload} />
        {hist.data?.length > 0 && <Timeline items={hist.data} />}
        <div className="cd-actions"><button type="button" className="cd-btn ghost" onClick={onClose}>Close</button></div>
      </Body>
    </Modal>
  );
}

const MODALS = { complete: CompleteModal, reschedule: RescheduleModal, cancel: CancelModal, edit: EditModal, view: DetailsModal };

// const { renderActions, view, modal } = useRowActions("followup", reload, can)
// Put {renderActions(row)} in a table cell and {modal} anywhere in the page.
export function useRowActions(kind, reload, can = {}) {
  const [m, setM] = useState(null);
  const [toast, setToast] = useState("");
  const dialer = useDialer();
  const close = () => setM(null);
  const open = (mode) => (row) => setM({ mode, row });

  const start = async (row) => {
    try { await activityApi.startActivity(row.id); reload(); } catch (e) {
      setToast(errorMessage(e)); setTimeout(() => setToast(""), 4000);
    }
  };
  const btn = (Icon, title, onClick, tone = "") => (
    <button type="button" className={`am-ico ${tone}`} title={title} aria-label={title} onClick={(e) => { e.stopPropagation(); onClick(); }}><Icon size={16} /></button>
  );
  const callOf = (row) => ({ leadId: row.lead, leadName: row.lead_name, phone: row.lead_phone, followUpId: kind === "followup" ? row.id : null });
  const renderActions = (row) => (
    <div className="am-actions">
      {btn(Eye, "View details", () => open("view")(row))}
      {can.create && row.lead_phone && btn(Phone, "Call", () => dialer.dial(callOf(row)))}
      {can.create && btn(ClipboardCheck, "Log a call", () => dialer.logOnly(callOf(row)))}
      {can.edit && row.is_open && btn(Pencil, "Edit", () => open("edit")(row))}
      {can.edit && kind === "activity" && row.status === "PENDING" && btn(Play, "Start", () => start(row))}
      {can.edit && row.is_open && btn(CheckCircle2, "Complete", () => open("complete")(row), "ok")}
      {can.edit && kind === "followup" && row.is_open && btn(CalendarClock, "Reschedule", () => open("reschedule")(row))}
      {can.edit && row.is_open && btn(Ban, "Cancel", () => open("cancel")(row), "bad")}
    </div>
  );
  const Cmp = m && MODALS[m.mode];
  const modal = (
    <>
      {Cmp && <Cmp kind={kind} row={m.row} onClose={close} onDone={() => { close(); reload(); }} />}
      {toast && <div className="cd-msg bad am-toast" role="alert">{toast}</div>}
      {dialer.modal}
    </>
  );
  return { renderActions, view: open("view"), modal };
}