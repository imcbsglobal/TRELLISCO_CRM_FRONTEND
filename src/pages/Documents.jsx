import { useEffect, useState } from "react";
import axios from "axios";

const api = axios.create({ baseURL: "/api" });
api.interceptors.request.use((c) => {
  const t = localStorage.getItem("token");
  if (t) c.headers.Authorization = `Bearer ${t}`;
  return c;
});

export default function Documents({ leadId = null }) {
  const [docs, setDocs] = useState([]);
  const [q, setQ] = useState("");
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState("");
  const [sel, setSel] = useState(null);
  const [form, setForm] = useState({ channel: "whatsapp", recipient: "", message: "" });
  const [msg, setMsg] = useState("");

  const load = async () => {
    const { data } = await api.get("/documents/", { params: { q, lead_id: leadId || undefined } });
    setDocs(data.results || data);
  };
  useEffect(() => { load(); }, [q]);

  const upload = async (e) => {
    e.preventDefault();
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("title", title || file.name);
    if (leadId) fd.append("lead_id", leadId);
    await api.post("/documents/", fd);
    setFile(null); setTitle(""); e.target.reset();
    load();
  };

  const remove = async (id) => {
    if (!confirm("Delete this document?")) return;
    await api.delete(`/documents/${id}/`);
    load();
  };

  const share = async () => {
    setMsg("Sending...");
    try {
      await api.post(`/documents/${sel.id}/share/`, form);
      setMsg("Sent ✓");
      setTimeout(() => { setSel(null); setMsg(""); }, 1000);
    } catch (err) {
      setMsg("Failed: " + (err.response?.data?.error || "check credentials"));
    }
  };

  const fmt = (b) => (b > 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.ceil(b / 1024) + " KB");

  return (
    <div style={{ padding: 24, maxWidth: 900, margin: "0 auto", fontFamily: "system-ui" }}>
      <h2>Documents</h2>

      <form onSubmit={upload} style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        <input type="file" onChange={(e) => setFile(e.target.files[0])} required />
        <input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <button type="submit">Upload</button>
      </form>

      <input placeholder="Search..." value={q} onChange={(e) => setQ(e.target.value)}
        style={{ width: "100%", padding: 8, marginBottom: 12 }} />

      <table width="100%" cellPadding={8} style={{ borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ textAlign: "left", borderBottom: "1px solid #ddd" }}>
            <th>Title</th><th>Size</th><th>Date</th><th></th>
          </tr>
        </thead>
        <tbody>
          {docs.map((d) => (
            <tr key={d.id} style={{ borderBottom: "1px solid #eee" }}>
              <td><a href={d.file_url} target="_blank" rel="noreferrer">{d.title}</a></td>
              <td>{fmt(d.size)}</td>
              <td>{new Date(d.created_at).toLocaleDateString()}</td>
              <td style={{ textAlign: "right" }}>
                <button onClick={() => setSel(d)}>Share</button>{" "}
                <button onClick={() => remove(d.id)}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {sel && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.5)",
          display: "grid", placeItems: "center" }}>
          <div style={{ background: "#fff", padding: 24, borderRadius: 12, width: 380 }}>
            <h3>Share: {sel.title}</h3>
            <select value={form.channel} style={{ width: "100%", marginBottom: 8, padding: 8 }}
              onChange={(e) => setForm({ ...form, channel: e.target.value })}>
              <option value="whatsapp">WhatsApp</option>
              <option value="sms">Text message</option>
              <option value="email">Email</option>
            </select>
            <input style={{ width: "100%", marginBottom: 8, padding: 8 }}
              placeholder={form.channel === "email" ? "email@example.com" : "Phone number"}
              value={form.recipient}
              onChange={(e) => setForm({ ...form, recipient: e.target.value })} />
            <textarea style={{ width: "100%", marginBottom: 8, padding: 8 }} rows={3}
              placeholder="Message (optional)" value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })} />
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <button onClick={share}>Send</button>
              <button onClick={() => { setSel(null); setMsg(""); }}>Cancel</button>
              <span>{msg}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}