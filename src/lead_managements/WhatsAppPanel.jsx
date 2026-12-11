import { useCallback, useEffect, useRef, useState } from "react";
import { fmtDateTime, leadService } from "./leadService";
import { ErrorState, Modal } from "./leadParts";

// Digits only with country code (10-digit Indian numbers get 91 in front), for wa.me links.
function waDigits(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits.length === 10 ? `91${digits}` : digits;
}

// Delivery label for outgoing messages. Shows nothing if the API does not send a status.
function deliveryLabel(m) {
  if (m.direction !== "out" || !m.status) return null;
  if (m.status === "failed") return { text: `Not delivered${m.error ? `: ${m.error}` : ""}`, failed: true };
  if (m.status === "read") return { text: "✓✓ Read" };
  if (m.status === "delivered") return { text: "✓✓ Delivered" };
  return { text: "✓ Sent" };
}

// WhatsApp chat for one lead: history (incoming + outgoing), send text, attach and send a file.
// "Open in WhatsApp" is a fallback that opens WhatsApp itself with the message pre-filled.
export default function WhatsAppPanel({ lead, canSend = true, onClose, onSent }) {
  const [rows, setRows] = useState(null);
  const [configured, setConfigured] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [sendError, setSendError] = useState("");
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  const picker = useRef(null);
  const seen = useRef(0);

  // WhatsApp only allows free text / files within 24h of the customer's last message.
  const lastIn = (rows || []).reduce((t, m) => (m.direction === "in" ? Math.max(t, new Date(m.created_at).getTime()) : t), 0);
  const windowOpen = lastIn > 0 && Date.now() - lastIn < 24 * 3600 * 1000;
  const noWindowRule = import.meta.env.VITE_WHATSAPP_PROVIDER === "waha";   // WhatsApp Web bridge has no 24h rule
  const windowClosed = !noWindowRule && rows !== null && !windowOpen;

  const load = useCallback(async () => {
    try {
      const d = await leadService.whatsapp(lead.id);
      setRows(d.messages || []); setConfigured(d.configured !== false); setLoadError("");
    } catch (e) { setLoadError(e.message); }
  }, [lead.id]);

  useEffect(() => {
    load();
    const t = setInterval(load, 8000);   // pick up replies and delivery status
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    if (rows && rows.length !== seen.current) { seen.current = rows.length; end.current?.scrollIntoView({ block: "end" }); }
  }, [rows]);

  async function send() {
    if (busy || (!text.trim() && !file)) return;
    if (file && windowClosed) {
      setSendError("The 24-hour window is closed, so files cannot be sent. Ask the customer to message you first.");
      return;
    }
    setBusy(true); setSendError("");
    try {
      await leadService.sendWhatsapp(lead.id, { message: text.trim(), file });
      setText(""); setFile(null);
      if (picker.current) picker.current.value = "";
      await load();
      onSent?.();
    } catch (e) { setSendError(e.message); } finally { setBusy(false); }
  }

  // Fallback: open WhatsApp (app or WhatsApp Web) with the number and message ready to send.
  function openInWhatsApp() {
    const digits = waDigits(lead.phone);
    if (!digits) { setSendError("This lead has no valid phone number."); return; }
    const url = `https://wa.me/${digits}${text.trim() ? `?text=${encodeURIComponent(text.trim())}` : ""}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <Modal title={`WhatsApp · ${lead.name}`} onClose={busy ? () => {} : onClose}>
      <div className="wa">
        <div className="wa-sub">{lead.phone}</div>
        {!configured && <ErrorState message="WhatsApp is not configured on the server yet." />}
        {loadError && <ErrorState message={loadError} onRetry={load} />}

        <div className="wa-feed" role="log" aria-live="polite">
          {rows && !rows.length && <p className="wa-empty">No messages yet. WhatsApp only lets you start a chat after the customer has messaged you in the last 24 hours.</p>}
          {rows?.map((m) => {
            const delivery = deliveryLabel(m);
            return (
              <div key={m.id} className={`wa-msg ${m.direction === "out" ? "out" : "in"}`}>
                {m.document && <a className="wa-doc" href={m.document.url} target="_blank" rel="noreferrer">📄 {m.document.title}</a>}
                {m.body && m.body !== m.document?.title && <div>{m.body}</div>}
                <small>{fmtDateTime(m.created_at)}</small>
                {delivery && (
                  <small className="wa-delivery" style={delivery.failed ? { color: "#b42318", display: "block" } : { display: "block" }}>
                    {delivery.text}
                  </small>
                )}
              </div>
            );
          })}
          <div ref={end} />
        </div>

        {sendError && (
          <>
            <ErrorState message={sendError} />
            <p className="wa-sub">
              You can still message this lead from your own WhatsApp:{" "}
              <button type="button" className="cd-btn ghost sm" onClick={openInWhatsApp}>Open in WhatsApp</button>
            </p>
          </>
        )}
        {canSend && windowClosed && (
          <p className="wa-sub" style={{ color: "#b54708" }}>
            The customer has not messaged in the last 24 hours. Text you send now goes as the approved template
            message (not your exact words) and files cannot be sent until they reply.
          </p>
        )}
        {!canSend ? <p className="wa-sub">You can read this chat but not send messages.</p> : (
          <>
            {file && (
              <div className="wa-file">📄 {file.name}
                <button type="button" className="cd-btn ghost sm" onClick={() => { setFile(null); if (picker.current) picker.current.value = ""; }}>Remove</button>
              </div>
            )}
            <div className="wa-compose">
              <input ref={picker} type="file" hidden onChange={(e) => setFile(e.target.files?.[0] || null)} />
              <button type="button" className="wa-attach" title="Attach a file" aria-label="Attach a file" onClick={() => picker.current?.click()}>📎</button>
              <textarea value={text} placeholder={file ? "Add a caption (optional)" : "Type a message"} rows={1}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
              <button type="button" className="cd-btn ghost sm" title="Open WhatsApp with this message ready to send" onClick={openInWhatsApp}>Open in WhatsApp</button>
              <button type="button" className="cd-btn sm wa-btn" disabled={busy || (!text.trim() && !file)} onClick={send}>{busy ? "Sending…" : "Send"}</button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}