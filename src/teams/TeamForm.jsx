import { useEffect, useState } from "react";
import { api, list } from "../ceo_section/orgApi";
import { teamService } from "./teamApi";
import { EmployeePicker, fieldErrors } from "./TeamBits";

// Create (team = null) or edit (team = row). Leader and members are only offered when creating;
// afterwards they are managed on the Leader / Member Assignment pages (keeps history).
export default function TeamForm({ team, canAssign, onSaved, onCancel }) {
  const editing = !!team;
  const [form, setForm] = useState({
    name: team?.name || "", code: team?.code || "", description: team?.description || "",
    department: team?.department ? String(team.department.id) : "", status: team?.status || "ACTIVE",
  });
  const [leader, setLeader] = useState([]);
  const [members, setMembers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { api("/departments/").then((d) => setDepartments(list(d))).catch(() => {}); }, []);
  const set = (k) => (e) => setForm({ ...form, [k]: k === "code" ? e.target.value.toUpperCase() : e.target.value });
  const err = (k) => errors[k] && <span className="err">{errors[k]}</span>;

  async function submit(e) {
    e.preventDefault();
    setErrors({}); setMessage(""); setBusy(true);
    const body = {
      name: form.name.trim(), code: form.code.trim(), description: form.description.trim(),
      department: form.department === "" ? null : Number(form.department),
    };
    if (!editing) {
      body.status = form.status;
      if (canAssign) { if (leader[0]) body.leader = leader[0]; if (members.length) body.members = members; }
    }
    try {
      const saved = editing ? await teamService.update(team.id, body) : await teamService.create(body);
      onSaved(saved);
    } catch (ex) {
      const f = fieldErrors(ex);
      setErrors(f);
      setMessage(Object.keys(f).length && !f.detail ? "Please fix the highlighted fields." : f.detail || ex.message);
    } finally { setBusy(false); }
  }

  return (
    <form className="cd-form" onSubmit={submit}>
      {message && <div className="cd-msg bad cd-span" role="alert">{message}</div>}
      {errors.employee && <div className="cd-msg bad cd-span" role="alert">{errors.employee}</div>}
      {errors.employees && <div className="cd-msg bad cd-span" role="alert">{errors.employees}</div>}
      <label>Team name<input className="cd-in" value={form.name} onChange={set("name")} required maxLength={150} />{err("name")}</label>
      <label>Team code<input className="cd-in" value={form.code} onChange={set("code")} required maxLength={30} placeholder="e.g. SALES-1" />{err("code")}</label>
      <label className="cd-span">Description
        <textarea className="cd-in" style={{ minHeight: 72, padding: 8 }} value={form.description} onChange={set("description")} />{err("description")}
      </label>
      <label>Department
        <select className="cd-sel" value={form.department} onChange={set("department")}>
          <option value="">None</option>
          {departments.filter((x) => x.is_active || String(x.id) === form.department).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>{err("department")}
      </label>
      {!editing && (
        <label>Status
          <select className="cd-sel" value={form.status} onChange={set("status")}>
            <option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
          </select>
        </label>
      )}
      {!editing && canAssign && (
        <>
          <div className="cd-span"><strong style={{ fontSize: ".85rem" }}>Team leader (optional)</strong>
            <EmployeePicker purpose="leader" multi={false} value={leader} onChange={setLeader} /></div>
          <div className="cd-span"><strong style={{ fontSize: ".85rem" }}>Team members (optional)</strong>
            <EmployeePicker purpose="member" value={members} onChange={setMembers} /></div>
        </>
      )}
      <div className="cd-actions cd-span">
        <button className="cd-btn" disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Create team"}</button>
        {onCancel && <button type="button" className="cd-btn ghost" onClick={onCancel} disabled={busy}>Cancel</button>}
      </div>
    </form>
  );
}