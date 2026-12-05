// Organization reminder settings. Route is guarded by activity_management.approve.
import { useState } from "react";
import { Card } from "../ceo_section/ui";
import { activityApi } from "./activityService";
import { Feedback, Field, Page, useAsync, useSubmit } from "./activityUi";

const TOGGLES = [
  ["enabled", "Send reminders"], ["one_day_before", "One day before"], ["one_hour_before", "One hour before"],
  ["at_time", "At the scheduled time"], ["due_today_morning", "On the morning of the due date"], ["overdue_alert", "When overdue"],
];

function SettingsForm({ initial }) {
  const [f, setF] = useState({ ...initial, due_today_time: String(initial.due_today_time || "09:00").slice(0, 5) });
  const [saved, setSaved] = useState(false);
  const { busy, error, run } = useSubmit(
    () => activityApi.saveReminderSettings({ ...f, overdue_after_minutes: Number(f.overdue_after_minutes) }),
    () => setSaved(true));
  const change = (patch) => { setSaved(false); setF({ ...f, ...patch }); };
  return (
    <form onSubmit={run} className="cd-form">
      {TOGGLES.map(([k, label]) => (
        <label key={k} className="am-check cd-span">
          <input type="checkbox" checked={!!f[k]} onChange={(e) => change({ [k]: e.target.checked })} />
          <span>{label}</span>
        </label>
      ))}
      <Field label="Due-today reminder time">
        <input type="time" className="cd-in" required value={f.due_today_time} onChange={(e) => change({ due_today_time: e.target.value })} />
      </Field>
      <Field label="Overdue alert after (minutes)">
        <input type="number" min={0} max={32767} className="cd-in" required value={f.overdue_after_minutes}
          onChange={(e) => change({ overdue_after_minutes: e.target.value })} />
      </Field>
      {error && <div className="cd-msg bad cd-span" role="alert">{error}</div>}
      {saved && <div className="cd-msg cd-span" role="status">Settings saved.</div>}
      <div className="cd-actions cd-span"><button type="submit" className="cd-btn" disabled={busy}>{busy ? "Saving…" : "Save settings"}</button></div>
    </form>
  );
}

export default function ReminderSettingsPage() {
  const s = useAsync(() => activityApi.reminderSettings(), []);
  return (
    <Page title="Reminder settings" subtitle="When follow-up reminders are sent for your organization.">
      <Card>
        <Feedback loading={s.loading && !s.data} error={s.error} onRetry={s.reload} />
        {s.data && <SettingsForm initial={s.data} />}
      </Card>
    </Page>
  );
}