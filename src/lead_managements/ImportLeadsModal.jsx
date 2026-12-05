import { useEffect, useRef, useState } from "react";
import { leadService, useLoad } from "./leadService";
import { ErrorState } from "./leadParts";
import { Float } from "./boardCells";
import {
  buildRows, downloadLeadTemplate, guessMapping, guessType, IMPORT_COLUMNS, NEW, readLeadSheet, samples, SKIP, unrecognised,
} from "./leadImport";

const BATCH = 100;      // rows per request
const MAX_ROWS = 1000;  // per file
const TYPES = [["TEXT", "Text"], ["NUMBER", "Number"], ["DATE", "Date"]];

// Every import is its own group on the board, named after the file and the time it was imported:
// "Sample Lead Excel · 1 Dec, 3:05 PM". The name can be edited before importing.
function guessBatch(name = "") {
  const base = name.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim() || "Import";
  const now = new Date();
  const when = `${now.toLocaleDateString("en", { day: "numeric", month: "short" })}, ${now.toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" })}`;
  return `${base.slice(0, 50)} · ${when}`;
}

const FIELD_TYPE = { expected_value: "number", expected_closing_date: "date" };   // every other lead column holds text

// The small coloured type badge next to a column name (T text, # number, calendar date), like monday's.
function Badge({ kind }) {
  return <span className={`li-badge ${kind}`} aria-hidden="true">{{ number: "#", date: "▦" }[kind] || "T"}</span>;
}

// A column picker with type badges. "Create new column" and "Don't import column" sit at the bottom of the list.
function ColPick({ value, onChange, items, taken, canCreate, disabled, label }) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  const cur = items.find((i) => i.value === value);
  const pick = (v) => { onChange(v); setOpen(false); };
  return (
    <>
      <div className={`li-pick${open ? " open" : ""}`}>
        <button type="button" ref={ref} className="li-pick-btn" disabled={disabled} aria-haspopup="listbox" aria-expanded={open} aria-label={label} onClick={() => setOpen(!open)}>
          {cur ? <><Badge kind={cur.type} /><span className="li-pick-t">{cur.label}</span></>
            : value === NEW ? <><span className="li-ic create">⊕</span><span className="li-pick-t">Create new column</span></>
            : <span className="li-ph">Select column</span>}
          <span className="li-caret" aria-hidden="true">▾</span>
        </button>
        {value && !disabled && <button type="button" className="li-clear" aria-label={`Clear ${label}`} onClick={() => onChange(SKIP)}>✕</button>}
      </div>
      {open && (
        <Float anchor={ref} align="start" onClose={() => setOpen(false)} className="lb-list li-pick-list">
          <div className="li-pick-scroll" role="listbox" aria-label={label}>
            {items.filter((i) => i.value === value || !taken.has(i.value)).map((i) => (
              <button key={i.value} type="button" role="option" aria-selected={i.value === value} className={`li-opt${i.value === value ? " cur" : ""}`} onClick={() => pick(i.value)}>
                <Badge kind={i.type} />{i.label}
              </button>
            ))}
          </div>
          {canCreate && <button type="button" className="li-opt" onClick={() => pick(NEW)}><span className="li-ic create">⊕</span>Create new column</button>}
          <button type="button" className="li-opt" onClick={() => pick(SKIP)}><span className="li-ic skip">⊘</span>Don’t import column</button>
        </Float>
      )}
    </>
  );
}

// "Import leads from Excel", a full-screen flow like monday's:
//   1 Upload a .xlsx / .xls / .csv  ->  2 Map columns (auto-matched; change any, or create new columns)
//   ->  3 Handle matches (skip or update leads that already exist), import, and see the result.
// onDone(result) runs when the dialog closes after an import, so the board can refresh.
export default function ImportLeadsModal({ canUpdate = false, onClose, onDone }) {
  const input = useRef(null);
  const options = useLoad(() => leadService.options(), []);
  const customFields = options.data?.custom_fields || [];
  const canAddColumns = !!options.data?.can?.manage_fields;

  const [file, setFile] = useState(null);
  const [sheet, setSheet] = useState(null);       // { heads, body }
  const [mapping, setMapping] = useState([]);     // one target per file column (see leadImport.js)
  const [newTypes, setNewTypes] = useState({});   // column index -> TEXT | NUMBER | DATE, for columns being created
  const [update, setUpdate] = useState(false);
  const [batch, setBatch] = useState("");           // month / batch label saved on every lead this import creates
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const [progress, setProgress] = useState(null); // { done, total } while importing
  const [result, setResult] = useState(null);     // { created, updated, skipped[], errors[], columns }
  const [matching, setMatching] = useState(false); // on step 3 (Handle matches) before importing
  const busy = reading || !!progress;

  async function pick(f) {
    if (!f) return;
    setError(""); setSheet(null); setResult(null); setMatching(false); setFile(f); setReading(true);
    try {
      const s = await readLeadSheet(f);
      if (!s.body.length) throw new Error("No leads found below the header row.");
      if (s.body.length > MAX_ROWS) throw new Error(`This file has ${s.body.length} leads. Import up to ${MAX_ROWS} at a time.`);
      setSheet(s);
      setBatch(guessBatch(f.name));
      setMapping(guessMapping(s.heads, customFields));
      setNewTypes({});
    } catch (x) { console.error("Lead import: could not read the file", x); setError(x.message || "Could not read this file."); setFile(null); }
    setReading(false);
  }

  const setTarget = (i, value) => {
    setMapping((m) => m.map((t, c) => (c === i ? value : t)));
    if (value === NEW && !newTypes[i]) setNewTypes((t) => ({ ...t, [i]: guessType(sheet.body, i) }));
  };
  // "Unmapped columns" (like monday): decide in one go what happens to every column left unmapped.
  const setUnmapped = (mode) => {
    setMapping((m) => m.map((t, c) => (sheet.heads[c] && (t === SKIP || t === NEW) ? (mode === "new" ? NEW : SKIP) : t)));
    if (mode === "new") setNewTypes((t) => Object.fromEntries(sheet.heads.map((h, c) => [c, t[c] || guessType(sheet.body, c)])));
  };

  // ---- what the current mapping means ----
  const cols = sheet ? sheet.heads.map((h, i) => i).filter((i) => sheet.heads[i]) : [];
  const targets = cols.map((i) => mapping[i]).filter((t) => t && t !== NEW);
  const dupes = new Set(targets.filter((t, i) => targets.indexOf(t) !== i));
  const newCols = cols.filter((i) => mapping[i] === NEW);
  const mappedCount = cols.filter((i) => mapping[i] && mapping[i] !== NEW).length;
  const has = (f) => cols.some((i) => mapping[i] === `f:${f}`);
  const taken = new Set(customFields.map((f) => f.label.toLowerCase()));
  const clash = newCols.filter((i) => taken.has(sheet.heads[i].toLowerCase()));
  const problems = [];
  if (sheet) {
    if (!has("name")) problems.push("Map one column to Lead name.");
    if (!has("phone")) problems.push("Map one column to Phone.");
    if (dupes.size) problems.push("Two file columns are mapped to the same lead column. Each lead column can be used once.");
    if (clash.length) problems.push(`A column named “${sheet.heads[clash[0]]}” already exists. Map it to that column instead of creating it again.`);
  }

  // The board's columns, as picker items: the lead columns, then the organization's extra columns.
  const items = [
    ...IMPORT_COLUMNS.map(([f, header]) => ({ value: `f:${f}`, label: header, type: FIELD_TYPE[f] || "text" })),
    ...customFields.map((f) => ({ value: `c:${f.key}`, label: f.label, type: f.field_type.toLowerCase() })),
  ];
  // Lead name and Phone are always needed: pinned at the top, each with "Choose the … column" from the file's columns.
  const REQUIRED = [["name", "Lead"], ["phone", "Phone"]];
  const fileCol = (field) => { const i = cols.find((c) => mapping[c] === `f:${field}`); return i === undefined ? "" : String(i); };
  const setRequired = (field, idx) => setMapping((m) => m.map((t, c) => (String(c) === idx ? `f:${field}` : t === `f:${field}` ? SKIP : t)));

  async function run() {
    const typeOf = Object.fromEntries(customFields.map((f) => [f.key, f.field_type]));
    const created = {};
    const madeIds = [];   // columns created by this run
    setError(""); setProgress({ done: 0, total: sheet.body.length });
    // 1. create the new columns (so they exist before any lead is saved)
    for (const i of newCols) {
      try {
        const row = await leadService.addField({ label: sheet.heads[i], field_type: newTypes[i] || "TEXT" });
        created[i] = row.key; typeOf[row.key] = row.field_type; madeIds.push(row.id);
      } catch (x) {
        options.reload();
        setError(`Could not add the column “${sheet.heads[i]}”: ${x.message}`);
        setProgress(null); setMatching(false);
        return;
      }
    }
    if (newCols.length) options.reload();
    // 2. import the leads in batches
    const rows = buildRows(sheet, mapping, created, typeOf);
    const total = { created: 0, updated: 0, skipped: [], errors: [], columns: newCols.length };
    try {
      for (let i = 0; i < rows.length; i += BATCH) {
        const part = rows.slice(i, i + BATCH);
        const r = await leadService.importLeads(part.map((x) => x.data), part.map((x) => x.line), update, batch);
        total.created += r.created || 0;
        total.updated += r.updated || 0;
        total.skipped.push(...(r.skipped || []));
        total.errors.push(...(r.errors || []));
        setProgress({ done: Math.min(i + BATCH, rows.length), total: rows.length });
      }
    } catch (x) { setError(`${x.message} The import stopped early; the leads below were already processed.`); }
    if (madeIds.length && !total.created && !total.updated) {   // nothing was imported: do not leave the new columns behind
      await Promise.all(madeIds.map((id) => leadService.deleteField(id).catch(() => null)));
      total.columns = 0; total.undone = madeIds.length;
      options.reload();
    }
    setResult(total); setProgress(null); setSheet(null); setFile(null); setMatching(false);
  }

  useEffect(() => {
    const key = (e) => { if (e.key === "Escape" && !busy) finish(); };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  });
  const finish = () => { if (result && (result.created || result.updated || result.columns)) onDone?.(result); onClose(); };
  const list = (rows, tone) => (
    <ul className={`li-list ${tone}`}>
      {rows.slice(0, 100).map((r, i) => <li key={i}><b>Row {r.row}{r.name ? ` · ${r.name}` : ""}</b> {r.message}</li>)}
      {rows.length > 100 && <li>…and {rows.length - 100} more.</li>}
    </ul>
  );
  const step = result || matching ? 3 : sheet ? 2 : 1;

  return (
    <div className="li-full" role="dialog" aria-modal="true" aria-label="Import leads from Excel">
      <header className="li-bar">
        {step === 2 && !busy ? <button type="button" className="li-back" onClick={() => { setSheet(null); setFile(null); setError(""); }}>‹ Back</button>
          : step === 3 && matching && !busy ? <button type="button" className="li-back" onClick={() => setMatching(false)}>‹ Back</button> : <span />}
        <ol className="li-steps" aria-label="Import steps">
          {["Upload", "Map columns", "Handle matches"].map((label, i) => (
            <li key={label} className={step === i + 1 && !(result && i === 2) ? "on" : step > i + 1 || (result && i === 2) ? "past" : ""}>
              <span>{step > i + 1 || (result && i === 2) ? "✓" : i + 1}</span>{label}
            </li>
          ))}
        </ol>
        <button type="button" className="li-x" disabled={busy} onClick={finish} aria-label="Close">✕</button>
      </header>
      <div className="li li-page">
        <h2 className="li-h">{step === 1 ? "Import leads from Excel" : step === 2 ? "Map your file’s columns to the board" : result ? "Import finished" : "How should existing leads be handled?"}</h2>
        {error && <ErrorState message={error} />}

        {step === 1 && (
          <>
            <p className="cd-sub">
              Use a spreadsheet with one lead per row and the column names in the first row (at least <b>Lead name</b> and <b>Phone</b>).
              Columns that are not on the board can be added as new columns in the next step.{" "}
              <button type="button" className="li-link" onClick={() => downloadLeadTemplate(customFields).then(() => setError("")).catch((x) => { console.error("Lead import: template download failed", x); setError(x.message); })}>Download the template</button>
            </p>
            <div className="li-drop" onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); if (!busy) pick(e.dataTransfer.files?.[0]); }}>
              <input ref={input} type="file" hidden accept=".xlsx,.xls,.csv" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
              <button type="button" className="cd-btn ghost" disabled={busy} onClick={() => input.current?.click()}>
                {file ? "Choose another file" : "Choose a file"}
              </button>
              <span className="cd-sub">{reading ? "Reading…" : file ? file.name : "or drop an .xlsx, .xls or .csv file here"}</span>
            </div>
          </>
        )}

        {step === 2 && sheet && (
          <>
            <div className="li-top">
              <span className="cd-sub"><b>{sheet.body.length}</b> lead{sheet.body.length === 1 ? "" : "s"} in <b>{file?.name}</b></span>
              <label className="li-unmapped">Group name
                <input className="cd-in" style={{ minWidth: 260 }} maxLength={80} disabled={busy} value={batch} placeholder="e.g. December leads"
                  onChange={(e) => setBatch(e.target.value)} />
              </label>
              <label className="li-unmapped">Unmapped columns
                <select className="cd-sel" disabled={busy} value={newCols.length && newCols.length === cols.filter((i) => !mapping[i] || mapping[i] === NEW).length ? "new" : "skip"}
                  onChange={(e) => setUnmapped(e.target.value)}>
                  <option value="skip">Don’t import</option>
                  {canAddColumns && <option value="new">Create new columns</option>}
                </select>
              </label>
            </div>
            <div className="li-scroll li-map">
              <table className="li-table">
                <thead><tr><th colSpan={2}>{file?.name}</th><th>Board columns</th></tr></thead>
                <tbody>
                  {REQUIRED.map(([field, label]) => (
                    <tr key={field} className="li-req">
                      <td>
                        <select className="cd-sel" disabled={busy} value={fileCol(field)} aria-label={`Choose the ${label} column`} onChange={(e) => setRequired(field, e.target.value)}>
                          <option value="">Choose the {label} column</option>
                          {cols.map((i) => <option key={i} value={i}>{sheet.heads[i]}</option>)}
                        </select>
                      </td>
                      <td>→</td>
                      <td><Badge kind="text" /><b>{label}</b> <span className="li-star" title="Required">*</span></td>
                    </tr>
                  ))}
                  {cols.map((i) => {
                    const t = mapping[i];
                    const field = t?.startsWith("f:") ? t.slice(2) : "";
                    const bad = field ? unrecognised(sheet.body, i, field) : [];
                    const takenElsewhere = new Set(cols.filter((c) => c !== i).map((c) => mapping[c]).filter(Boolean));
                    return (
                      <tr key={i}>
                        <td>
                          <b>{sheet.heads[i]}</b>
                          {samples(sheet.body, i).length > 0 && <div className="li-ex">{samples(sheet.body, i).join(" · ")}</div>}
                        </td>
                        <td>→</td>
                        <td>
                          <ColPick value={t} onChange={(v) => setTarget(i, v)} items={items} taken={takenElsewhere} canCreate={canAddColumns} disabled={busy} label={`Board column for ${sheet.heads[i]}`} />
                          {t === NEW && (
                            <select className="cd-sel li-type" disabled={busy} value={newTypes[i] || "TEXT"} aria-label="New column type"
                              onChange={(e) => setNewTypes({ ...newTypes, [i]: e.target.value })}>
                              {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                            </select>
                          )}
                          {bad.length > 0 && (
                            <small className="li-warn">
                              Not recognised: {bad.slice(0, 3).join(", ")}{bad.length > 3 ? ` +${bad.length - 3} more` : ""}.
                              {field === "source" ? " Those leads are imported as Direct, with this text saved as “How they reached us”." : " Those rows would be rejected."}
                            </small>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {problems.length > 0 && <ul className="li-list bad">{problems.map((p) => <li key={p}>{p}</li>)}</ul>}
          </>
        )}

        {step === 3 && matching && !result && (
          <>
            <p className="cd-sub">
              {sheet.body.length} lead{sheet.body.length === 1 ? "" : "s"} will be imported
              {newCols.length > 0 && <> and {newCols.length} new column{newCols.length === 1 ? "" : "s"} created ({newCols.map((i) => sheet.heads[i]).join(", ")})</>}.
              A lead counts as already existing when its phone, alternate phone or email matches one on the board.
            </p>
            <label className={`li-choice${update ? "" : " on"}`}>
              <input type="radio" name="li-match" checked={!update} disabled={busy} onChange={() => setUpdate(false)} />
              <span><b>Skip existing leads</b><small>Only new leads are added. Rows that match an existing lead are listed as skipped.</small></span>
            </label>
            <label className={`li-choice${update ? " on" : ""}${canUpdate ? "" : " off"}`}>
              <input type="radio" name="li-match" checked={update} disabled={busy || !canUpdate} onChange={() => setUpdate(true)} />
              <span><b>Update existing leads</b><small>{canUpdate ? "Fills in the columns you mapped on the lead that matches. Other fields are left as they are." : "You need permission to edit leads to update existing ones."}</small></span>
            </label>
          </>
        )}

        {progress && (
          <div className="li-progress" role="status" aria-live="polite">
            <span style={{ width: `${(progress.done / progress.total) * 100}%` }} />
            <small>Importing {progress.done} of {progress.total}…</small>
          </div>
        )}

        {step === 3 && result && (
          <>
            <div className="li-summary">
              <div className="ok"><strong>{result.created}</strong> added</div>
              <div className="ok"><strong>{result.updated}</strong> updated</div>
              <div><strong>{result.skipped.length}</strong> skipped</div>
              <div className={result.errors.length ? "bad" : ""}><strong>{result.errors.length}</strong> failed</div>
            </div>
            {result.undone > 0 && <p className="cd-sub">No leads were imported, so the {result.undone} new column{result.undone === 1 ? "" : "s"} for this file {result.undone === 1 ? "was" : "were"} not kept.</p>}
            {result.columns > 0 && <p className="cd-sub">{result.columns} new column{result.columns === 1 ? "" : "s"} added. Their values show on each lead’s Details tab.</p>}
            {result.errors.length > 0 && <><h4>Rows that could not be imported</h4>{list(result.errors, "bad")}</>}
            {result.skipped.length > 0 && <><h4>Skipped</h4>{list(result.skipped, "")}</>}
          </>
        )}

        <div className="li-foot">
          {step === 2 && (
            <p className="li-tally" role="status">
              <span className="ok"><span className="li-ic ok">✓</span>Mapped: <b>{mappedCount}</b></span><span><span className="li-ic create">⊕</span>Create new column: <b>{newCols.length}</b></span><span><span className="li-ic skip">⊘</span>Don’t import: <b>{cols.length - mappedCount - newCols.length}</b></span>
              {!canAddColumns && <span className="cd-sub"> · You need permission to edit leads to create new columns.</span>}
            </p>
          )}
          <span className="li-grow" />
          {step === 2 && <button type="button" className="cd-btn" disabled={busy || problems.length > 0} onClick={() => { setError(""); setMatching(true); }}>Continue</button>}
          {step === 3 && matching && !result && (
            <button type="button" className="cd-btn" disabled={busy} onClick={run}>
              {progress ? "Importing…" : `Import ${sheet.body.length} lead${sheet.body.length === 1 ? "" : "s"}`}
            </button>
          )}
          {result && (result.errors.length > 0 || result.skipped.length > 0) && (
            <button type="button" className="cd-btn ghost" onClick={() => { setResult(null); setError(""); }}>Import another file</button>
          )}
          {result && <button type="button" className="cd-btn" onClick={finish}>Done</button>}
          {step === 1 && <button type="button" className="cd-btn ghost" disabled={busy} onClick={finish}>Cancel</button>}
        </div>
      </div>
    </div>
  );
}