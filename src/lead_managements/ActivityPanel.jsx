import { useEffect } from "react";
import { Link, useOutletContext } from "react-router-dom";
import LeadOverview from "./LeadOverview";

// Opens from the board's activities timeline bar: the lead's full working view in a wide side panel.
export default function ActivityPanel({ lead, onClose }) {
  const { perms } = useOutletContext();

  useEffect(() => {
    const key = (e) => {
      // Esc closes the panel, unless a dialog (add activity, convert...) is open on top of it.
      if (e.key === "Escape" && !document.querySelector('[role="dialog"]:not(.ap)')) onClose();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onClose]);

  return (
    <div className="ap-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="ap ap-wide" role="dialog" aria-label={`${lead.name}`}>
        <header className="ap-h">
          <h2>{lead.name}</h2>
          <span className="ap-links">
            <Link className="cd-btn ghost sm" to={`/dashboard/lead-management/leads/${lead.id}`}>Open full page</Link>
            <button type="button" className="ap-x" onClick={onClose} aria-label="Close">✕</button>
          </span>
        </header>
        <div className="ap-body"><LeadOverview id={lead.id} perms={perms} /></div>
      </aside>
    </div>
  );
}