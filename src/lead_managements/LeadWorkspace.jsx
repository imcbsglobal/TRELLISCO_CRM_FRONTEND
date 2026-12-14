import { useEffect, useRef, useState } from "react";
import { Link, useOutletContext, useSearchParams } from "react-router-dom";
import { fmtDate, fmtDateTime, leadService, list, useDebounced, useLoad } from "./leadService";
import {
  ACTIVITY_MENU, ACTIVITY_TYPE, applyCustomSources, applyCustomStatuses, customStatusKeys, DIRECT_CHANNEL, isWorking, LOST_REASON, opts, PLATFORM, PRIORITY, PRIORITY_COLOR, SOURCE, SOURCE_COLOR, STATUS, STATUS_COLOR, STATUS_KIND,
} from "./leadConstants";
import { AddSourceModal, AddStatusModal, AssignModal, ErrorState, FormModal, LoadingState, ManageSourcesModal, ManageStatusesModal } from "./leadParts";
import LeadHeader from "./LeadHeader";
import { ActivityBar, Float, Icon, InteractionCell, LabelCell, OwnerCell, TextCell } from "./boardCells";
import ActivityPanel from "./ActivityPanel";
import { ConvertModal } from "./LeadOverview";
import ImportLeadsModal from "./ImportLeadsModal";

// [header, width px]. The checkbox and Lead columns stay pinned while the board scrolls sideways.
const COLS = [
  ["", 40], ["Lead", 260], ["Status", 160], ["Activities timeline", 190], ["Company", 150], ["Title", 140],
  ["Email", 210], ["Phone", 150], ["Lead source", 170], ["Last interaction", 150], ["Owner", 140], ["Priority", 120],
  ["Estimated deal", 140], ["Created date", 130], ["Next follow-up", 160], ["Service interested", 170],
  ["Project", 140], ["Team", 150], ["Notes", 200],
];
const HIDDEN_KEY = "lead_board_hidden_columns";
const WIDTHS_KEY = "lead_board_column_widths";

// Widest piece of text in a table cell, as the browser lays it out (even when the cell clips it with "...").
function textWidth(cell) {
  const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let max = 0;
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.nodeValue.trim()) continue;
    range.selectNodeContents(n);
    max = Math.max(max, range.getBoundingClientRect().width);
  }
  return max;
}
// Width that shows column `idx` of `table` without cutting anything off (header included), within sensible limits.
function fitWidth(table, idx, fallback) {
  let best = 0;
  Array.from(table.rows).forEach((row) => {
    if (row.classList.contains("lb-add")) return;
    const cell = row.cells[idx];
    if (!cell) return;
    let wd = textWidth(cell);
    if (wd && cell.querySelector(".lb-open")) wd += 44;   // the "open lead" icon next to the name
    best = Math.max(best, wd);
  });
  return best ? Math.min(480, Math.max(90, Math.ceil(best + 28))) : fallback;
}
const PALETTE = ["#579bfc", "#a25ddc", "#fdab3d", "#00c875", "#e2445c", "#66ccff", "#ff642e", "#9aa0a6"];

const GROUP_MODES = {
  stage: "Stage", month: "Created month", date: "Created date", source: "Lead source", priority: "Priority",
  owner: "Owner", company: "Company", project: "Project", batch: "Import (file)", none: "No grouping",
};
const GROUP_ICON = {   // icon shown beside each column in the Group by picker
  stage: "group", month: "calendar", date: "calendar", source: "chat", priority: "filter",
  owner: "person", company: "item", project: "pin", batch: "note", none: "caret",
};

// A monday-style select: icon + label in the box, a list (optionally searchable) opening underneath.
function PickSelect({ value, options, onChange, disabled = false, placeholder = "Select…", search = "", heading = "" }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === "Escape") { e.stopImmediatePropagation(); setOpen(false); } };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", key, true);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", key, true); };
  }, [open]);
  const cur = options.find((o) => o.value === value);
  const shown = options.filter((o) => !q || o.label.toLowerCase().includes(q.toLowerCase()));
  const pick = (v) => { onChange(v); setOpen(false); setQ(""); };
  return (
    <div className="lb-ps" ref={box}>
      <button type="button" className={`lb-ps-btn${open ? " open" : ""}`} disabled={disabled} aria-haspopup="listbox" aria-expanded={open}
        onClick={() => setOpen((o) => !o)}>
        {cur?.icon && <span className="lb-ps-ico"><Icon name={cur.icon} size={14} /></span>}
        <span className={`lb-ps-txt${cur ? "" : " ph"}`}>{cur ? cur.label : placeholder}</span>
        <Icon name="caret" size={14} />
      </button>
      {open && (
        <div className="lb-ps-list" role="listbox">
          {search && <input className="lb-ps-find" autoFocus placeholder={search} value={q} onChange={(e) => setQ(e.target.value)} />}
          {heading && <div className="lb-ps-head">{heading}</div>}
          {shown.map((o) => (
            <button type="button" key={o.value} role="option" aria-selected={o.value === value} className={o.value === value ? "cur" : ""} onClick={() => pick(o.value)}>
              {o.icon && <span className="lb-ps-ico"><Icon name={o.icon} size={14} /></span>}{o.label}
            </button>
          ))}
          {!shown.length && <div className="lb-ps-head">No match</div>}
        </div>
      )}
    </div>
  );
}
// "Sort by" in the Group by panel: the order of the groups themselves.
const GROUP_SORTS = { asc: "↑  A → Z", desc: "↓  Z → A" };
const SORT_KEY = "lead_board_group_sort_v1";
const EMPTY_KEY = "lead_board_group_empty_v1";
const GROUP_KEY = "lead_board_group_by_v3";   // the grouping you picked is remembered in this browser
const DEFAULT_GROUP = "batch";   // one table per import (file); leads added by hand sit together under "Added manually"

// When a lead was added, in the viewer's local time: "2026-12" (month) or "2026-12-01" (day). "" when unknown.
const two = (n) => String(n).padStart(2, "0");
const addedOn = (r, withDay) => {
  const d = new Date(r.created_at);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}${withDay ? `-${two(d.getDate())}` : ""}`;
};
const monthTitle = (k) => (k ? new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" }) : "No date");
const dayTitle = (k) => (k ? new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, Number(k.slice(8, 10))).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) : "No date");
const BY = {
  source: [(r) => r.source, (k) => SOURCE[k] || k, (k) => SOURCE_COLOR[k]],
  priority: [(r) => r.priority, (k) => PRIORITY[k] || k, (k) => PRIORITY_COLOR[k]],
  owner: [(r) => r.assigned_employee_name || "Unassigned", (k) => k, () => null],
  company: [(r) => r.company_name || "No company", (k) => k, () => null],
  project: [(r) => r.project_name || "No project", (k) => k, () => null],
  batch: [(r) => r.import_batch || "Added manually", (k) => k, () => null],   // the Month / batch label chosen when the file was imported
  month: [(r) => addedOn(r, false), monthTitle, () => null],
  date: [(r) => addedOn(r, true), dayTitle, () => null],
};

function buildGroups(mode, rows, statuses, defaultKey, keepEmpty = false) {
  if (mode === "stage") {   // one group per status, in the order the organization created them
    const groups = statuses.map((s) => ({ key: s.key, title: s.label, color: s.color, rows: rows.filter((r) => r.status === s.key) }));
    const bare = rows.filter((r) => !STATUS[r.status]);   // leads with no status yet
    return bare.length || !defaultKey ? [{ key: "", title: "No status", color: "#c4c4c4", rows: bare }, ...groups] : groups;
  }
  if (mode === "none") return [{ key: "all", title: "All leads", color: "#579bfc", rows }];
  const [by, label, color] = BY[mode];
  const map = new Map();
  if (mode === "source" && keepEmpty) Object.keys(SOURCE).forEach((k) => map.set(k, []));   // every lead type is a group, even before it has leads
  if (mode === "priority" && keepEmpty) Object.keys(PRIORITY).forEach((k) => map.set(k, []));   // "Show empty groups"
  rows.forEach((r) => { const k = by(r); map.set(k, [...(map.get(k) || []), r]); });
  const entries = [...map];
  if (mode === "month" || mode === "date") entries.sort((a, b) => b[0].localeCompare(a[0]));   // newest first, "No date" last
  // No leads at all: keep one empty group so "+ Add lead" is still there.
  if (!entries.length) return [{ key: `${mode}-none`, title: mode === "month" || mode === "date" ? "No leads yet" : "All leads", color: PALETTE[0], rows: [] }];
  return entries.map(([k, rs], i) => ({ key: `${mode}-${k}`, value: k, title: label(k), color: color(k) || PALETTE[i % PALETTE.length], rows: rs }));
}

// Fields a lead added inside group `g` gets, so it lands in that group. null = this view cannot place it there.
function placement(mode, g) {
  if (mode === "source") {
    if (g.value === "SOCIAL_MEDIA") return { source: g.value, source_platform: "OTHER" };                  // Social Media needs a platform
    if (g.value === "REFERRAL") return { source: g.value, referrer_type: "OTHER", referral_name: "Not specified" };   // Referral needs a referrer
    return { source: g.value };
  }
  if (mode === "priority") return { priority: g.value };
  if (mode === "batch") return g.value === "Added manually" ? {} : { import_batch: g.value };
  if (mode === "project") {
    const id = g.rows.find((r) => r.project)?.project;
    return id ? { project: id } : g.value === "No project" ? {} : null;
  }
  return null;
}

const sourceDetail = (l) =>
  l.source === "DIRECT" ? l.lead_category
    : l.source === "SOCIAL_MEDIA" ? PLATFORM[l.source_platform] || l.source_platform
      : l.source === "REFERRAL" ? l.referral_name || l.referrer_employee_name : "";

// Now, as the value a <input type="datetime-local"> expects (local time, no seconds).
const localNow = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

const money = (v) => (v === "" || v == null ? "" : Number(v).toLocaleString());

// Columns of the "+ Add lead" row that can be filled in before the lead is created: header -> lead field.
const ADD_FIELD = {
  Company: "company_name", Title: "designation", Email: "email", Phone: "phone",
  "Estimated deal": "expected_value", "Service interested": "product_or_service_interest", Notes: "remarks",
};
const ADD_TYPE = { Email: "email", Phone: "tel", "Estimated deal": "number" };

// "+ Add lead": click, type a name and (if you like) click any other cell in the row to fill it in: company, email, phone,
// source, priority, status... Enter in the name box or the Add button creates the lead and keeps the row open for the next one.
// Without a status pick the lead starts in the default status. Only Open statuses are offered here (a hold needs a reason).
function AddRow({ onAdd, onAddStatus, onLog, signal, defaultKey, cols, plusCol = false, draftCol = false }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [picked, setPicked] = useState("");
  const [draft, setDraft] = useState({});   // the other cells typed so far
  const [busy, setBusy] = useState(false);
  const inside = useRef(false);             // a click landed somewhere in this row (so the name box losing focus is not "leaving")
  const status = picked || defaultKey;
  const set = (k) => (v) => setDraft((d) => ({ ...d, [k]: v }));
  const touched = !!(picked || Object.values(draft).some(Boolean));
  useEffect(() => { if (signal) setOpen(true); }, [signal]);

  const extra = () => Object.fromEntries(Object.entries(draft).filter(([, v]) => v !== "" && v != null));
  const clear = () => { setName(""); setPicked(""); setDraft({}); };

  async function submit() {
    const value = name.trim();
    if (!value || busy) return;
    setBusy(true);
    try { await onAdd(value, status, extra()); clear(); } catch { /* the board shows the error; keep what was typed */ }
    setBusy(false);
  }
  // The "+" in the timeline cell: add the lead (a name is needed), then open the log-activity form for it.
  async function addAndLog(type) {
    const value = name.trim();
    if (!value || busy) return;
    setBusy(true);
    try {
      const lead = await onAdd(value, status, extra());
      clear();
      if (lead) onLog(lead, type);
    } catch { /* the board shows the error; keep what was typed */ }
    setBusy(false);
  }

  const cell = (h) => {
    if (h === "Status") {
      return (
        <td key={h} className="lb-fill">
          {open && <LabelCell value={status} labels={STATUS} colors={STATUS_COLOR}
            allowed={customStatusKeys().filter((s) => isWorking(STATUS_KIND[s]))} disabled={busy} onPick={setPicked}
            footer={onAddStatus && ((close) => <button type="button" onClick={() => { close(); onAddStatus(); }}><Icon name="pencil" size={16} />Edit Labels</button>)} />}
        </td>
      );
    }
    if (h === "Activities timeline") {
      return (
        <td key={h}>{open && <ActivityBar count={0} marks={[]} types={onLog ? ACTIVITY_MENU : undefined} onPick={addAndLog}
          disabled={!name.trim() || busy} hint={name.trim() ? "" : "Type a lead name first"} />}</td>
      );
    }
    if (h === "Lead source") {
      return (
        <td key={h}>{open && <TextCell value={draft.lead_category || ""} suggestions={DIRECT_CHANNEL} disabled={busy}
          display={(v) => (v ? `Direct · ${v}` : "Direct")} onSave={set("lead_category")} />}</td>
      );
    }
    if (h === "Priority") {
      return (
        <td key={h} className="lb-fill">{open && <LabelCell value={draft.priority || "MEDIUM"} labels={PRIORITY} colors={PRIORITY_COLOR}
          disabled={busy} onPick={set("priority")} />}</td>
      );
    }
    const field = ADD_FIELD[h];
    if (field) {
      return (
        <td key={h}>{open && <TextCell value={draft[field] ?? ""} type={ADD_TYPE[h] || "text"} disabled={busy}
          tone={h === "Email" ? "link" : ""} popLabel={h === "Email" ? "Add email address" : ""}
          display={h === "Estimated deal" ? money : undefined} onSave={set(field)} />}</td>
      );
    }
    return <td key={h} />;
  };

  return (
    <tr className="lb-add" onMouseDown={() => { inside.current = true; setTimeout(() => { inside.current = false; }, 0); }}>
      <td className="lb-chk"><input type="checkbox" className="cd-check" disabled aria-hidden="true" tabIndex={-1} /></td>
      <td className="lb-namecol">
        {open ? (
          <div className="lb-add-wrap">
            <input autoFocus className="lb-add-in" placeholder="+ Add lead" value={name} disabled={busy}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") submit(); if (e.key === "Escape") { clear(); setOpen(false); } }}
              onBlur={(e) => { if (!name.trim() && !touched && !inside.current && !e.relatedTarget?.closest?.(".lb-add")) setOpen(false); }} />
            <button type="button" className="lb-add-go" disabled={!name.trim() || busy} onClick={submit}>{busy ? "…" : "Add"}</button>
          </div>
        ) : (
          <button type="button" className="lb-add-btn" onClick={() => setOpen(true)}>+ Add lead</button>
        )}
      </td>
      {cols.slice(2).map(([h]) => cell(h))}
      {draftCol && <td />}
      {plusCol && <td className="lb-addcol" />}
    </tr>
  );
}

// The Leads board. `source` fixes the lead type (Direct / Social / Referral pages).
// A cell that shows one choice (project, team) and opens a searchable list to change it. `onPick(id)` / `onClear()` may throw:
// the message then shows in the list, like the Owner picker.
function ChoiceCell({ text, noun, options, current, disabled = false, onPick, onClear, emptyHint = "" }) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (disabled) return <div className="lb-cell">{text}</div>;
  const shown = options.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase()));
  async function run(fn) {
    setBusy(true); setError("");
    try { await fn(); setOpen(false); } catch (x) { setError(x.message || "Could not save."); }
    setBusy(false);
  }
  return (
    <div className="lb-cell lb-choice">
      <button type="button" ref={ref} className={`lb-choice-btn${text ? "" : " empty"}`} aria-haspopup="dialog" aria-expanded={open}
        aria-label={text ? `${noun}: ${text}. Change` : `Add ${noun.toLowerCase()}`} title={text || `Add ${noun.toLowerCase()}`}
        onClick={() => { if (busy) return; setQ(""); setError(""); setOpen((o) => !o); }}>
        {text}
      </button>
      {open && (
        <Float anchor={ref} onClose={() => !busy && setOpen(false)} className="lb-own">
          <div className="lb-own-field">
            <input autoFocus className="lb-own-search" aria-label={`Search ${noun.toLowerCase()}s`} placeholder={`Search ${noun.toLowerCase()}s`}
              value={q} onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && shown[0]) { e.preventDefault(); run(() => onPick(shown[0].value)); } }} />
            {q && <button type="button" className="lb-own-clear" aria-label="Clear search" onClick={() => setQ("")}>✕</button>}
          </div>
          <div className="lb-own-h">{noun}s</div>
          <div className="lb-own-list">
            {!options.length && <div className="lb-own-none">{emptyHint || `No ${noun.toLowerCase()}s to choose from.`}</div>}
            {options.length > 0 && !shown.length && <div className="lb-own-none">{`No matching ${noun.toLowerCase()}s.`}</div>}
            {shown.map((o) => (
              <button type="button" key={o.value} className="lb-own-item" disabled={busy} aria-current={o.value === current}
                onClick={() => (o.value === current ? setOpen(false) : run(() => onPick(o.value)))}>
                <span className="lb-own-ic"><Icon name={o.icon || "item"} size={18} /></span>
                <span>{o.label}{o.sub && <small className="lb-own-sub"> · {o.sub}</small>}</span>
                {o.value === current && <Icon name="check" size={14} />}
              </button>
            ))}
          </div>
          {onClear && current != null && current !== "" && (
            <button type="button" className="lb-own-foot" disabled={busy} onClick={() => run(onClear)}>{`Remove ${noun.toLowerCase()}`}</button>
          )}
          {error && <div className="lb-own-err">{error}</div>}
        </Float>
      )}
    </div>
  );
}

// The heading of a column being added: type the name, Enter (or clicking away) creates the column, Esc cancels.
function DraftHead({ onSave, onCancel }) {
  const [v, setV] = useState("");
  const [error, setError] = useState("");
  const busy = useRef(false);
  async function commit() {
    if (busy.current) return;
    const label = v.trim();
    if (!label) { onCancel(); return; }
    busy.current = true; setError("");
    try { await onSave(label); } catch (x) { setError(x.message || "Could not add the column."); busy.current = false; }
  }
  return (
    <>
      <input autoFocus className={`lb-draft-in${error ? " bad" : ""}`} placeholder="Column name" aria-label="New column name" value={v} maxLength={60}
        onChange={(e) => { setV(e.target.value); setError(""); }}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commit(); } if (e.key === "Escape") onCancel(); }}
        onBlur={commit} />
      {error && <small className="lb-draft-err" role="alert">{error}</small>}
    </>
  );
}

export default function LeadWorkspace({ source: fixedSource = "", title = "Leads" }) {
  const { perms } = useOutletContext();
  const [params] = useSearchParams();
  const canCreate = !!perms["lead_management.create"];
  const canEdit = !!perms["lead_management.edit"];
  const canAssign = !!perms["lead_management.assign"];
  const canArchive = !!perms["lead_management.delete"];
  const canLog = !!perms["activity_management.create"];
  const tableView = params.get("view") === "table";

  const options = useLoad(() => leadService.options(), []);
  // For the Owner picker: people and teams the caller can assign to (loaded once, so the picker opens at its final size).
  const assignable = useLoad(() => (canAssign ? leadService.people("") : Promise.resolve([])), [canAssign]);
  const assignTeams = useLoad(() => (canAssign ? leadService.teams() : Promise.resolve([])), [canAssign]);
  const teamOpts = useLoad(() => (canAssign ? leadService.assignmentOptions() : Promise.resolve({ teams: [] })), [canAssign]);
  const statuses = options.data?.custom_statuses || [];
  applyCustomStatuses(statuses);   // the organization's own statuses, with their colours
  const sources = options.data?.custom_sources || [];
  applyCustomSources(sources);     // and its own lead types (sources), with their colours
  const defaultKey = statuses.find((s) => s.is_default)?.key ?? "";   // new leads start here
  const projects = options.data?.projects || [];
  const teams = teamOpts.data?.teams || [];
  // The organization's own columns ("Add column"): shown after the built-in ones, each with its own cell type.
  const customFields = options.data?.custom_fields || [];
  // Header text doubles as the column identity (React keys, hidden/width settings), so it must be unique:
  // a custom column named like a built-in one (e.g. "Team") gets a " (custom)" suffix.
  const allCols = (() => {
    const used = new Set(COLS.map(([h]) => h));
    const extra = customFields.map((f) => {
      let label = f.label, n = 1;
      while (used.has(label)) label = `${f.label} (custom${n > 1 ? ` ${n}` : ""})`, n++;
      used.add(label);
      return [label, 170];
    });
    return [...COLS, ...extra];
  })();

  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [source, setSource] = useState(fixedSource);
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [project, setProject] = useState("");
  const [team, setTeam] = useState("");
  const [groupBy, setGroupBy] = useState(() => {
    try { const v = localStorage.getItem(GROUP_KEY); return v && GROUP_MODES[v] ? v : DEFAULT_GROUP; } catch { return DEFAULT_GROUP; }
  });
  const chooseGroup = (v) => {   // only a grouping you pick yourself is remembered
    setGroupBy(v);
    try { localStorage.setItem(GROUP_KEY, v); } catch { /* private mode: just not remembered */ }
  };
  const [groupSort, setGroupSort] = useState(() => {
    try { const v = localStorage.getItem(SORT_KEY); return v && GROUP_SORTS[v] ? v : ""; } catch { return ""; }
  });
  const chooseSort = (v) => {
    setGroupSort(v);
    try { localStorage.setItem(SORT_KEY, v); } catch { /* not remembered */ }
  };
  const [showEmptyGroups, setShowEmptyGroups] = useState(() => {
    try { return localStorage.getItem(EMPTY_KEY) !== "0"; } catch { return true; }
  });
  const chooseEmpty = (on) => {
    setShowEmptyGroups(on);
    try { localStorage.setItem(EMPTY_KEY, on ? "1" : "0"); } catch { /* not remembered */ }
  };
  const [page, setPage] = useState(1);
  const [rev, setRev] = useState(0);
  const [rows, setRows] = useState([]);
  const [picked, setPicked] = useState([]);
  const [collapsed, setCollapsed] = useState({});
  const [addSignal, setAddSignal] = useState(params.get("add") === "1" ? 1 : 0);
  const [importing, setImporting] = useState(false);   // the "Import leads from Excel" dialog
  const [menu, setMenu] = useState("");            // "new" | "filter" | "group" | ""
  const [assigning, setAssigning] = useState(false);
  const [addingStatus, setAddingStatus] = useState(false);
  const [managing, setManaging] = useState(false);
  const [closing, setClosing] = useState(null);   // { lead, kind: "WON" | "LOST" }: a Won / Lost status was picked on the board
  const [draftCol, setDraftCol] = useState(null);   // key of the group whose table shows a new, still unnamed column
  const [addingSource, setAddingSource] = useState(null);   // { lead } : the lead whose Lead source cell opened "Add lead type" (it gets the new type)
  const [managingSources, setManagingSources] = useState(false);
  // Columns the person hid with "Edit table" (remembered in this browser). The checkbox and Lead columns always stay.
  const [hidden, setHidden] = useState(() => {
    try { return JSON.parse(localStorage.getItem(HIDDEN_KEY) || "[]"); } catch { return []; }
  });
  const changeHidden = (fn) => setHidden((cur) => {
    const next = fn(cur);
    try { localStorage.setItem(HIDDEN_KEY, JSON.stringify(next)); } catch { /* storage unavailable: still works for this visit */ }
    return next;
  });
  const toggleCol = (h) => changeHidden((cur) => (cur.includes(h) ? cur.filter((x) => x !== h) : [...cur, h]));
  // Column widths the person set by dragging a header edge (remembered in this browser).
  const [widths, setWidths] = useState(() => {
    try { return JSON.parse(localStorage.getItem(WIDTHS_KEY) || "{}"); } catch { return {}; }
  });
  const widthsRef = useRef(widths);
  const applyWidths = (next) => {
    widthsRef.current = next;
    setWidths(next);
    try { localStorage.setItem(WIDTHS_KEY, JSON.stringify(next)); } catch { /* still works for this visit */ }
  };
  const keep = allCols.map(([h], i) => i < 2 || !hidden.includes(h));
  const VIS = allCols.filter((_, i) => keep[i]).map(([h, wd]) => [h, widths[h] ?? wd]);
  const PLUS_W = canEdit ? 52 : 0;   // the "+" column at the end of the table (add a column)
  const tableWidth = VIS.reduce((n, [, wd]) => n + wd, 0) + PLUS_W;
  function startResize(e, h, current) {
    e.preventDefault(); e.stopPropagation();
    const x0 = e.clientX;
    document.body.classList.add("lb-resizing");
    const move = (ev) => {
      const next = { ...widthsRef.current, [h]: Math.max(70, Math.round(current + ev.clientX - x0)) };
      widthsRef.current = next; setWidths(next);
    };
    const up = () => {
      window.removeEventListener("mousemove", move); window.removeEventListener("mouseup", up);
      document.body.classList.remove("lb-resizing");
      applyWidths(widthsRef.current);
    };
    window.addEventListener("mousemove", move); window.addEventListener("mouseup", up);
  }
  const fitOne = (e, h, idx, fallback) => {
    const table = e.currentTarget.closest("table");
    if (table) applyWidths({ ...widthsRef.current, [h]: fitWidth(table, idx, fallback) });
  };
  const fitAll = () => {   // fit every visible column to its content, using the table of the group the menu was opened from
    const table = (dotsRef.current?.closest(".lb-group") || document).querySelector("table.lb-table") || document.querySelector("table.lb-table");
    if (!table) return;
    const next = { ...widthsRef.current };
    VIS.forEach(([h, wd], idx) => { if (idx >= 1) next[h] = fitWidth(table, idx, wd); });
    applyWidths(next);
  };
  const dotsRef = useRef(null);            // the "..." button the group menu is open from
  const [gKey, setGKey] = useState("");    // which group that menu belongs to
  const [logFor, setLogFor] = useState(null);
  const [panelFor, setPanelFor] = useState(null);   // lead whose activity timeline is open
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [dup, setDup] = useState(null);
  const newRef = useRef(null);
  const filterRef = useRef(null);
  const groupRef = useRef(null);
  const q = useDebounced(search);

  // Infinite scroll: pages are fetched one at a time as the person nears the bottom and appended to `rows`.
  const filterKey = JSON.stringify([q, status, priority, project, team, source]);
  const filters = { search: q, status, priority, project, team, source };
  const [total, setTotal] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const sentinel = useRef(null);

  useEffect(() => { setPage(1); setDone(false); }, [filterKey]);
  useEffect(() => setPicked([]), [filterKey, rev]);
  const { data, error, loading, reload } = useLoad(
    // The response is tagged with the filters and page it was fetched for, so a slow answer for old filters is ignored.
    async () => {
      try {
        const d = await leadService.list({ ...filters, page });
        return { ...d, _key: filterKey, _page: page };
      } catch (x) {
        // A page past the last one is a 404 from the server: that just means there is nothing more to load.
        if (x.status === 404 && page > 1) return { results: [], _key: filterKey, _page: page, _end: true };
        throw x;
      }
    },
    [filterKey, page, rev]
  );
  const pageSize = useRef(0);
  const [done, setDone] = useState(false);   // the last page has been loaded
  useEffect(() => {
    if (!data || data._key !== filterKey) return;
    const got = list(data);
    if (data._page === 1) pageSize.current = got.length;
    if (data._end) { setDone(true); return; }
    // Last page: the server says there is no "next", or the pages loaded so far cover the count, or a short page came back.
    const count = data.count ?? got.length;
    setDone(data.next === null || data._page * pageSize.current >= count || got.length < pageSize.current);
    setTotal(count);
    setRows((prev) => {
      if (data._page === 1) return got;
      const have = new Set(prev.map((r) => r.id));
      return [...prev, ...got.filter((r) => !have.has(r.id))];
    });
  }, [data]);   // eslint-disable-line react-hooks/exhaustive-deps

  // After an edit: re-fetch every page already loaded, so the list stays as long as it was and nothing jumps.
  const refresh = async () => {
    if (page === 1) { reload(); return; }
    setRefreshing(true);
    try {
      const all = [];
      let count = 0;
      for (let p = 1; p <= page; p += 1) {
        const d = await leadService.list({ ...filters, page: p });
        all.push(...list(d)); count = d.count ?? all.length;
      }
      setRows(all); setTotal(count);
      setDone(all.length >= count);
    } catch { reload(); } finally { setRefreshing(false); }
  };

  const hasMore = !error && !done && data?._key === filterKey && list(data).length > 0;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore || loading || refreshing) return undefined;
    const io = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) setPage((p) => p + 1);
    }, { rootMargin: "400px" });   // start loading a little before the very bottom
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, loading, refreshing, rows.length]);

  const mode = tableView ? "none" : groupBy;
  const unfiltered = !q && !status && !priority && !project && !team && !(!fixedSource ? source : "");
  let groups = buildGroups(mode, rows, statuses, defaultKey, unfiltered && showEmptyGroups);
  if (groupSort && mode !== "none") {   // order the groups by name or by size (stable, so ties keep their usual order)
    const by = {
      asc: (x, y) => String(x.title).localeCompare(String(y.title), undefined, { numeric: true }),
      desc: (x, y) => String(y.title).localeCompare(String(x.title), undefined, { numeric: true }),
    }[groupSort];
    groups = [...groups].sort(by);
  }
  if (!groups.length) groups = [{ key: "all", title: "Leads", color: "#00b8d9", rows: [] }];
  const addKey = mode === "stage" ? defaultKey : groups[0].key;
  const showEmpty = showEmptyGroups && mode === "stage" && !q && !status && !priority && !project && !team && !(!fixedSource ? source : "");
  const companies = [...new Set(rows.map((r) => r.company_name).filter(Boolean))];
  const activeFilters = [!fixedSource && source, status, priority, project, team].filter(Boolean).length;
  const clearFilters = () => { if (!fixedSource) setSource(""); setStatus(""); setPriority(""); setProject(""); setTeam(""); };

  const openAdd = () => { setCollapsed((c) => ({ ...c, [addKey]: false })); setAddSignal((n) => n + 1); };
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const toggleGroup = (ids, on) => setPicked((p) => (on ? p.filter((x) => !ids.includes(x)) : [...new Set([...p, ...ids])]));

  async function save(row, field, value, confirm = false) {
    if (field === "name" && !value) return;
    setErr(""); setDup(null); setMsg("");
    try {
      const saved = await leadService.update(row.id, { [field]: value, ...(confirm && { confirm_duplicate: true }) });
      setRows((rs) => rs.map((r) => (r.id === row.id ? { ...r, ...saved } : r)));
    } catch (x) {
      if (x.status === 409 && x.data?.duplicates) setDup({ row, field, value, found: x.data.duplicates });
      else setErr(x.message);
    }
  }

  // Owner cell. An unassigned lead is assigned; one that already has an owner is transferred. Errors show in the card.
  async function setOwner(row, employeeId) {
    setErr(""); setMsg("");
    if (row.is_unassigned) await leadService.assign({ lead_ids: [row.id], employee: employeeId, note: "Assigned from the board" });
    else await leadService.transfer(row.id, { employee: employeeId, reason: "Changed from the board" });
    setMsg("Owner updated.");
    refresh();
  }
  // Creates the column named in the header of the blank column (a Text column; its cells are then typed into).
  async function createColumn(label) {
    if (allCols.some(([h]) => h.toLowerCase() === label.toLowerCase())) throw new Error("A column with this name already exists.");
    await leadService.addField({ label, field_type: "TEXT" });
    await options.reload();
    setDraftCol(null);
    setMsg(`Column “${label}” added.`);
  }
  // A cell of one of the organization's own columns: stored in the lead's custom_data under the column's key.
  async function saveCustom(row, f, value) {
    setErr(""); setMsg("");
    const custom = { ...(row.custom_data || {}) };
    if (value === "" || value == null) delete custom[f.key]; else custom[f.key] = value;
    try {
      const saved = await leadService.update(row.id, { custom_data: custom });
      setRows((rs) => rs.map((r) => (r.id === row.id ? { ...r, ...saved, custom_data: saved.custom_data ?? custom } : r)));
    } catch (x) { setErr(x.message); }
  }
  // Project cell: sets (or clears) the lead's project.
  async function changeProject(row, projectId) {
    setErr(""); setMsg("");
    await leadService.update(row.id, { project: projectId });
    setMsg(projectId ? "Project updated." : "Project removed.");
    refresh();
  }
  // Team cell: hands the lead to the chosen team (its rotation picks the owner), the same as the Owner cell's auto-assign.
  async function changeTeam(row, teamId) {
    setErr(""); setMsg("");
    if (row.is_unassigned) await leadService.assign({ lead_ids: [row.id], team: teamId, note: "Team set from the board" });
    else await leadService.transfer(row.id, { team: teamId, reason: "Team changed from the board" });
    setMsg("Team updated.");
    refresh();
  }
  // Hand the lead to a team: the next person in its rotation becomes the owner.
  async function autoAssign(row, teamId) {
    setErr(""); setMsg("");
    if (row.is_unassigned) await leadService.assign({ lead_ids: [row.id], team: teamId, note: "Auto-assigned from the board" });
    else await leadService.transfer(row.id, { team: teamId, reason: "Auto-assigned from the board" });
    setMsg("Lead auto-assigned from the team.");
    refresh();
  }
  async function removeOwner(row) {
    setErr(""); setMsg("");
    await leadService.unassign(row.id, { note: "Removed from the board" });
    setMsg("Owner removed. The lead is unassigned.");
    refresh();
  }

  // "Last interaction" cell: logs an activity at the chosen date, then refreshes the board. Errors show in the cell's popover.
  async function logInteraction(row, body) {
    setErr(""); setMsg("");
    await leadService.addActivity(row.id, body);
    setMsg("Interaction saved.");
    refresh();
  }
  // Statuses a lead can be moved to from the board. Open / On-hold come from the API (allowed_next_statuses);
  // Won and Lost are added here because their type means "convert" and "mark lost", which have their own rules.
  function reachable(l) {
    const keys = [...(l.allowed_next_statuses ?? [])];
    if (l.is_terminal || l.is_archived) return keys;
    customStatusKeys().forEach((k) => {
      if (STATUS_KIND[k] === "WON" && l.can_convert && STATUS_KIND[l.status] !== "HOLD") keys.push(k);
      if (STATUS_KIND[k] === "LOST" && canEdit) keys.push(k);
    });
    return keys;
  }
  // What happens depends on the TYPE of the status picked:
  //   WON  -> convert to customer (links or creates the customer)    LOST -> mark lost (a reason is recorded)
  //   HOLD -> needs a reason                                         OPEN -> plain status change
  async function changeStatus(row, next) {
    setErr(""); setMsg("");
    const kind = STATUS_KIND[next];
    if (kind === "WON" || kind === "LOST") { setClosing({ lead: row, kind }); return; }
    let note = "";
    if (kind === "HOLD") {   // the API requires a reason for a hold status
      note = (window.prompt("Why is this lead being put on hold?") || "").trim();
      if (!note) return;
    }
    try { await leadService.changeStatus(row.id, { status: next, ...(note && { note }) }); refresh(); } catch (x) { setErr(x.message); }
  }

  async function add(name, status = "", extra = {}, place = {}) {
    setErr(""); setDup(null); setMsg("");
    try {
      const lead = await leadService.create({ name, source: "DIRECT", ...place, ...extra });
      if (status && status !== defaultKey) {   // the API starts every lead in the default status, so another pick is a second step
        try { await leadService.changeStatus(lead.id, { status }); }
        catch (x) { setErr(`Lead added, but its status could not be set: ${x.message}`); }
      }
      setRev((r) => r + 1);
      return lead;
    } catch (x) { setErr(x.message); throw x; }
  }

  async function archivePicked() {
    if (!window.confirm(`Archive ${picked.length} lead(s)?`)) return;
    setErr(""); setMsg("");
    try {
      for (const id of picked) await leadService.archive(id);
      setMsg(`${picked.length} lead(s) archived.`);
    } catch (x) { setErr(x.message); }
    setPicked([]); refresh();
  }

  const onTools = (name) => () => setMenu((m) => (m === name ? "" : name));

  return (
    <>
      <LeadHeader active={tableView ? "table" : "main"} title={title} />

      <div className="lb-tools">
        {canCreate && (
          <div className="lb-split">
            <button type="button" className="lb-split-main" onClick={openAdd}>New lead</button>
            <button type="button" ref={newRef} className="lb-split-caret" aria-label="More ways to add a lead" aria-haspopup="menu" onClick={onTools("new")}>
              <Icon name="caret" />
            </button>
          </div>
        )}
        {menu === "new" && (
          <Float anchor={newRef} align="start" onClose={() => setMenu("")} className="lb-list">
            <button type="button" onClick={() => { setMenu(""); openAdd(); }}>Add in the table</button>
            <Link to="/dashboard/lead-management/new" onClick={() => setMenu("")}>Open the full form</Link>
            {canEdit && <button type="button" onClick={() => { setMenu(""); setGroupBy("source"); setAddingSource({ lead: null, group: true }); }}>New group of leads</button>}
            <button type="button" onClick={() => { setMenu(""); setImporting(true); }}>Import leads from Excel</button>
          </Float>
        )}

        {searchOpen || search ? (
          <span className="lb-searchbox">
            <Icon name="search" />
            <input autoFocus value={search} placeholder="Search name, phone, email or reference" aria-label="Search leads"
              onChange={(e) => setSearch(e.target.value)} onBlur={() => { if (!search) setSearchOpen(false); }} />
          </span>
        ) : (
          <button type="button" className="lb-tool" onClick={() => setSearchOpen(true)}><Icon name="search" />Search</button>
        )}

        <button type="button" ref={filterRef} className={`lb-tool${activeFilters ? " on" : ""}`} aria-haspopup="dialog" onClick={onTools("filter")}>
          <Icon name="filter" />Filter{activeFilters > 0 && <span className="lb-badge">{activeFilters}</span>}<Icon name="caret" size={14} />
        </button>
        {menu === "filter" && (
          <Float anchor={filterRef} align="start" onClose={() => setMenu("")} className="lb-pop wide">
            {!fixedSource && (
              <label>Lead type
                <select className="cd-sel" value={source} onChange={(e) => setSource(e.target.value)}>
                  <option value="">All</option>
                  {opts(SOURCE).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </label>
            )}
            <label>Status
              <select className="cd-sel" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">All</option>
                {opts(STATUS).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
            <label>Priority
              <select className="cd-sel" value={priority} onChange={(e) => setPriority(e.target.value)}>
                <option value="">All</option>
                {opts(PRIORITY).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
            <label>Project
              <select className="cd-sel" value={project} onChange={(e) => setProject(e.target.value)}>
                <option value="">All</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            {canAssign && (
              <label>Team
                <select className="cd-sel" value={team} onChange={(e) => setTeam(e.target.value)}>
                  <option value="">All</option>
                  {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </label>
            )}
            <button type="button" className="cd-btn ghost sm" disabled={!activeFilters} onClick={clearFilters}>Clear all</button>
          </Float>
        )}

        {!tableView && (
          <>
            <button type="button" ref={groupRef} className={`lb-tool${groupBy !== DEFAULT_GROUP ? " on" : ""}`} aria-haspopup="menu" onClick={onTools("group")}>
              <Icon name="group" />Group by{groupBy !== "none" ? " / 1" : ""}<Icon name="caret" size={14} />
            </button>
            {menu === "group" && (
              <Float anchor={groupRef} align="start" onClose={() => setMenu("")} className="lb-gp" stay>
                <div className="lb-gp-h">
                  <strong>Group items by</strong>
                  <button type="button" className="lb-gp-clear" disabled={groupBy === "none" && !groupSort}
                    onClick={() => { chooseGroup("none"); chooseSort(""); }}>Clear</button>
                </div>
                <div className="lb-gp-row">
                  <div className="lb-gp-col">
                    <span>Group by</span>
                    <PickSelect value={groupBy} onChange={chooseGroup} search="Select or search column name"
                      options={Object.entries(GROUP_MODES).map(([k, label]) => ({ value: k, label, icon: GROUP_ICON[k] }))} />
                  </div>
                  <div className="lb-gp-col">
                    <span>Sort by</span>
                    <PickSelect value={groupSort} onChange={chooseSort} disabled={groupBy === "none"} heading="Sort options"
                      placeholder="Select sorting option" options={Object.entries(GROUP_SORTS).map(([value, label]) => ({ value, label }))} />
                  </div>
                </div>
                <label className="lb-gp-check">
                  <input type="checkbox" className="cd-check" checked={showEmptyGroups} disabled={groupBy === "none"}
                    onChange={(e) => chooseEmpty(e.target.checked)} />
                  Show empty groups
                </label>
              </Float>
            )}
          </>
        )}
        {canEdit && <button type="button" className="lb-tool" onClick={() => setManaging(true)}>Statuses</button>}
      </div>

      {msg && <div className="cd-msg ok" role="status"><span>{msg}</span></div>}
      {err && <ErrorState message={err} />}
      {options.data && !statuses.length && canEdit && (
        <div className="cd-dup" role="status">
          <strong>No lead statuses yet.</strong> Add the ones you work with (for example Contacted or Qualified), plus a Won and a
          Lost status if you convert or close leads.{" "}
          <button type="button" className="cd-btn sm" onClick={() => setAddingStatus(true)}>Add status</button>
        </div>
      )}
      {dup && (
        <div className="cd-dup" role="alert">
          <strong>This looks like an existing lead.</strong>
          <ul>
            {dup.found.map((d, i) => (
              <li key={d.id ?? i}>
                {d.lead_reference || `#${d.id}`} {d.name} (matched on {[].concat(d.matched_on || []).join(", ")})
                {d.id && <> · <Link className="cd-link-a" to={`/dashboard/lead-management/leads/${d.id}`}>Open</Link></>}
              </li>
            ))}
          </ul>
          <button type="button" className="cd-btn sm" onClick={() => save(dup.row, dup.field, dup.value, true)}>Save anyway</button>
        </div>
      )}

      {loading && !data && <LoadingState />}
      {error && <ErrorState message={error} onRetry={refresh} />}

      {data && options.data && groups.map((g) => {
        // Stage view: every Open group has its own "+ Add lead" row (a new lead lands in that group's status), and empty
        // groups stay visible so a freshly created group can be filled. Filters/search hide the empty ones.
        const place = placement(mode, g);   // source, priority, import and project groups each take new leads
        const isAdd = canCreate && (g.key === addKey || (mode === "stage" && g.key && isWorking(STATUS_KIND[g.key])) || place !== null);
        if (!g.rows.length && !showEmptyGroups && g.key !== addKey) return null;   // "Show empty groups" is off
        if (!g.rows.length && !isAdd && !showEmpty) return null;
        const drafting = draftCol === g.key;
        const tw = tableWidth + (drafting ? 170 : 0);
        const ids = g.rows.map((r) => r.id);
        const allOn = ids.length > 0 && ids.every((id) => picked.includes(id));
        const counts = g.rows.reduce((m, r) => ({ ...m, [r.status]: (m[r.status] || 0) + 1 }), {});
        const deal = g.rows.reduce((n, r) => n + Number(r.expected_value || 0), 0);
        const shut = collapsed[g.key];
        const head = (
          <div className="lb-ghead">
            <button type="button" className="lb-dots" aria-label={`${g.title} group menu`} aria-haspopup="menu"
              onClick={(e) => { dotsRef.current = e.currentTarget; setGKey(g.key); setMenu("gmenu"); }}>
              <Icon name="dots" size={18} />
            </button>
            <button type="button" className="lb-group-h" style={{ color: g.color }} aria-expanded={!shut}
              onClick={() => setCollapsed({ ...collapsed, [g.key]: !shut })}>
              <span className="lb-chev"><Icon name="caret" size={18} /></span>
              <span className="lb-gtitle">{g.title}</span>
              <span className="lb-count">{g.rows.length} {g.rows.length === 1 ? "Lead" : "Leads"}</span>
            </button>
          </div>
        );
        if (shut) {
          return (
            <section key={g.key} className="lb-group shut" style={{ "--bar": g.color }}>
              {head}
            </section>
          );
        }
        return (
          <section key={g.key} className="lb-group">
            {head}
            <div className="lb-scroll" style={{ "--bar": g.color }}>
              <table className="lb-table" style={{ width: tw, minWidth: tw }}>
                <colgroup>{VIS.map(([h, wd], i) => <col key={h || i} style={{ width: wd }} />)}{drafting && <col style={{ width: 170 }} />}{canEdit && <col style={{ width: PLUS_W }} />}</colgroup>
                <thead>
                  <tr>
                    <th className="lb-chk">
                      <input type="checkbox" className="cd-check" aria-label={`Select all in ${g.title}`} checked={allOn}
                        disabled={!ids.length} onChange={() => toggleGroup(ids, allOn)} />
                    </th>
                    {VIS.slice(1).map(([h, wd], i) => (
                      <th key={h} className={i === 0 ? "lb-namecol" : ""}>
                        {h}
                        <span className="lb-rs" role="separator" aria-orientation="vertical" title="Drag to resize. Double-click to fit the content."
                          onMouseDown={(e) => startResize(e, h, wd)} onDoubleClick={(e) => fitOne(e, h, i + 1, wd)} onClick={(e) => e.stopPropagation()} />
                      </th>
                    ))}
                    {drafting && <th className="lb-draft"><DraftHead onSave={createColumn} onCancel={() => setDraftCol(null)} /></th>}
                    {canEdit && (
                      <th className="lb-addcol">
                        <button type="button" title="Add column" aria-label="Add column" onClick={() => setDraftCol(g.key)}>+</button>
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {g.rows.map((l) => (
                    <tr key={l.id} className={picked.includes(l.id) ? "lb-sel" : ""}>
                      {[
                      <td key="c0" className="lb-chk">
                        <input type="checkbox" className="cd-check" aria-label={`Select ${l.lead_reference}`}
                          checked={picked.includes(l.id)} onChange={() => toggle(l.id)} />
                      </td>,
                      <td key="c1" className="lb-namecol">
                        <div className="lb-name">
                          <TextCell value={l.name} disabled={!canEdit} onSave={(v) => save(l, "name", v)} />
                          <Link className="lb-open" to={`/dashboard/lead-management/leads/${l.id}`} title={`Open ${l.lead_reference}`} aria-label={`Open ${l.lead_reference}`}>
                            <Icon name="item" size={18} />
                          </Link>
                        </div>
                      </td>,
                      <td key="c2" className="lb-fill">
                        <LabelCell value={l.status} labels={STATUS} colors={STATUS_COLOR} allowed={reachable(l)}
                          disabled={!canEdit} onPick={(v) => changeStatus(l, v)}
                          footer={(close) => (
                            <>
                              {canEdit && <button type="button" onClick={() => { close(); setManaging(true); }}><Icon name="pencil" size={16} />Edit Labels</button>}
                              <Link to={`/dashboard/lead-management/leads/${l.id}`} onClick={close}>
                                <Icon name="item" size={16} />Convert or mark lost
                              </Link>
                            </>
                          )} />
                      </td>,
                      <td key="c3">
                        <ActivityBar count={l.activity_count ?? l.activities_count} marks={l.recent_activities} types={canLog ? ACTIVITY_MENU : undefined}
                          onPick={(type) => setLogFor({ lead: l, type })} onOpen={() => setPanelFor(l)} />
                      </td>,
                      <td key="c4"><TextCell value={l.company_name} disabled={!canEdit} suggestions={companies} onSave={(v) => save(l, "company_name", v)} /></td>,
                      <td key="c5"><TextCell value={l.designation} disabled={!canEdit} onSave={(v) => save(l, "designation", v)} /></td>,
                      <td key="c6"><TextCell value={l.email} type="email" tone="link" popLabel="Add email address" disabled={!canEdit} onSave={(v) => save(l, "email", v)} /></td>,
                      <td key="c7"><TextCell value={l.phone} type="tel" disabled={!canEdit} onSave={(v) => save(l, "phone", v)} /></td>,
                      <td key="c8" className="lb-fill">
                        <LabelCell value={l.source} labels={SOURCE} colors={SOURCE_COLOR} disabled={!canEdit}
                          text={[SOURCE[l.source] || l.source, sourceDetail(l)].filter(Boolean).join(" · ")}
                          onPick={(v) => save(l, "source", v)}
                          footer={canEdit ? (close) => (
                            <>
                              <button type="button" onClick={() => { close(); setAddingSource({ lead: l }); }}>+ Add lead type</button>
                              <button type="button" onClick={() => { close(); setManagingSources(true); }}><Icon name="pencil" size={16} />Edit Labels</button>
                            </>
                          ) : undefined} />
                      </td>,
                      <td key="c9">
                        <InteractionCell value={l.last_activity_at || l.last_interaction_at} display={fmtDateTime(l.last_activity_at || l.last_interaction_at) || ""}
                          disabled={!canLog} onSave={(body) => logInteraction(l, body)} />
                      </td>,
                      <td key="c10">
                        <OwnerCell name={l.assigned_employee_name} src={l.assigned_employee_image || null} code={l.assigned_employee_code}
                          empty={l.is_unassigned ? "Unassigned" : ""} canChange={canAssign && !l.is_terminal && !l.is_archived}
                          people={assignable.data || null} teams={assignTeams.data || null}
                          onPick={(id) => setOwner(l, id)} onAuto={(id) => autoAssign(l, id)}
                          onRemove={l.assigned_employee_name ? () => removeOwner(l) : undefined} />
                      </td>,
                      <td key="c11" className="lb-fill">
                        <LabelCell value={l.priority} labels={PRIORITY} colors={PRIORITY_COLOR} disabled={!canEdit} onPick={(v) => save(l, "priority", v)} />
                      </td>,
                      <td key="c12"><TextCell value={l.expected_value} type="number" display={money} disabled={!canEdit} onSave={(v) => save(l, "expected_value", v === "" ? null : v)} /></td>,
                      <td key="c13"><div className="lb-cell">{fmtDate(l.created_at) || ""}</div></td>,
                      <td key="c14"><div className="lb-cell">{fmtDateTime(l.next_follow_up_at) || ""}</div></td>,
                      <td key="c15"><TextCell value={l.product_or_service_interest} disabled={!canEdit} onSave={(v) => save(l, "product_or_service_interest", v)} /></td>,
                      <td key="c16">
                        <ChoiceCell noun="Project" text={l.project_name || ""} current={l.project ?? null} disabled={!canEdit || l.is_archived}
                          options={projects.map((p) => ({ value: p.id, label: p.name, icon: "pin" }))}
                          emptyHint="No projects yet. Create one under Team & Project Management."
                          onPick={(id) => changeProject(l, id)} onClear={() => changeProject(l, null)} />
                      </td>,
                      <td key="c17">
                        <ChoiceCell noun="Team" text={l.team_name ? (l.team_lead_name ? `${l.team_name} (lead: ${l.team_lead_name})` : l.team_name) : ""}
                          current={l.team ?? null} disabled={!canAssign || l.is_terminal || l.is_archived}
                          options={teams.map((t) => ({ value: t.id, label: t.name, sub: t.lead_name ? `lead: ${t.lead_name}` : "", icon: "group" }))}
                          emptyHint="No teams available to assign."
                          onPick={(id) => changeTeam(l, id)} />
                      </td>,
                      <td key="c18"><TextCell value={l.remarks} disabled={!canEdit} onSave={(v) => save(l, "remarks", v)} /></td>,
                      ...customFields.map((f) => (
                        <td key={`f${f.id ?? f.key}`}>
                          <TextCell value={l.custom_data?.[f.key] ?? ""} disabled={!canEdit}
                            type={f.field_type === "NUMBER" ? "number" : f.field_type === "DATE" ? "date" : "text"}
                            {...(f.field_type === "DATE" ? { display: (v) => fmtDate(v) || "" } : {})}
                            onSave={(v) => saveCustom(l, f, v)} />
                        </td>
                      ))
                      ].filter((_, i) => keep[i])}
                      {drafting && <td />}
                      {canEdit && <td className="lb-addcol" />}
                    </tr>
                  ))}
                  {isAdd && <AddRow cols={VIS} plusCol={canEdit} draftCol={drafting} onAdd={(n, s, x) => add(n, s, x, place || {})} signal={g.key === addKey ? addSignal : 0} defaultKey={mode === "stage" && g.key ? g.key : defaultKey} onAddStatus={canEdit ? () => setManaging(true) : undefined} onLog={canLog ? (lead, type) => setLogFor({ lead, type }) : undefined} />}
                </tbody>
                <tfoot>
                  <tr>
                    <td className="lb-chk" /><td className="lb-namecol" />
                    {VIS.slice(2).map(([h]) => (
                      <td key={h} className="lb-sum">
                        {h === "Status" && g.rows.length > 0 && (
                          <div className="lb-dist" role="img" aria-label="Leads by status">
                            {Object.entries(counts).map(([s, n]) => <span key={s} style={{ flex: n, background: STATUS_COLOR[s] || "#c4c4c4" }} title={`${STATUS[s] || s}: ${n}`} />)}
                          </div>
                        )}
                        {h === "Estimated deal" && deal > 0 ? <div className="lb-total">{money(deal)}</div> : null}
                      </td>
                    ))}
                    {drafting && <td />}
                    {canEdit && <td className="lb-addcol" />}
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        );
      })}

      {data && (
        <div ref={sentinel} className="lb-more" role="status" aria-live="polite">
          {hasMore || (loading && page > 1) ? "Loading more leads…" : rows.length > 0 ? `All ${total} leads loaded` : ""}
        </div>
      )}

      {picked.length > 0 && (
        <div className="lb-selbar" role="region" aria-label="Selected leads">
          <strong>{picked.length}</strong> {picked.length === 1 ? "lead" : "leads"} selected
          {canAssign && <button type="button" className="cd-btn sm" onClick={() => setAssigning(true)}>Assign</button>}
          {canArchive && <button type="button" className="cd-btn ghost sm" onClick={archivePicked}>Archive</button>}
          <button type="button" className="cd-btn ghost sm" onClick={() => setPicked([])}>Clear</button>
        </div>
      )}

      {menu === "gmenu" && (
        <Float anchor={dotsRef} align="start" onClose={() => setMenu("")} className="lb-list">
          <button type="button" onClick={() => setMenu("cols")}><span className="lb-li"><Icon name="group" size={16} />Edit table</span></button>
          <button type="button" onClick={() => { fitAll(); setMenu(""); }}><span className="lb-li"><Icon name="group" size={16} />Fit columns to content</span></button>
          <button type="button" onClick={() => { applyWidths({}); setMenu(""); }}><span className="lb-li"><Icon name="group" size={16} />Reset column sizes</span></button>
          <button type="button" onClick={() => { setCollapsed({ ...collapsed, [gKey]: !collapsed[gKey] }); setMenu(""); }}>
            <span className="lb-li"><Icon name="caret" size={16} />{collapsed[gKey] ? "Expand group" : "Collapse group"}</span>
          </button>
        </Float>
      )}
      {menu === "cols" && (
        <Float anchor={dotsRef} align="start" stay onClose={() => setMenu("")} className="lb-list lb-cols">
          <div className="lb-cols-h lb-cols-top">
            <span>Columns shown in the table</span>
            <button type="button" className="lb-cols-x" aria-label="Close" title="Close" onClick={() => setMenu("")}>✕</button>
          </div>
          {allCols.slice(1).map(([h], i) => (
            <label key={h} className={i === 0 ? "lock" : ""}>
              <input type="checkbox" className="cd-check" checked={i === 0 || !hidden.includes(h)} disabled={i === 0} onChange={() => toggleCol(h)} />
              {h}
            </label>
          ))}
          <div className="lb-cols-f">
            <button type="button" onClick={() => changeHidden(() => [])}>Show all</button>
            <button type="button" onClick={() => changeHidden(() => allCols.slice(2).map(([h]) => h))}>Hide all</button>
          </div>
        </Float>
      )}
      {addingStatus && (
        <AddStatusModal title="Add status" submitLabel="Add status" onClose={() => setAddingStatus(false)}
          onDone={(row) => { setAddingStatus(false); options.reload(); setMsg(`Status “${row.label}” added.`); }} />
      )}
      {addingSource && (
        <AddSourceModal onClose={() => setAddingSource(null)}
          {...(addingSource.group ? { title: "New group of leads", fieldLabel: "Group name (a lead type)", placeholder: "e.g. Exhibition, Cold call, Partner", submitLabel: "Create group" } : {})}
          onDone={async (row) => {
            const target = addingSource.lead;
            const group = addingSource.group;
            setAddingSource(null);
            options.reload();
            if (group) setCollapsed((c) => ({ ...c, [`source-${row.key}`]: false }));
            setMsg(group ? `Group “${row.label}” created. Click “+ Add lead” in it to add leads.` : `Lead type “${row.label}” added.`);
            if (target) await save(target, "source", row.key);   // the lead it was added from gets it right away
          }} />
      )}
      {managingSources && (
        <ManageSourcesModal sources={sources} onClose={() => setManagingSources(false)}
          onAdd={() => { setManagingSources(false); setAddingSource({ lead: null }); }}
          onChanged={() => { options.reload(); refresh(); }} />
      )}
      {managing && (
        <ManageStatusesModal statuses={statuses} onClose={() => setManaging(false)}
          onAdd={() => { setManaging(false); setAddingStatus(true); }}
          onChanged={() => { options.reload(); refresh(); }} />
      )}
      {assigning && (
        <AssignModal ids={picked} onClose={() => setAssigning(false)}
          onDone={(m) => { setAssigning(false); setPicked([]); setMsg(m); refresh(); }} />
      )}
      {panelFor && (
        <ActivityPanel lead={panelFor} onClose={() => { setPanelFor(null); refresh(); }} />
      )}
      {importing && (
        <ImportLeadsModal canUpdate={canEdit} onClose={() => setImporting(false)}
          onDone={(r) => { setMsg(`Import finished: ${r.created} added, ${r.updated} updated.`); refresh(); }} />
      )}
      {closing?.kind === "WON" && (
        <ConvertModal id={closing.lead.id} onClose={() => setClosing(null)}
          onDone={() => { setClosing(null); setMsg(`${closing.lead.name} converted to a customer.`); refresh(); }} />
      )}
      {closing?.kind === "LOST" && (
        <FormModal key={closing.lead.id} title={`Mark lost · ${closing.lead.name}`} submitLabel="Mark lost"
          fields={[{ name: "reason", label: "Reason", type: "select", required: true, options: opts(LOST_REASON) },
                   { name: "notes", label: "Notes (required for Other)", type: "textarea" }]}
          onSubmit={async (v) => { await leadService.markLost(closing.lead.id, v); setClosing(null); setMsg(`${closing.lead.name} marked as lost.`); refresh(); }}
          onClose={() => setClosing(null)} />
      )}
      {logFor && (
        <FormModal
          key={`${logFor.lead.id}-${logFor.type}`}
          title={`${ACTIVITY_MENU.find((a) => a[0] === logFor.type)?.[1] || "Log activity"} · ${logFor.lead.name}`}
          submitLabel="Save activity"
          fields={[
            { name: "activity_type", label: "Type", type: "select", options: opts(ACTIVITY_TYPE), required: true },
            { name: "activity_at", label: "Date and time", type: "datetime-local", required: true },
            { name: "notes", label: "Notes", type: "textarea" },
            { name: "outcome", label: "Outcome", type: "text" },
            ...(canEdit && !logFor.lead.is_terminal && (logFor.lead.allowed_next_statuses ?? []).length
              ? [{ name: "status", label: `Update status (now ${STATUS[logFor.lead.status] || "none"})`, type: "select",
                   options: logFor.lead.allowed_next_statuses.map((s) => ({ value: s, label: STATUS[s] || s })) }] : []),
            { name: "next_follow_up_at", label: "Next follow-up (optional)", type: "datetime-local" },
          ]}
          initial={{ activity_type: logFor.type, activity_at: localNow() }}
          onSubmit={async (v) => { await leadService.addActivity(logFor.lead.id, v); setLogFor(null); setMsg("Activity logged."); refresh(); }}
          onClose={() => setLogFor(null)}
        />
      )}
    </>
  );
}