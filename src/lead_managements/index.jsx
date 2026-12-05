import { Navigate, Route, Routes, useOutletContext } from "react-router-dom";
import LeadDetails from "./LeadDetails";
import LeadForm from "./LeadForm";
import LeadWorkspace from "./LeadWorkspace";
import { ErrorState } from "./leadParts";

const VIEW = "lead_management.view";

// Permission gate per page (the API enforces it again).
function Need({ perm, children }) {
  const { perms } = useOutletContext();
  return perms[perm] ? children : <ErrorState message="You do not have access to this page." />;
}

// Mounted at "lead-management/*" in CeoDashboard.jsx.
export default function LeadManagementRoutes() {
  return (
    <Routes>
      <Route index element={<Navigate to="leads" replace />} />
      <Route path="create" element={<Navigate to="/dashboard/lead-management/leads?add=1" replace />} />
      <Route path="new" element={<Need perm="lead_management.create"><LeadForm /></Need>} />
      <Route path="leads" element={<Need perm={VIEW}><LeadWorkspace /></Need>} />
      <Route path="leads/:id" element={<Need perm={VIEW}><LeadDetails /></Need>} />
      <Route path="leads/:id/edit" element={<Need perm="lead_management.edit"><LeadForm /></Need>} />
      <Route path="*" element={<ErrorState message="This page does not exist." />} />
    </Routes>
  );
}