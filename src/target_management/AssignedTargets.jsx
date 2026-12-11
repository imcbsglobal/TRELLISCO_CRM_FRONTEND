import { useEffect, useMemo, useState } from "react";
import { targetService } from "./targetService";
import { loadDrafts } from "./YearlyPlanner";
import { Avatar, ErrorState, Skeleton } from "./TargetComponents";
import { ROLE_LABEL, fmtDate, money, num, pct, pretty, toneOf } from "./TargetsContext";

// Assigned targets, laid out like a goals report:
//   toolbar (type / year / month) -> owner table (deals, deal value, target, progress, % of target)
//   -> "N Deals" table underneath. Click an owner to see only their deals.

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthOf = (r) => Number(r.start_date.slice(5, 7)) - 1;

function ownerKey(r) {
  if (r.level === "ORGANIZATION") return ["company", "Company"];
  if (r.level === "EMPLOYEE") return [`e${r.employee_id}`, r.employee || `Employee ${r.employee_id}`];
  if (r.level === "TEAM") return [`t${r.team_id ?? r.team}`, r.team || "Team"];
  if (r.level === "PROJECT") return [`p${r.project}`, r.project || "Project"];
  return [r.level, pretty(r.level)];
}

export default function AssignedTargets({ canEdit = false, onEdit, onNew, reloadKey = 0 }) {
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [typeName, setTypeName] = useState("");
  const [month, setMonth] = useState("all");
  const [pick, setPick] = useState("");           // owner key whose deals are shown ("" = everyone)
  const [tick, setTick] = useState(0);
  const [s, setS] = useState({ loading: true, error: "", rows: [] });
  const [deals, setDeals] = useState({ loading: false, byRow: {}, error: "" });

  useEffect(() => {
    let alive = true;
    setS((o) => ({ ...o, loading: true, error: "" }));
    (async () => {
      try {
        const [dash, drafts] = await Promise.all([
          targetService.dashboard({ date_from: `${year}-01-01`, date_to: `${year}-12-31` }),
          loadDrafts(year),
        ]);
        if (alive) setS({ loading: false, error: "", rows: [...(dash?.targets || []), ...drafts] });
      } catch (e) {
        if (alive) setS((o) => ({ ...o, loading: false, error: e.message }));
      }
    })();
    return () => { alive = false; };
  }, [year, tick, reloadKey]);

  const monthly = useMemo(
    () => s.rows.filter((r) => r.period === "MONTHLY" && r.start_date.startsWith(`${year}-`)),
    [s.rows, year]);
  const typeOptions = useMemo(() => [...new Set(monthly.map((r) => r.target_type))], [monthly]);
  useEffect(() => { if (!typeName || !typeOptions.includes(typeName)) setTypeName(typeOptions[0] || ""); }, [typeOptions, typeName]);

  // rows for the chosen type + month
  const rows = useMemo(
    () => monthly.filter((r) => r.target_type === typeName && (month === "all" || monthOf(r) === Number(month))),
    [monthly, typeName, month]);

  // Won / open deals behind every live row. A deal is claimed once: rows distributed to staff go first,
  // so a team lead's row (which also counts its staff's deals) doesn't take them over.
  const liveRows = useMemo(
    () => rows.filter((r) => r.status !== "DRAFT" && r.target_amount != null)
      .sort((a, b) => (b.parent ? 1 : 0) - (a.parent ? 1 : 0)),
    [rows]);
  useEffect(() => {
    let alive = true;
    if (!liveRows.length) { setDeals({ loading: false, byRow: {}, error: "" }); return undefined; }
    setDeals((d) => ({ ...d, loading: true }));
    let error = "";
    Promise.all(liveRows.map((r) => targetService.deals(r.id).then((d) => [r.id, d]).catch((e) => { error ||= e.message; return [r.id, null]; })))
      .then((pairs) => { if (alive) setDeals({ loading: false, byRow: Object.fromEntries(pairs), error }); });
    return () => { alive = false; };
  }, [liveRows]);

  const { owners, dealList } = useMemo(() => {
    const map = new Map();
    const rowOwner = new Map(rows.map((r) => [r.id, ownerKey(r)[0]]));
    rows.forEach((r) => {
      const [key, name] = ownerKey(r);
      if (!map.has(key)) map.set(key, { key, name, role: r.role, level: r.level, employeeId: r.employee_id, amount: 0, drafts: 0, total: 0, won: 0, wonValue: 0, parentKey: "", kids: [] });
      const o = map.get(key);
      o.amount += num(r.target_amount);
      o.total += 1;
      if (r.status === "DRAFT") o.drafts += 1;
      const pk = r.parent != null ? rowOwner.get(r.parent) : "";
      if (pk && pk !== key) o.parentKey = pk;      // this owner's target was distributed from pk's target
    });
    const seen = new Set();
    const list = [];
    liveRows.forEach((r) => {
      const [key, name] = ownerKey(r);
      const d = deals.byRow[r.id];
      if (!d) return;
      [["won", d.won], ["open", d.open]].forEach(([kind, arr]) => (arr || []).forEach((x) => {
        if (seen.has(x.id)) return;
        seen.add(x.id);
        list.push({ ...x, owner: name, ownerKey: key, kind });
        if (kind === "won") { const o = map.get(key); o.won += 1; o.wonValue += num(x.value); }
      }));
    });
    list.sort((a, b) => String(a.close_date).localeCompare(String(b.close_date)));
    const byName = (x, y) => (x.key === "company" ? -1 : y.key === "company" ? 1 : x.name.localeCompare(y.name));
    // nest distributed owners under the owner they were split from; a lead's totals include their team's
    map.forEach((o) => { if (o.parentKey && map.has(o.parentKey)) map.get(o.parentKey).kids.push(o); else o.parentKey = ""; });
    const roll = (o) => {
      o.kids.sort(byName);
      o.own = { won: o.won, wonValue: o.wonValue };
      o.kids.forEach((k) => { roll(k); o.won += k.won; o.wonValue += k.wonValue; });
      o.given = o.kids.reduce((t, k) => t + k.amount, 0);
    };
    const top = [...map.values()].filter((o) => !o.parentKey).sort(byName);
    top.forEach(roll);
    return { owners: top, dealList: list };
  }, [rows, liveRows, deals]);

  const [closed, setClosed] = useState({});         // owner keys whose staff are collapsed
  const keysUnder = (o) => [o.key, ...o.kids.flatMap(keysUnder)];

  const flat = (list) => list.flatMap((o) => [o, ...flat(o.kids)]);
  const pickedKeys = useMemo(() => { const o = flat(owners).find((x) => x.key === pick); return o ? new Set(keysUnder(o)) : null; }, [owners, pick]); // eslint-disable-line
  const shownDeals = pickedKeys ? dealList.filter((d) => pickedKeys.has(d.ownerKey)) : dealList;
  const hints = [...new Set(liveRows.map((r) => deals.byRow[r.id]?.hint).filter(Boolean))];
  const statusOf = (o) => (o.drafts === 0 ? "Live" : o.drafts === o.total ? "Draft" : "Part draft");
  // Target flow: Draft -> Live (nothing won yet) -> In progress (some won) -> Achieved (won value reached the target)
  const flowOf = (o) => {
    const st = statusOf(o);
    if (st === "Draft") return ["Draft", "DRAFT"];
    if (st === "Part draft") return ["Part draft", "PARTIALLY_ACHIEVED"];
    if (o.amount > 0 && o.wonValue >= o.amount) return ["Achieved", "ACHIEVED"];
    if (o.wonValue > 0) return ["In progress", "IN_PROGRESS"];
    return ["Live", "ACTIVE"];
  };
  // Summary of everything on screen (type / year / month filters). Top-level owners already include their distributed staff.
  const kpi = useMemo(() => {
    const all = flat(owners);
    const live = all.filter((o) => o.drafts < o.total);
    const assigned = owners.reduce((t, o) => t + o.amount, 0);
    const achieved = owners.reduce((t, o) => t + o.wonValue, 0);
    return {
      active: rows.filter((r) => r.status !== "DRAFT" && r.status !== "CANCELLED").length,
      drafts: rows.filter((r) => r.status === "DRAFT").length,
      owners: all.length,
      reached: live.filter((o) => o.amount > 0 && o.wonValue >= o.amount).length,
      assigned, achieved,
      remaining: Math.max(0, assigned - achieved),
      over: Math.max(0, achieved - assigned),
      p: assigned > 0 ? (achieved / assigned) * 100 : 0,
      won: dealList.filter((d) => d.kind === "won").length,
      open: dealList.filter((d) => d.kind === "open").length,
      openValue: dealList.filter((d) => d.kind === "open").reduce((t, d) => t + num(d.value), 0),
    };
  }, [owners, rows, dealList]); // eslint-disable-line
  const busy = deals.loading;

  return (
    <div className="tm4">
      <div className="tm4-bar">
        <div className="tm4-bar-left">
          {typeOptions.length > 1 && (
            <select className="cd-sel" aria-label="Target type" value={typeName} onChange={(e) => setTypeName(e.target.value)}>
              {typeOptions.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          )}
          <select className="cd-sel" aria-label="Year" value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {[-2, -1, 0, 1, 2].map((d) => <option key={d} value={thisYear + d}>{thisYear + d}</option>)}
          </select>
          <select className="cd-sel" aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)}>
            <option value="all">All</option>
            {MON.map((m, i) => <option key={m} value={i}>{m}</option>)}
          </select>
        </div>
      </div>

      {s.error && <ErrorState message={s.error} onRetry={() => setTick((t) => t + 1)} />}
      {!deals.loading && deals.error && <ErrorState message={`Deals could not be loaded: ${deals.error}`} onRetry={() => setTick((t) => t + 1)} />}
      {s.loading ? <div className="cd-card"><Skeleton rows={4} h={26} /></div> : (
        <>
          <div className="tm4-kpis">
            <div className="tm4-kpi"><small>Active targets</small><strong>{kpi.active}</strong>
              <span>{kpi.owners} owner{kpi.owners === 1 ? "" : "s"}{kpi.drafts > 0 ? ` · ${kpi.drafts} draft` : ""}</span></div>
            <div className="tm4-kpi"><small>Assigned target</small><strong>{money(kpi.assigned)}</strong>
              <span>{kpi.reached} of {kpi.owners} achieved</span></div>
            <div className="tm4-kpi good"><small>Achieved (won)</small><strong>{busy ? "…" : money(kpi.achieved)}</strong>
              <span>{busy ? " " : `${kpi.won} won deal${kpi.won === 1 ? "" : "s"} · ${pct(kpi.p)} of target`}</span></div>
            <div className={`tm4-kpi${!busy && kpi.assigned > 0 && kpi.remaining === 0 ? " good" : " warn"}`}>
              <small>{!busy && kpi.assigned > 0 && kpi.remaining === 0 ? "Target exceeded by" : "Remaining target"}</small>
              <strong>{busy ? "…" : money(kpi.remaining > 0 ? kpi.remaining : kpi.over)}</strong>
              <span>{kpi.remaining > 0 ? "still to be closed" : kpi.assigned > 0 ? "all targets reached" : "no target set"}</span></div>
            <div className="tm4-kpi"><small>Open pipeline</small><strong>{busy ? "…" : money(kpi.openValue)}</strong>
              <span>{busy ? " " : `${kpi.open} open deal${kpi.open === 1 ? "" : "s"}`}</span></div>
          </div>

          <div className="tm4-card">
            <div className="tm4-row tm4-head">
              <span>Owner</span><span className="r">Deals</span><span className="r">Deal value</span>
              <span className="r">Target</span><span className="r">Remaining</span><span>Progress</span><span className="r">% of target</span>
              <span className="r">
                {canEdit && <button type="button" className="cd-btn sm" onClick={onNew}>Set target</button>}
              </span>
            </div>
            {owners.length === 0 && (
              <div className="tm4-empty">No targets assigned for {year} yet.</div>
            )}
            {(function renderRows(list, depth) {
              return list.map((o) => {
                const p = o.amount > 0 ? (o.wonValue / o.amount) * 100 : 0;
                const status = statusOf(o);
                const [flowLabel, flowClass] = flowOf(o);
                const left = Math.max(0, o.amount - o.wonValue);
                const open = !closed[o.key];
                return (
                  <div key={o.key} className={`tm4-group${depth ? " sub" : ""}`}>
                    <div className={`tm4-row tm4-owner${pick === o.key ? " on" : ""}${depth ? " tm4-kid" : ""}`}
                      role="button" tabIndex={0}
                      onClick={() => setPick(pick === o.key ? "" : o.key)}
                      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setPick(pick === o.key ? "" : o.key)}>
                      <span className="tm4-who" style={{ paddingLeft: depth * 28 }}>
                        {o.kids.length > 0 ? (
                          <button type="button" className="tm4-tog" aria-label={open ? "Collapse" : "Expand"}
                            onClick={(e) => { e.stopPropagation(); setClosed((c) => ({ ...c, [o.key]: open })); }}>{open ? "▾" : "▸"}</button>
                        ) : <span className="tm4-tog" />}
                        <Avatar name={o.name} /><span className="tm3-nm">{o.name}</span>
                        <span className="tm-hint">{ROLE_LABEL[o.role] || (o.key === "company" ? "" : pretty(o.level))}</span>
                        <span className={`tm-pill ${flowClass}`}>{flowLabel}</span>
                        {o.kids.length > 0 && (
                          <small className="tm4-split" title="Amount this person has split among their team">
                            Distributed {money(o.given)} of {money(o.amount)} · {o.kids.length} staff
                          </small>
                        )}
                      </span>
                      <span className="r">{status === "Draft" ? "–" : o.won}</span>
                      <span className="r">{status === "Draft" ? "–" : money(o.wonValue)}</span>
                      <span className="r"><strong>{o.amount > 0 ? money(o.amount) : "–"}</strong></span>
                      <span className="r">{status === "Draft" || !(o.amount > 0) ? "–" : left > 0 ? money(left) : <span className="tm4-done">Achieved</span>}</span>
                      <span>
                        <div className="tm-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p)}>
                          <div className={`tm-fill ${toneOf(p)}`} style={{ width: `${Math.min(100, p)}%` }} />
                        </div>
                      </span>
                      <span className="r">{o.amount > 0 && status !== "Draft" ? pct(p) : "–"}</span>
                      <span className="r">
                        {canEdit && o.level !== "TEAM" && o.level !== "PROJECT" && (
                          <button type="button" className="cd-btn ghost sm"
                            onClick={(e) => { e.stopPropagation(); onEdit?.(o.key === "company" ? "company" : o.employeeId); }}>Edit</button>
                        )}
                      </span>
                    </div>
                    {open && o.kids.length > 0 && renderRows(o.kids, depth + 1)}
                  </div>
                );
              });
            })(owners, 0)}
          </div>

          <h3 className="tm4-title">{deals.loading ? "…" : shownDeals.length} Deals</h3>
          <div className="tm4-deals">
            <div className="tm4-drow tm4-dhead"><span>Name</span><span>Value</span><span>Owner</span><span>Deal stage</span><span>Close date</span></div>
            {deals.loading
              ? <div className="tm4-empty"><Skeleton rows={2} h={18} /></div>
              : shownDeals.length === 0
                ? <div className="tm4-empty">No deals{hints.length > 0 && <small style={{ display: "block", marginTop: 6 }}>{hints.join(" ")}</small>}</div>
                : shownDeals.map((d) => (
                  <div key={`${d.kind}${d.id}`} className="tm4-drow">
                    <span>{d.name}</span><span>{money(d.value)}</span><span>{d.owner}</span>
                    <span><span className={`tm-pill ${d.kind === "won" ? "ACHIEVED" : "IN_PROGRESS"}`}>{pretty(d.stage)}</span></span>
                    <span>{fmtDate(d.close_date)}</span>
                  </div>
                ))}
          </div>
        </>
      )}
    </div>
  );
}