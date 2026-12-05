import { Route, Routes } from "react-router-dom";
import { ErrorState } from "../ceo_section/ui";
import ReportsAnalytics from "./ReportsAnalytics";

// Mounted at /dashboard/reports/* by CeoDashboard. One route per report so the sidebar can highlight each one.
const SLUGS = ["leads", "lead-sources", "lead-conversion", "lost-leads", "employees", "teams", "projects",
  "activities", "follow-ups", "targets", "user-activity", "custom", "analysis"];

export default function ReportsRoutes() {
  return (
    <Routes>
      <Route index element={<ReportsAnalytics category="dashboard" />} />
      <Route path="employees/:id" element={<ReportsAnalytics category="employee" />} />
      {SLUGS.map((slug) => <Route key={slug} path={slug} element={<ReportsAnalytics category={slug} />} />)}
      <Route path="*" element={<ErrorState message="This report does not exist." />} />
    </Routes>
  );
}