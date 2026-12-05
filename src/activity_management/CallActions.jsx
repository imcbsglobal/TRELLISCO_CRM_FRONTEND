// Calling. Without a telephony provider the Call button opens the device dialer (tel:) and the employee logs the
// call afterwards: the CRM cannot know whether it connected or how long it lasted, and says so. With a provider
// (options.telephony.click_to_call) the CRM rings the employee first and the provider reports status and duration.
import { useEffect, useRef, useState } from "react";
import { Modal } from "../ceo_section/ui";
import { activityApi, errorMessage } from "./activityService";
import { Field, NextFollowUp, Select, emptyNext, nextPayload, titleCase, useAsync, useOptions, useSubmit } from "./activityUi";

const KEY = "am_pending_call";
const TTL = 2 * 60 * 60 * 1000;
const DONE = ["COMPLETED", "NO_ANSWER", "BUSY", "FAILED"];

export const telHref = (phone) => `tel:${String(phone).replace(/[^\d+]/g, "")}`;

const store = {
  set: (call) => { try { sessionStorage.setItem(KEY, JSON.stringify({ ...call, at: Date.now() })); } catch { /* private mode */ } },
  peek: () => {
    try {
      const p = JSON.parse(sessionStorage.getItem(KEY) || "null");
      return p && Date.now() - p.at < TTL ? p : null;
    } catch { return null; }
  },
  clear: () => { try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } },
};

const announce = () => window.dispatchEvent(new Event("am:changed"));

// call = { leadId, leadName, phone, followUpId?, recordId?, via? }
export function useDialer() {
  const { data: o } = useOptions();
  const [call, setCall] = useState(null);
  const [error, setError] = useState("");
  const flash = (m) => { setError(m); setTimeout(() => setError(""), 4000); };

  const dial = async (c) => {
    if (o?.telephony?.click_to_call) {
      try {
        const rec = await activityApi.startCall({ lead: c.leadId, follow_up: c.followUpId || null });
        setCall({ ...c, recordId: rec.id });
      } catch (e) { flash(errorMessage(e)); }
      return;
    }
    store.set(c);
    window.location.href = telHref(c.phone);
  };
  const logOnly = (c) => setCall(c);
  const modal = (
    <>
      {call && <LogCallModal call={call} onClose={() => setCall(null)} onDone={() => { setCall(null); announce(); }} />}
      {error && <div className="cd-msg bad am-toast" role="alert">{error}</div>}
    </>
  );
  return { dial, logOnly, modal, canDial: (phone) => !!phone };
}

// Mounted once per page tree: when the employee comes back from the dialer, offer the Log call form.
export function ReturnFromCallPrompt() {
  const [call, setCall] = useState(null);
  const hiddenAt = useRef(0);
  useEffect(() => {
    const p = store.peek();
    if (p && Date.now() - p.at > 2000) { store.clear(); setCall({ ...p, via: "tel" }); }   // the browser reloaded the page
    const onChange = () => {
      if (document.visibilityState === "hidden") { hiddenAt.current = store.peek() ? Date.now() : 0; return; }
      const away = hiddenAt.current ? Date.now() - hiddenAt.current : 0;
      hiddenAt.current = 0;
      const pending = away > 2000 && store.peek();
      if (pending) { store.clear(); setCall({ ...pending, via: "tel" }); }
    };
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);
  return call ? <LogCallModal call={call} onClose={() => setCall(null)} onDone={() => { setCall(null); announce(); }} /> : null;
}

function useCallStatus(id) {
  const [rec, setRec] = useState(null);
  useEffect(() => {
    if (!id) return undefined;
    let live = true;
    let timer;
    const tick = async () => {
      try {
        const r = await activityApi.callStatus(id);
        if (!live) return;
        setRec(r);
        if (!DONE.includes(r.status)) timer = setTimeout(tick, 5000);
      } catch { /* the form still works without the live status */ }
    };
    tick();
    return () => { live = false; clearTimeout(timer); };
  }, [id]);
  return rec;
}

const mins = (s) => (s == null ? "" : `${Math.floor(s / 60)}m ${s % 60}s`);

export function LogCallModal({ call, onClose, onDone }) {
  const { data: o } = useOptions();
  const lead = useAsync(() => activityApi.lead(call.leadId), [call.leadId]);
  const rec = useCallStatus(call.recordId);
  const [f, setF] = useState({ result: "", outcome: "", notes: "", purpose: "", interest: "", direction: "OUTBOUND",
    lead_status: "", complete: !!call.followUpId, next: emptyNext() });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  useEffect(() => { if (rec?.call_result && !f.result) setF((p) => ({ ...p, result: rec.call_result })); }, [rec]); // eslint-disable-line
  const { busy, error, run } = useSubmit(() => activityApi.logCall({
    lead: call.leadId, call_result: f.result, outcome: f.outcome, notes: f.notes, call_purpose: f.purpose,
    customer_interest: f.interest, direction: f.direction, via: call.via || "manual",
    call_record: call.recordId || null, follow_up: call.followUpId || null, complete_follow_up: !!(call.followUpId && f.complete),
    lead_status: f.lead_status || undefined, next_follow_up: nextPayload(f.next),
  }), onDone);
  const statuses = (lead.data?.allowed_next_statuses || []).map((s) => [s, titleCase(s)]);
  return (
    <Modal title={`Log call · ${call.leadName || ""}`} onClose={onClose}>
      <div className="am-body am-wide">
        <form onSubmit={run} className="cd-form">
          <p className="cd-sub cd-span">
            {call.recordId
              ? <>Call status: <strong>{rec?.status_label || "Calling…"}</strong>{rec?.duration_seconds != null && ` · ${mins(rec.duration_seconds)} (confirmed by the telephony provider)`}</>
              : "Duration and connection are not captured automatically from the phone's dialer. Record what happened."}
          </p>
          <Field label="Call result">
            <Select value={f.result} onChange={set("result")} options={o?.call_results} placeholder="Select" required />
          </Field>
          <Field label="Direction"><Select value={f.direction} onChange={set("direction")} options={o?.directions} /></Field>
          <Field label="Call purpose"><Select value={f.purpose} onChange={set("purpose")} options={o?.call_purposes} placeholder="Not set" /></Field>
          <Field label="Customer interest"><Select value={f.interest} onChange={set("interest")} options={o?.interests} placeholder="Not set" /></Field>
          <Field label="Outcome" className="cd-span"><input className="cd-in" maxLength={150} value={f.outcome} onChange={set("outcome")} placeholder="e.g. Asked for a quote (defaults to the call result)" /></Field>
          <Field label="Notes" className="cd-span"><textarea className="cd-in" rows={3} value={f.notes} onChange={set("notes")} /></Field>
          {o?.can?.lead_edit && statuses.length > 0 && (
            <Field label="Update lead status" className="cd-span"><Select value={f.lead_status} onChange={set("lead_status")} options={statuses} placeholder="Keep current status" /></Field>
          )}
          {call.followUpId && (
            <label className="am-check cd-span">
              <input type="checkbox" checked={f.complete} onChange={(e) => setF({ ...f, complete: e.target.checked })} />
              <span>Mark this follow-up complete</span>
            </label>
          )}
          <NextFollowUp value={f.next} onChange={(next) => setF({ ...f, next })} />
          {error && <div className="cd-msg bad cd-span" role="alert">{error}</div>}
          <div className="cd-actions cd-span">
            <button type="submit" className="cd-btn" disabled={busy}>{busy ? "Saving…" : "Save call"}</button>
            <button type="button" className="cd-btn ghost" onClick={onClose}>Skip</button>
          </div>
        </form>
      </div>
    </Modal>
  );
}