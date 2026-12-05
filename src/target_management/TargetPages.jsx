import { useEffect, useMemo, useState } from "react";
import { Navigate, Outlet, useOutletContext } from "react-router-dom";
import { targetService } from "./targetService";
import YearlyPlanner from "./YearlyPlanner";
import {
  EmployeeDrawer, EmptyState, fmtCount, ErrorState, Leaderboard, PeriodModal, PeriodSelector, ProgressBar, ProgressRing,
  Skeleton, StageTile, StatCard, TargetInputRow, TargetTable, TargetVsAchievedChart, Toasts, UnallocatedBadge, DealsTable,
} from "./TargetComponents";
import { LEADERS, TARGETS_BASE, TargetsProvider, fmtDate, money, num, pct, short, toneOf, todayIso, useDebounced, useTargets } from "./TargetsContext";

// ---------- layout + guard ----------
export function TargetsLayout() {
  const outlet = useOutletContext();   // keep the app's perms flowing to child routes
  return <TargetsProvider><Shell outlet={outlet} /></TargetsProvider>;
}

function Shell({ outlet }) {
  const { isManager, isLead, openPeriodModal, modal, closeModal } = useTargets();
  const [planner, setPlanner] = useState(false);
  return (
    <>
      <div className="cd-page-head tm2-head">
        <div>
          <h1>Targets</h1>
          <p className="cd-sub">Revenue targets, tracked from won and open deals.</p>
        </div>
        <div className="tm2-head-actions">
          <PeriodSelector />
          {(isManager || isLead) && <button type="button" className="cd-btn ghost" onClick={() => setPlanner(true)}>Yearly planner</button>}
          {isManager && <button type="button" className="cd-btn" onClick={() => openPeriodModal()}>New period</button>}
        </div>
      </div>
      <Outlet context={outlet} />
      {modal && <PeriodModal row={modal.row} onClose={closeModal} />}
      {planner && <YearlyPlanner onClose={() => setPlanner(false)} />}
      <Toasts />
    </>
  );
}

export function Guard({ allow, children }) {
  const { ready, role } = useTargets();
  if (!ready) return <div className="cd-card"><Skeleton rows={4} /></div>;
  if (!allow.includes(role)) return <Navigate to={`${TARGETS_BASE}/my`} replace />;
  return children;
}

// ---------- shared data hook: every target in the selected period, with progress ----------
function useDashboard() {
  const { period, version, refresh, notify } = useTargets();
  const [s, setS] = useState({ data: null, loading: true, error: "" });
  useEffect(() => {
    if (!period) return undefined;
    let live = true;
    setS((o) => ({ ...o, loading: true, error: "" }));
    targetService.dashboard({ date_from: period.start, date_to: period.end, exact: 1 })
      .then((d) => live && setS({ data: d, loading: false, error: "" }))
      .catch((e) => { if (live) { setS({ data: null, loading: false, error: e.message }); notify(e.message, "bad"); } });
    return () => { live = false; };
  }, [period?.key, version]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...s, retry: refresh };
}

const NoTargets = ({ label }) => {
  const { isManager, openPeriodModal } = useTargets();
  return (
    <EmptyState title={`No targets for ${label}`}
      action={isManager ? <button type="button" className="cd-btn" onClick={() => openPeriodModal()}>New period</button> : null}>
      {isManager ? "Create a period to set the company target, then distribute it from Set targets." : "Nothing has been assigned to you or your team for this period yet."}
    </EmptyState>
  );
};

// rows whose parent is not in the set: counting only these never double counts (a parent already includes its children's work)
const rootsOf = (rows) => { const ids = new Set(rows.map((r) => r.id)); return rows.filter((r) => !ids.has(r.parent)); };
const totalsOf = (rows) => {
  const roots = rootsOf(rows);
  const target = roots.reduce((s, r) => s + num(r.target_amount), 0);
  const achieved = roots.reduce((s, r) => s + num(r.amount_actual), 0);
  const pending = roots.reduce((s, r) => s + num(r.amount_pending), 0);
  return { target, achieved, pending, pct: target ? (achieved / target) * 100 : 0, gap: Math.max(target - achieved, 0) };
};
const ownerName = (r) => r.employee || r.team || r.project || r.name;

// ---------- VIEW 1: dashboard ----------
export function TargetsDashboard() {
  const { period, isLead } = useTargets();
  const { data, loading, error, retry } = useDashboard();
  const [owner, setOwner] = useState("");
  const [split, setSplit] = useState(isLead);

  const all = useMemo(() => (data?.targets || []).filter((r) => r.target_amount !== null && r.target_amount !== undefined), [data]);
  const subset = useMemo(() => {
    if (!owner) return all;
    const keep = new Set([Number(owner)]);
    let grew = true;
    while (grew) { grew = false; all.forEach((r) => { if (keep.has(r.parent) && !keep.has(r.id)) { keep.add(r.id); grew = true; } }); }
    return all.filter((r) => keep.has(r.id));
  }, [all, owner]);

  const t = totalsOf(subset);
  const byId = new Map(subset.map((r) => [r.id, r]));
  const chart = subset
    .filter((r) => r.level !== "ORGANIZATION")
    .filter((r) => (split ? !subset.some((x) => x.parent === r.id) : byId.get(r.parent)?.level !== "EMPLOYEE"))
    .map((r) => ({ id: r.id, name: ownerName(r), target: num(r.target_amount), achieved: num(r.amount_actual) }));
  const leaders = subset
    .filter((r) => r.level === "EMPLOYEE" && !subset.some((x) => x.parent === r.id))
    .map((r) => ({ id: r.id, name: ownerName(r), pct: num(r.amount_attainment_percentage) }))
    .sort((a, b) => b.pct - a.pct).slice(0, 5);
  const teams = all.filter((r) => r.role === "TEAM_LEAD");
  const pipe = data?.pipeline || {};
  const stage = (k) => pipe[k] || { value: 0, count: 0 };
  const amountErrors = all.filter((r) => r.amount_error);

  if (loading || !period) return (<><div className="cd-kpis">{[1, 2, 3, 4].map((i) => <div key={i} className="cd-card"><Skeleton rows={2} /></div>)}</div><div className="cd-card"><Skeleton rows={5} h={22} /></div></>);
  if (error) return <ErrorState message={error} onRetry={retry} />;
  if (!all.length) return <NoTargets label={period.label} />;

  return (
    <>
      <div className="tm2-filters">
        <select className="cd-sel" aria-label="Team or manager" value={owner} onChange={(e) => setOwner(e.target.value)}>
          <option value="">All teams</option>
          {teams.map((r) => <option key={r.id} value={r.id}>{ownerName(r)}</option>)}
        </select>
        <label className="tm2-switch">
          <input type="checkbox" checked={split} onChange={(e) => setSplit(e.target.checked)} /> Split by owner
        </label>
      </div>
      {amountErrors.length > 0 && <div className="cd-msg warn" role="status"><span>Revenue could not be calculated for {amountErrors.length} target(s): {amountErrors[0].amount_error}</span></div>}

      <section className="cd-kpis" aria-label="Summary">
        <StatCard label="Total target" value={money(t.target)} sub={short(t.target)} />
        <StatCard label="Achieved" value={money(t.achieved)} sub={short(t.achieved)} />
        <StatCard label="Pending pipeline" value={money(t.pending)} sub={short(t.pending)} />
        <StatCard label="Attainment" value={pct(t.pct)} tone={toneOf(t.pct)} sub={`Gap ${short(t.gap)}`} />
      </section>

      <section className="cd-card" aria-label="Deal stages">
        <h2 style={{ marginTop: 0 }}>Pipeline by stage</h2>
        <div className="tm2-stages">
          <StageTile tone="discovery" label="Discovery" value={short(stage("discovery").value)} count={stage("discovery").count} />
          <StageTile tone="proposal" label="Proposal" value={short(stage("proposal").value)} count={stage("proposal").count} />
          <StageTile tone="negotiation" label="Negotiation" value={short(stage("negotiation").value)} count={stage("negotiation").count} />
          <StageTile tone="won" label="Won" value={short(stage("won").value)} count={stage("won").count} />
          <StageTile tone="attain" label="From target" value={pct(t.pct)} />
        </div>
        {owner && <p className="tm-hint">Stage values cover everyone you can see, whichever team is selected.</p>}
      </section>

      <div className="tm2-grid2">
        <section className="cd-card">
          <h2 style={{ marginTop: 0 }}>Target vs achieved</h2>
          <p className="tm-hint">{split ? "One pair of bars per person." : "One pair of bars per team lead; each includes their team's deals."}</p>
          {chart.length ? <TargetVsAchievedChart data={chart} /> : <p className="cd-state">Nothing to chart yet.</p>}
        </section>
        <section className="cd-card">
          <h2 style={{ marginTop: 0 }}>Top performers</h2>
          <Leaderboard rows={leaders} />
        </section>
      </div>
    </>
  );
}

// ---------- VIEW 2: set targets (each owner gets a count AND an amount) ----------
const splitEvenly = (total, n) => {
  const paise = Math.round(total * 100);
  const base = Math.floor(paise / n);
  const extra = paise - base * n;
  return Array.from({ length: n }, (_, i) => ((base + (i < extra ? 1 : 0)) / 100).toFixed(2));
};

export function SetTargets() {
  const { period, caps, isManager, version, refresh, notify, openPeriodModal } = useTargets();
  const [st, setSt] = useState({ loading: true, error: "", rows: [], parent: null, dist: null, opts: null });
  const [edits, setEdits] = useState({});               // employee id -> { a: amount text, v: count text }
  const [total, setTotal] = useState({ a: "", v: "" }); // company target (manager only)
  const [open, setOpen] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => { setEdits({}); }, [period?.key]);
  useEffect(() => {
    if (!period) return undefined;
    let live = true;
    setSt((o) => ({ ...o, loading: true, error: "" }));
    (async () => {
      try {
        const [dash, opts] = await Promise.all([
          targetService.dashboard({ date_from: period.start, date_to: period.end, exact: 1 }), targetService.options()]);
        const rows = dash.targets || [];
        const parent = isManager
          ? rows.find((r) => r.level === "ORGANIZATION")
          : rows.find((r) => r.level === "EMPLOYEE" && r.employee_id === caps.me_id);
        const dist = parent ? await targetService.distribution(parent.id) : null;
        if (!live) return;
        setSt({ loading: false, error: "", rows, parent, dist, opts });
        setTotal({ a: parent?.target_amount ?? "", v: parent?.target ?? "" });
      } catch (e) {
        if (live) { setSt((o) => ({ ...o, loading: false, error: e.message })); notify(e.message, "bad"); }
      }
    })();
    return () => { live = false; };
  }, [period?.key, version]); // eslint-disable-line react-hooks/exhaustive-deps

  const { parent, dist, rows, opts } = st;
  const rowById = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);
  const candidates = useMemo(() => {
    if (!parent || !opts) return [];
    const assignable = new Map((opts.employees || []).map((e) => [e.id, e]));
    const kids = new Map((dist?.children || []).map((ch) => [ch.employee, ch]));
    const pool = dist?.eligible_members?.length ? dist.eligible_members.map((m) => m.id).filter((id) => assignable.has(id)) : [...assignable.keys()];
    return [...new Set([...pool, ...kids.keys()])].map((id) => {
      const child = kids.get(id) || null;
      const row = child ? rowById.get(child.id) : null;
      return {
        id, child, savedAmount: child ? num(child.target_amount) : 0, savedCount: child ? num(child.target_value) : 0,
        name: assignable.get(id)?.name || child?.employee_name || `Employee ${id}`,
        role: assignable.get(id)?.role || row?.role, status: row?.status || child?.calculated_status || child?.status,
      };
    }).sort((a, b) => a.name.localeCompare(b.name));
  }, [parent, opts, dist, rowById]);

  const amt = (c) => edits[c.id]?.a ?? (c.savedAmount ? String(c.savedAmount) : "");
  const cnt = (c) => edits[c.id]?.v ?? (c.savedCount ? String(c.savedCount) : "");
  const setEdit = (id, k, v) => setEdits((o) => ({ ...o, [id]: { ...o[id], [k]: v } }));

  const hasAmount = !!parent && parent.target_amount !== null && parent.target_amount !== undefined;
  const capA = hasAmount ? (isManager ? num(total.a) : num(parent.target_amount)) : null;
  const capV = parent ? (isManager ? num(total.v) : num(parent.target)) : 0;
  const unA = hasAmount ? capA - candidates.reduce((s, c) => s + num(amt(c)), 0) : null;
  const unV = capV - candidates.reduce((s, c) => s + num(cnt(c)), 0);
  const over = (unA !== null && unA < -0.005) || unV < -0.005;
  const isChanged = (c) => num(amt(c)) !== c.savedAmount || num(cnt(c)) !== c.savedCount;
  const changed = candidates.filter(isChanged);
  const badRow = candidates.some((c) => (c.child || num(amt(c)) > 0) && !(num(cnt(c)) > 0) && isChanged(c));   // every slice needs a count
  const totalDirty = !!parent && isManager && (num(total.a) !== num(parent.target_amount) || num(total.v) !== num(parent.target));
  const canEdit = !!dist?.can_distribute;
  const canSave = canEdit && !saving && !over && !badRow && capV > 0 && (changed.length > 0 || totalDirty);
  const me = caps?.me_name || "You";

  const distributeEqually = () => {
    if (!candidates.length) return;
    const a = hasAmount ? splitEvenly(capA, candidates.length) : null;
    const v = splitEvenly(capV, candidates.length);
    setEdits(Object.fromEntries(candidates.map((c, i) => [c.id, { a: a ? a[i] : "", v: v[i] }])));
  };

  const save = async () => {
    setSaving(true);
    try {
      const up = {};
      const down = {};
      if (totalDirty) {
        [["target_amount", num(total.a), num(parent.target_amount)], ["target_value", num(total.v), num(parent.target)]]
          .forEach(([k, n, o]) => { if (n > o) up[k] = n; else if (n < o) down[k] = n; });
      }
      if (Object.keys(up).length) await targetService.update(parent.id, up);   // a bigger company target first
      const kids = changed.filter((c) => c.child);
      for (const pass of ["down", "up"]) {                                       // reductions first so balances never overshoot
        for (const c of kids) {
          const body = {};
          [["target_amount", num(amt(c)), c.savedAmount], ["target_value", num(cnt(c)), c.savedCount]]
            .forEach(([k, n, o]) => { if (pass === "down" ? n < o : n > o) body[k] = n; });
          if (Object.keys(body).length) await targetService.update(c.child.id, body);
        }
      }
      const fresh = changed.filter((c) => !c.child && num(cnt(c)) > 0);
      if (fresh.length) {
        await targetService.distribute(parent.id, {
          allocations: fresh.map((c) => ({ employee: c.id, value: num(cnt(c)), amount: num(amt(c)) })), activate: true });
      }
      if (Object.keys(down).length) await targetService.update(parent.id, down);   // a smaller company target last
      setEdits({});
      notify("Targets saved.");
    } catch (e) {
      notify(e.message, "bad");
    } finally {
      setSaving(false);
      refresh();
    }
  };

  if (st.loading || !period) return <div className="cd-card"><Skeleton rows={6} h={24} /></div>;
  if (st.error) return <ErrorState message={st.error} onRetry={refresh} />;
  if (!parent) return isManager ? <NoTargets label={period.label} /> : <EmptyState title={`No target for ${period.label}`}>Ask your manager to assign you a target for this period.</EmptyState>;

  return (
    <>
      <section className="cd-card tm2-sethead">
        <div>
          <span className="tm-hint">{isManager ? "Company target" : "Your target"} · {period.label}</span>
          {isManager ? (
            <div className="tm-one">
              <input className="cd-in tm2-total" type="number" min="0" step="0.01" inputMode="decimal" aria-label="Company target count" placeholder="Count"
                value={total.v} onChange={(e) => setTotal((o) => ({ ...o, v: e.target.value }))} />
              <input className="cd-in tm2-total" type="number" min="0" step="0.01" inputMode="decimal" aria-label="Company target amount" placeholder="Amount"
                value={total.a} onChange={(e) => setTotal((o) => ({ ...o, a: e.target.value }))} />
            </div>
          ) : <strong className="tm2-big">{fmtCount(num(parent.target))} count{hasAmount ? ` · ${money(parent.target_amount)}` : ""}</strong>}
          {totalDirty && <small className="tm-hint">Was {fmtCount(num(parent.target))} count · {money(parent.target_amount)}; saved with the targets below.</small>}
        </div>
        <UnallocatedBadge amount={unA} count={unV} />
        {isManager && <button type="button" className="cd-btn ghost" onClick={() => openPeriodModal(parent)}>Edit period</button>}
      </section>
      {!canEdit && <div className="cd-msg warn" role="status"><span>You can view this split but not change it.</span></div>}
      {over && <div className="cd-msg bad" role="alert"><span>The counts or amounts add up to more than the total. Lower a value to save.</span></div>}
      {badRow && <div className="cd-msg warn" role="status"><span>Give every owner a count above zero as well as an amount.</span></div>}

      {candidates.length === 0 ? <EmptyState title="Nobody to assign to">There are no people your role can set targets for.</EmptyState> : (
        <section className="cd-card">
          <div className="cd-wrap">
            <table className="cd-table tm2-set">
              <thead><tr><th>Employee</th><th>Role</th><th>Reports to</th><th>Target count</th><th>Target amount</th><th>Allocated to team</th><th>Unallocated</th><th>Status</th></tr></thead>
              <tbody>
                {candidates.map((c) => (
                  <TargetInputRow key={c.id} c={c} reportsTo={me} amount={amt(c)} count={cnt(c)} noAmount={!hasAmount}
                    disabled={!canEdit || saving} dirty={isChanged(c)}
                    onAmount={(v) => setEdit(c.id, "a", v)} onCount={(v) => setEdit(c.id, "v", v)}
                    subs={c.child ? rows.filter((r) => r.parent === c.child.id) : []}
                    expanded={!!open[c.id]} onToggle={() => setOpen((o) => ({ ...o, [c.id]: !o[c.id] }))} />
                ))}
              </tbody>
            </table>
          </div>
          <div className="cd-actions tm2-foot">
            <button type="button" className="cd-btn ghost" onClick={distributeEqually} disabled={!canEdit || saving || capV <= 0}>Distribute equally</button>
            <button type="button" className="cd-btn ghost" onClick={() => { setEdits({}); setTotal({ a: parent.target_amount ?? "", v: parent.target ?? "" }); }} disabled={saving}>Reset</button>
            <button type="button" className="cd-btn" onClick={save} disabled={!canSave}>{saving ? "Saving…" : "Save targets"}</button>
          </div>
        </section>
      )}
    </>
  );
}

// ---------- VIEW 4 (+5): team targets and the employee drawer ----------
const normalise = (r, byId) => {
  const target = num(r.target_amount);
  const achieved = num(r.amount_actual);
  const parent = byId.get(r.parent);
  return {
    id: r.id, parent: r.parent, name: ownerName(r), role: r.role, target, achieved, pending: num(r.amount_pending),
    pct: target ? (achieved / target) * 100 : 0, gap: Math.max(target - achieved, 0),
    reportsTo: parent ? parent.employee || parent.name : "",
  };
};

export function TeamTargets() {
  const { period } = useTargets();
  const { data, loading, error, retry } = useDashboard();
  const [search, setSearch] = useState("");
  const q = useDebounced(search.trim().toLowerCase());
  const [role, setRole] = useState("");
  const [sort, setSort] = useState({ key: "target", dir: "desc" });
  const [picked, setPicked] = useState(null);

  const rows = useMemo(() => {
    const all = data?.targets || [];
    const byId = new Map(all.map((r) => [r.id, r]));
    const list = all.filter((r) => r.level === "EMPLOYEE" && r.target_amount !== null && r.target_amount !== undefined)
      .map((r) => normalise(r, byId))
      .filter((r) => (!role || r.role === role) && (!q || r.name.toLowerCase().includes(q)));
    const dir = sort.dir === "asc" ? 1 : -1;
    return list.sort((a, b) => (typeof a[sort.key] === "string" ? a[sort.key].localeCompare(b[sort.key]) : a[sort.key] - b[sort.key]) * dir);
  }, [data, q, role, sort]);
  const total = useMemo(() => {
    const ids = new Set(rows.map((r) => r.id));
    const roots = rows.filter((r) => !ids.has(r.parent));
    const sum = (k) => roots.reduce((s, r) => s + r[k], 0);
    const target = sum("target");
    return { target, achieved: sum("achieved"), pending: sum("pending"), pct: target ? (sum("achieved") / target) * 100 : 0, gap: Math.max(target - sum("achieved"), 0) };
  }, [rows]);

  if (loading || !period) return <div className="cd-card"><Skeleton rows={6} h={24} /></div>;
  if (error) return <ErrorState message={error} onRetry={retry} />;
  if (!(data?.targets || []).some((r) => r.level === "EMPLOYEE")) return <NoTargets label={period.label} />;

  return (
    <section className="cd-card">
      <div className="tm2-filters">
        <input className="cd-in" type="search" style={{ width: 220 }} aria-label="Search employees" placeholder="Search by name" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="cd-sel" aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="">All roles</option><option value="TEAM_LEAD">Team lead</option><option value="USER">Staff</option>
        </select>
      </div>
      {rows.length === 0 ? <p className="cd-state">No one matches these filters.</p> : (
        <TargetTable rows={rows} total={total} sort={sort} onRow={setPicked}
          onSort={(k) => setSort((s) => (s.key === k ? { key: k, dir: s.dir === "asc" ? "desc" : "asc" } : { key: k, dir: k === "name" || k === "role" ? "asc" : "desc" }))} />
      )}
      <p className="tm-hint">The total counts each team lead once; their figures already include the staff listed under them.</p>
      {picked && <EmployeeDrawer row={picked} onClose={() => setPicked(null)} />}
    </section>
  );
}

// ---------- VIEW 6: my target ----------
export function MyTarget() {
  const { period, caps, notify } = useTargets();
  const { data, loading, error, retry } = useDashboard();
  const [deals, setDeals] = useState(null);
  const mine = (data?.targets || []).filter((r) => r.level === "EMPLOYEE" && r.employee_id === caps?.me_id)
    .sort((a, b) => num(b.target_amount) - num(a.target_amount))[0];

  useEffect(() => {
    setDeals(null);
    if (!mine) return undefined;
    let live = true;
    targetService.deals(mine.id).then((d) => live && setDeals(d))
      .catch((e) => { if (live) { setDeals({ won: [], open: [], error: e.message }); notify(e.message, "bad"); } });
    return () => { live = false; };
  }, [mine?.id, notify]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading || !period) return <div className="cd-card"><Skeleton rows={6} h={24} /></div>;
  if (error) return <ErrorState message={error} onRetry={retry} />;
  if (!mine) return <EmptyState title={`No target for ${period.label}`}>When a target is assigned to you for this period, your progress shows up here.</EmptyState>;

  const hasAmount = mine.target_amount !== null && mine.target_amount !== undefined;
  const target = num(hasAmount ? mine.target_amount : mine.target);
  const achieved = num(hasAmount ? mine.amount_actual : mine.actual);
  const attained = target ? (achieved / target) * 100 : 0;
  const fmt = hasAmount ? money : (v) => String(v);
  const t0 = new Date(`${mine.start_date}T00:00:00`);
  const t1 = new Date(`${mine.end_date}T00:00:00`);
  const now = new Date(`${todayIso()}T00:00:00`);
  const day = 86400000;
  const elapsed = Math.min(100, Math.max(0, ((now - t0) / day + 1) / ((t1 - t0) / day + 1) * 100));
  const daysLeft = Math.max(Math.round((t1 - now) / day), 0);
  const pace = attained >= 100 ? ["done", "Target met"] : attained >= elapsed ? ["done", "On track"] : ["red", "Behind"];

  return (
    <>
      {!hasAmount && <div className="cd-msg warn" role="status"><span>This target has no revenue amount, so progress shows the count.</span></div>}
      <section className="cd-card tm2-my">
        <ProgressRing value={attained} />
        <div className="tm2-my-side">
          <div className="cd-kpis tm2-my-cards">
            <StatCard label="Target" value={fmt(target)} />
            <StatCard label="Achieved" value={fmt(achieved)} />
            <StatCard label="Remaining" value={fmt(Math.max(target - achieved, 0))} />
            <StatCard label="Days left" value={daysLeft} sub={`Ends ${fmtDate(mine.end_date)}`} />
          </div>
          <div className="tm2-pace">
            <span className={`tm2-pace-pill ${pace[0]}`}>{pace[1]}</span>
            <span className="tm-hint">{pct(attained)} achieved, {pct(elapsed)} of the period elapsed</span>
            <ProgressBar value={elapsed} label="Period elapsed" />
          </div>
        </div>
      </section>
      <section className="cd-card">
        <h2 style={{ marginTop: 0 }}>Won deals this period</h2>
        <DealsTable rows={deals?.won} loading={!deals} empty={deals?.error || "No won deals yet this period."} />
      </section>
      <section className="cd-card">
        <h2 style={{ marginTop: 0 }}>Open deals closing this period</h2>
        <DealsTable rows={deals?.open} loading={!deals} empty={deals?.error || "No open deals are due to close this period."} />
      </section>
    </>
  );
}

export { LEADERS };