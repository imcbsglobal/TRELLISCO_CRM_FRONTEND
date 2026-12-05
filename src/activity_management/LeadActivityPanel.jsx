// Drop into the lead details page: <LeadActivityPanel leadId={lead.id} leadName={lead.name} phone={lead.phone} />
// Shows the lead's activities and follow-ups, newest first, with the same row actions as the list pages.
import { useState } from "react";
import { Card, Modal } from "../ceo_section/ui";
import { activityApi } from "./activityService";
import ActivityForm from "./ActivityForm";
import { ScheduleFollowUpModal, useRowActions } from "./Actions";
import { Badge, Feedback, fmtDateTime, useAsync, useOptions } from "./activityUi";
import { ReturnFromCallPrompt, useDialer } from "./CallActions";

export default function LeadActivityPanel({ leadId, leadName, phone, onChanged }) {
  const { data: o } = useOptions();
  const dialer = useDialer();
  const call = { leadId, leadName, phone };
  const tl = useAsync(() => activityApi.leadTimeline(leadId), [leadId]);
  const [dlg, setDlg] = useState(null);

  const reload = () => { tl.reload(); onChanged?.(); };
  const act = useRowActions("activity", reload, o?.can);
  const fu = useRowActions("followup", reload, o?.can);
  const close = () => setDlg(null);
  const done = () => { close(); reload(); };

  const items = tl.data?.items || [];
  const isFollowUp = (r) => r.kind === "follow_up";

  return (
    <Card title="Activities & follow-ups">
      {o?.can?.create && (
        <div className="cd-actions am-panel__head">
          {phone && <button type="button" className="cd-btn" onClick={() => dialer.dial(call)}>Call</button>}
          <button type="button" className="cd-btn ghost" onClick={() => dialer.logOnly(call)}>Log call</button>
          <button type="button" className="cd-btn ghost" onClick={() => setDlg("log")}>Log activity</button>
          <button type="button" className="cd-btn ghost" onClick={() => setDlg("followup")}>Schedule follow-up</button>
        </div>
      )}
      <Feedback loading={tl.loading && !tl.data} error={tl.error} onRetry={tl.reload}
        empty={!tl.loading && !tl.error && !items.length && "No activities or follow-ups for this lead yet."} />
      {items.length > 0 && (
        <ul className="am-lead-list">
          {items.map((r) => {
            const f = isFollowUp(r);
            return (
              <li key={`${f ? "f" : "a"}${r.id}`}>
                <div className="am-cell">
                  <span><Badge value={f ? "FOLLOW_UP" : r.activity_type} label={f ? "Follow-up" : r.type_label} /> <strong>{r.title}</strong></span>
                  <small>
                    {r.reference} · {fmtDateTime(f ? r.due_at : r.activity_at)}
                    {r.assigned_to_name ? ` · ${r.assigned_to_name}` : ""}
                  </small>
                  {r.outcome && <small>Outcome: {r.outcome}</small>}
                </div>
                <Badge value={f ? r.display_status : r.status} label={f ? undefined : r.status_label} />
                {(f ? fu : act).renderActions(r)}
              </li>
            );
          })}
        </ul>
      )}
      {act.modal}
      {fu.modal}
      {dialer.modal}
      <ReturnFromCallPrompt />
      {dlg === "log" && (
        <Modal title="Log activity" onClose={close}>
          <div className="am-body am-wide"><ActivityForm leadId={leadId} onSaved={done} onCancel={close} /></div>
        </Modal>
      )}
      {dlg === "followup" && <ScheduleFollowUpModal leadId={leadId} onClose={close} onDone={done} />}
    </Card>
  );
}