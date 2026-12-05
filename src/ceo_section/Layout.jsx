import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { PRODUCT_LABELS } from "../components/loginpage/crmAuth";
import { findCrumb, visibleGroups } from "./menu";
import { actionLabel, api, fmtDateTime, useLoad } from "./orgApi";
import { EmptyState, ErrorState, LoadingState, useDismiss } from "./ui";
import ChangePassword from "./pages/ChangePassword";
import { Icon } from "./icons";

function Sidebar({ groups, session, open, collapsed, onToggleCollapse, onExpand, onNavigate }) {
  const { pathname } = useLocation();
  const [toggled, setToggled] = useState({});
  return (
    <aside className={`cd-side ${open ? "open" : ""}`} aria-label="Main menu">
      <div className="cd-side-head">
        <span className="cd-logo" aria-hidden="true">{String(session.user.client_id || "T").slice(0, 2).toUpperCase()}</span>
        <div className="cd-brand">
          <strong>Trellisco CRM</strong>
          <small>{session.user.client_id}</small>
        </div>
        <button type="button" className="cd-collapse" aria-label={collapsed ? "Expand menu" : "Collapse menu"} onClick={onToggleCollapse}>
          <Icon name="chevron" size={18} />
        </button>
      </div>
      {groups.map((g) => {
        if (g.items.length === 1 && g.items[0].label === g.label) {
          const only = g.items[0];
          return (
            <NavLink key={g.id} to={only.path} end={only.path === "/dashboard"} onClick={onNavigate}
              className={({ isActive }) => `cd-grp-btn cd-grp-link ${isActive ? "on" : ""}`}
              title={g.label}>
              <span className="cd-grp-ico"><Icon name={g.id} /></span>
              <span className="cd-grp-txt">{g.label}</span>
            </NavLink>
          );
        }
        const hasActive = g.items.some((i) => pathname === i.path || pathname.startsWith(`${i.path}/`));
        const expanded = toggled[g.id] ?? hasActive;
        return (
          <div key={g.id}>
            <button type="button" className="cd-grp-btn" aria-expanded={expanded} title={g.label}
              onClick={() => { if (collapsed) { onExpand(); setToggled({ ...toggled, [g.id]: true }); } else setToggled({ ...toggled, [g.id]: !expanded }); }}>
              <span className="cd-grp-ico"><Icon name={g.id} /></span>
              <span className="cd-grp-txt">{g.label}</span>
              <span className="cd-grp-chev" aria-hidden="true" />
            </button>
            {expanded && (
              <ul className="cd-sublist">
                {g.items.map((i) => (
                  <li key={i.path}>
                    {i.ready ? (
                      <NavLink to={i.path} end={g.items.some((o) => o !== i && o.path.startsWith(`${i.path}/`))} className={({ isActive }) => `cd-nav ${isActive ? "on" : ""}`} onClick={onNavigate}>
                        {i.label}
                      </NavLink>
                    ) : (
                      <span className="cd-nav soon" aria-disabled="true">{i.label}<small>Soon</small></span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </aside>
  );
}

// Recent administrative activity. Real notifications arrive with the Notifications module.
function ActivityPanel({ perms }) {
  const allowed = !!perms["dashboard.view"] && !!perms["user_management.view"];
  const { data, error, loading, reload } = useLoad(
    () => (allowed ? api("/dashboard/stats/") : Promise.resolve({ activity: [] })), [allowed]
  );
  return (
    <div className="cd-pop" role="region" aria-label="Recent activity">
      <h3>Recent activity</h3>
      {loading && <LoadingState />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && !data.activity.length && (
        <EmptyState title="Nothing yet" hint={allowed ? "Actions taken in your organization will show up here." : "Activity is not available for your role."} />
      )}
      {data && data.activity.length > 0 && (
        <ul className="cd-feed">
          {data.activity.map((a, i) => (
            <li key={i}>{actionLabel(a.action)}<small>{a.actor} · {fmtDateTime(a.when)}</small></li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ProfileMenu({ me, session, onChangePassword, onSignOut, onClose }) {
  const e = me.employee;
  const name = `${e.first_name} ${e.last_name}`.trim() || e.username;
  return (
    <div className="cd-pop" role="menu">
      <div className="cd-pop-id">
        <strong>{name}</strong>
        {e.role?.name} · {e.employee_id}<br />
        {e.email}<br />
        {PRODUCT_LABELS[session.product] || session.product}
      </div>
      <button type="button" className="cd-item" role="menuitem" onClick={() => { onClose(); onChangePassword(); }}>Change password</button>
      <button type="button" className="cd-item" role="menuitem" onClick={onSignOut}>Sign out</button>
    </div>
  );
}

export default function Layout({ me, session, onSignOut }) {
  const { pathname } = useLocation();
  const perms = me.permissions;
  const groups = visibleGroups(perms);
  const crumb = findCrumb(pathname);
  const [navOpen, setNavOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [popup, setPopup] = useState(null); // "activity" | "profile" | null
  const [showPw, setShowPw] = useState(false);
  const popRef = useRef(null);
  useDismiss(popRef, () => setPopup(null), !!popup);
  useEffect(() => { setNavOpen(false); setPopup(null); }, [pathname]);

  const e = me.employee;
  const name = `${e.first_name} ${e.last_name}`.trim() || e.username;
  const initials = `${(e.first_name || e.username || "?")[0]}${(e.last_name || "")[0] || ""}`.toUpperCase();

  return (
    <div className={`cd-root ${collapsed ? "collapsed" : ""}`}>
      <Sidebar groups={groups} session={session} open={navOpen} collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)} onExpand={() => setCollapsed(false)} onNavigate={() => setNavOpen(false)} />
      <div className={`cd-backdrop ${navOpen ? "open" : ""}`} onClick={() => setNavOpen(false)} />
      <div className="cd-body">
        <header className="cd-top">
          <button type="button" className="cd-icon-btn cd-burger" aria-label="Open menu" aria-expanded={navOpen} onClick={() => setNavOpen(true)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
          </button>
          <nav className="cd-crumbs" aria-label="Breadcrumb">
            <ol>
              <li><Link to="/dashboard">Organization</Link></li>
              {crumb && <li>{crumb.group}</li>}
              {crumb && crumb.item !== crumb.group && <li aria-current="page">{crumb.item}</li>}
            </ol>
          </nav>
          <div className="cd-anchor" ref={popup === "activity" ? popRef : null}>
            <button type="button" className="cd-icon-btn" aria-label="Recent activity" aria-expanded={popup === "activity"}
              onClick={() => setPopup(popup === "activity" ? null : "activity")}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0" /></svg>
            </button>
            {popup === "activity" && <ActivityPanel perms={perms} />}
          </div>
          <div className="cd-anchor" ref={popup === "profile" ? popRef : null}>
            <button type="button" className="cd-me-btn" aria-haspopup="menu" aria-expanded={popup === "profile"}
              onClick={() => setPopup(popup === "profile" ? null : "profile")}>
              <span className="cd-avatar" aria-hidden="true">{initials}</span>
              <span className="cd-me-name">{name}</span>
            </button>
            {popup === "profile" && (
              <ProfileMenu me={me} session={session} onClose={() => setPopup(null)}
                onChangePassword={() => setShowPw(true)} onSignOut={onSignOut} />
            )}
          </div>
        </header>
        <main className="cd-main">
          <Outlet context={{ me, perms }} />
        </main>
      </div>
      {showPw && <ChangePassword onClose={() => setShowPw(false)} />}
    </div>
  );
}