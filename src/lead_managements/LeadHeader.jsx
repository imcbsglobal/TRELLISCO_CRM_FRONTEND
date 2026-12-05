import { Link, useOutletContext } from "react-router-dom";

const BASE = "/dashboard/lead-management";

// Page title + view tabs, like monday's "Leads | Main table | Lead submission form | Table".
export default function LeadHeader({ active = "", title = "Leads" }) {
  const { perms } = useOutletContext();
  const tabs = [
    ["main", "Main table", `${BASE}/leads`, null],
    ["form", "Lead submission form", `${BASE}/new`, "lead_management.create"],
    ["table", "Table", `${BASE}/leads?view=table`, null],
  ].filter(([, , , perm]) => !perm || perms[perm]);
  return (
    <header className="lh">
      <h1 className="lh-title">{title}</h1>
      <nav className="lh-tabs" aria-label="Lead views">
        {tabs.map(([key, label, to]) => (
          <Link key={key} to={to} className={`lh-tab${active === key ? " on" : ""}`} aria-current={active === key ? "page" : undefined}>{label}</Link>
        ))}
      </nav>
    </header>
  );
}