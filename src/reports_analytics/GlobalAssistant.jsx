import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import ReportsAssistant from "./ReportsAssistant";
import { getMeta } from "./reportsApi";
import { BASE, pathFor } from "./reportRoutes";

// CIRA AI on every CRM page. Mount it ONCE inside the dashboard shell (inside .cd-root, next to the page outlet):
//   <GlobalAssistant />
// Report pages mount their own assistant (it knows the open report and filters), so this one stays out of /dashboard/reports.
// It appears only for people who may open reports (the assistant API needs reports.view), and it keeps the same chat
// when you move between pages (the conversation is kept in sessionStorage by ReportsAssistant).
const NONE = { chat: [], defaults: ["Give me an overall summary of performance", "What are the biggest risks right now?", "Help me write a follow-up message to a lead"] };
const TOPICS = [
  [/lead/, ["Which leads need attention?", "How many leads are unassigned?", "Help me write a follow-up message to a lead"]],
  [/target/, ["Which targets are at risk?", "Summarise target achievement", "Who is behind on their target?"]],
  [/activit|follow/, ["How many follow-ups are overdue and who owns them?", "Summarise activity completion", "Who has the most pending activities?"]],
  [/team/, ["Which team converts best?", "Which team needs attention?"]],
  [/project/, ["Which project is performing best?", "Which projects need attention?"]],
  [/user|employee/, ["Who is performing best?", "Who needs support?"]],
];
const words = (s) => s.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

// "/dashboard/lead-management/leads/42" -> { where: "Lead Management > Leads > Details", starters: [...] }
function describe(pathname) {
  const parts = pathname.replace(/^\/dashboard\/?/, "").split("/").filter(Boolean)
    .map((p) => (/^\d+$|^[0-9a-f-]{16,}$/i.test(p) ? "details" : p));
  const where = parts.length ? parts.map(words).join(" > ") : "Dashboard";
  const hit = TOPICS.find(([re]) => re.test(pathname.toLowerCase()));
  return { where, starters: hit ? hit[1] : NONE.defaults };
}

export default function GlobalAssistant() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [meta, setMeta] = useState(null); // null = loading, false = no access
  useEffect(() => {
    let live = true;
    getMeta().then((m) => live && setMeta(m)).catch(() => live && setMeta(false));
    return () => { live = false; };
  }, []);
  const page = useMemo(() => describe(pathname), [pathname]);

  if (!meta || pathname.startsWith(BASE)) return null;
  return (
    <ReportsAssistant category="app" where={page.where} params={{}} starters={page.starters}
      reports={meta.reports} onOpen={(slug) => navigate(pathFor(slug))} />
  );
}