// Project Management module entry. Mounted in CeoDashboard at /dashboard/project-management/*
// so it renders inside the existing sidebar and header.
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import "./project-management.css";
import { ToastProvider } from "./ui";
import {
  AllProjects, CreateProject, ProjectActivityHistory, ProjectDashboard, ProjectDetails,
  ProjectMemberAssignment, ProjectProgress, ProjectTeamAssignment, ProjectTimeline,
} from "./pages";

/** Scoped styles + toasts for every Project Management page. */
function Layout() {
  return (
    <ToastProvider>
      <div className="pm"><Outlet /></div>
    </ToastProvider>
  );
}

export default function ProjectManagementRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<ProjectDashboard />} />
        <Route path="create" element={<CreateProject />} />
        <Route path="projects" element={<AllProjects />} />
        <Route path="projects/:id" element={<ProjectDetails />} />
        <Route path="projects/:id/edit" element={<CreateProject />} />
        <Route path="team-assignment" element={<ProjectTeamAssignment />} />
        <Route path="member-assignment" element={<ProjectMemberAssignment />} />
        <Route path="progress" element={<ProjectProgress />} />
        <Route path="timeline" element={<ProjectTimeline />} />
        <Route path="activity" element={<ProjectActivityHistory />} />
      </Route>
    </Routes>
  );
}