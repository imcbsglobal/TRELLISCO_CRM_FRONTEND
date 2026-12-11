import { Navigate, Route, Routes, useNavigate, useOutletContext } from "react-router-dom";
import LeadDetails from "./LeadDetails";
import LeadForm from "./LeadForm";
import LeadWorkspace from "./LeadWorkspace";
import { ErrorState } from "./leadParts";
import { leadService } from "./leadService";
import WhatsAppNotifier from "./WhatsAppNotifier";

const VIEW = "lead_management.view";

// Permission gate per page (the API enforces it again).
function Need({ perm, children }) {
  const { perms } = useOutletContext();
  return perms[perm] ? children : <ErrorState message="You do not have access to this page." />;
}

// Popup when a customer sends a WhatsApp message (only for people who can view leads).
function WhatsAppAlerts() {
  const { perms } = useOutletContext();
  const nav = useNavigate();
  if (!perms[VIEW]) return null;
  return (
    <WhatsAppNotifier fetchInbox={leadService.whatsappInbox}
      onOpenLead={(m) => nav(`/dashboard/lead-management/leads/${m.lead_id}`)} />
  );
}

// Mounted at "lead-management/*" in CeoDashboard.jsx.
export default function LeadManagementRoutes() {
  return (
    <>
    <WhatsAppAlerts />
    <Routes>
      <Route index element={<Navigate to="leads" replace />} />
      <Route path="create" element={<Navigate to="/dashboard/lead-management/leads?add=1" replace />} />
      <Route path="new" element={<Need perm="lead_management.create"><LeadForm /></Need>} />
      <Route path="leads" element={<Need perm={VIEW}><LeadWorkspace /></Need>} />
      <Route path="leads/:id" element={<Need perm={VIEW}><LeadDetails /></Need>} />
      <Route path="leads/:id/edit" element={<Need perm="lead_management.edit"><LeadForm /></Need>} />
      <Route path="*" element={<ErrorState message="This page does not exist." />} />
    </Routes>
    </>
  );
}