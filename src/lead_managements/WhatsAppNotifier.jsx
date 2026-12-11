import { useEffect, useState } from "react";

const SEEN_KEY = "wa-last-seen-id";

function waDigits(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits.length === 10 ? `91${digits}` : digits;
}

// Alerts the CRM user when a customer sends a WhatsApp message.
// Mount it once in the dashboard layout:
//   <WhatsAppNotifier fetchInbox={leadService.whatsappInbox} onOpenLead={(m) => openLead(m.lead_id)} />
// fetchInbox(after) must call GET /api/whatsapp/inbox/?after=<id> and return the JSON.
export default function WhatsAppNotifier({ fetchInbox, onOpenLead, pollMs = 10000 }) {
  const [alerts, setAlerts] = useState([]);
  const [canNotify, setCanNotify] = useState(
    typeof Notification !== "undefined" && Notification.permission === "default"
  );

  useEffect(() => {
    let stopped = false;
    async function tick() {
      try {
        const after = Number(localStorage.getItem(SEEN_KEY) || 0);
        const d = await fetchInbox(after);
        if (stopped || !d) return;
        if (d.latest_id) localStorage.setItem(SEEN_KEY, String(d.latest_id));
        const fresh = d.messages || [];
        if (!fresh.length) return;
        setAlerts((prev) => [...prev, ...fresh].slice(-5));
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          fresh.slice(-3).forEach((m) => new Notification(`WhatsApp · ${m.phone}`, { body: m.body || "New message" }));
        }
      } catch (e) {
        if (e?.status === 401 || e?.status === 403) { stopped = true; clearInterval(t); }   // logged out: stop until the page remounts
        /* any other error (network hiccup): try again on the next tick */
      }
    }
    const t = setInterval(tick, pollMs);
    tick();
    return () => { stopped = true; clearInterval(t); };
  }, [fetchInbox, pollMs]);

  const dismiss = (id) => setAlerts((a) => a.filter((m) => m.id !== id));
  const openWhatsApp = (m) => {
    const digits = waDigits(m.phone);
    if (digits) window.open(`https://wa.me/${digits}`, "_blank", "noopener,noreferrer");
    dismiss(m.id);
  };

  if (!alerts.length && !canNotify) return null;
  const card = { background: "#fff", border: "1px solid #d0d5dd", borderLeft: "4px solid #25d366", borderRadius: 8,
                 boxShadow: "0 4px 14px rgba(0,0,0,.18)", padding: "10px 12px", width: 300, fontSize: 14 };
  return (
    <div style={{ position: "fixed", right: 16, bottom: 16, zIndex: 3000, display: "flex", flexDirection: "column", gap: 8 }}>
      {canNotify && (
        <div style={card}>
          Get desktop alerts for new WhatsApp messages?{" "}
          <button type="button" className="cd-btn sm" onClick={async () => {
            await Notification.requestPermission(); setCanNotify(false);
          }}>Enable</button>
        </div>
      )}
      {alerts.map((m) => (
        <div key={m.id} style={card} role="alert">
          <strong>New WhatsApp message · {m.phone}</strong>
          <div style={{ margin: "4px 0 8px", wordBreak: "break-word" }}>{m.body || "[media]"}</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {onOpenLead && m.lead_id && (
              <button type="button" className="cd-btn sm" onClick={() => { onOpenLead(m); dismiss(m.id); }}>Open lead</button>
            )}
            <button type="button" className="cd-btn ghost sm" onClick={() => openWhatsApp(m)}>Open in WhatsApp</button>
            <button type="button" className="cd-btn ghost sm" onClick={() => dismiss(m.id)}>Dismiss</button>
          </div>
        </div>
      ))}
    </div>
  );
}