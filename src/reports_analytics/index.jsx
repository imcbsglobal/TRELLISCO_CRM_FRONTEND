import { Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import { ErrorState } from "../ceo_section/ui";
import ReportsAnalytics from "./ReportsAnalytics";
import { BASE, NAV_GROUPS, OLD_PATHS, employeePath } from "./reportRoutes";

// Mounted at /dashboard/reports/* by CeoDashboard.
// Sidebar: one item per group (Lead Reports, Performance). The other reports of a group are tabs on the page.
const SINGLE = ["activities", "follow-ups", "targets", "user-activity", "custom", "analysis"];
const TABS = NAV_GROUPS.flatMap((g) => g.tabs);

// Old address -> new address, keeping the filters in the query string.
function Moved({ to }) {
  const { search } = useLocation();
  return <Navigate replace to={`${BASE}/${to}${search}`} />;
}

function MovedEmployee() {
  const { id } = useParams();
  const { search } = useLocation();
  return <Navigate replace to={`${employeePath(id)}${search}`} />;
}

export default function ReportsRoutes() {
  return (
    <Routes>
      <Route index element={<ReportsAnalytics category="dashboard" />} />
      {TABS.map((t) => <Route key={t.slug} path={t.path} element={<ReportsAnalytics category={t.slug} />} />)}
      <Route path="performance/employees/:id" element={<ReportsAnalytics category="employee" />} />
      {SINGLE.map((slug) => <Route key={slug} path={slug} element={<ReportsAnalytics category={slug} />} />)}
      {Object.entries(OLD_PATHS).map(([from, to]) => <Route key={from} path={from} element={<Moved to={to} />} />)}
      <Route path="employees/:id" element={<MovedEmployee />} />
      <Route path="*" element={<ErrorState message="This report does not exist." />} />
    </Routes>
  );
}