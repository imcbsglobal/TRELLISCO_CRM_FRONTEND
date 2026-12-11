import { useEffect } from "react";
import { Navigate, Outlet, Route, Routes, useNavigate, useOutletContext } from "react-router-dom";
import { getSession, logoutRequest } from "../components/loginpage/crmAuth";
import Layout from "./Layout";
import { firstPath } from "./menu";
import { api, useLoad } from "./orgApi";
import { CSS } from "./styles";
import { TEAM_CSS } from "../teams/teamStyles";
import { ErrorState, LoadingState } from "./ui";
import Overview from "./pages/Overview";
import Roles from "./pages/Roles";
import Users from "./pages/Users";
import AllTeams from "../teams/AllTeams";
import CreateTeam from "../teams/CreateTeam";
import TeamActivityHistory from "../teams/TeamActivityHistory";
import TeamDashboard from "../teams/TeamDashboard";
import TeamDetails from "../teams/TeamDetails";
import TeamHierarchy from "../teams/TeamHierarchy";
import TeamLeaderAssignment from "../teams/TeamLeaderAssignment";
import TeamMemberAssignment from "../teams/TeamMemberAssignment";
import ProjectManagementRoutes from "../components/project_management";
import TeamProjectRoutes from "../components/project_management/TeamProject";
import { LEAD_CSS } from "../lead_managements/leadStyles";
import LeadManagementRoutes from "../lead_managements";
import ActivityManagementRoutes from "../activity_management";
import ReportsRoutes from "../reports_analytics";
import GlobalAssistant from "../reports_analytics/GlobalAssistant";
import TargetManagement from "../target_management/TargetManagement";
import { TARGET_CSS } from "../target_management/targetStyles";
import {
  Guard as RoleGuard, MyTarget, SetTargets, TargetsDashboard, TargetsLayout, TeamTargets,
} from "../target_management/TargetPages";
import { LEADERS } from "../target_management/TargetsContext";
import { BOARD_CSS } from "../lead_managements/leadBoardStyles";

const ALL_CSS = CSS + TEAM_CSS + LEAD_CSS + BOARD_CSS + TARGET_CSS;

// Backend permission gate for a page. (The API enforces it too; this is for a clear message.)
function Guard({ perm, children }) {
  const { perms } = useOutletContext();
  return perms[perm] ? children : <ErrorState message="You do not have access to this page." />;
}

// "/dashboard": the overview, or the first page the user can open.
function Home() {
  const { perms } = useOutletContext();
  if (perms["dashboard.view"]) return <Overview />;
  const to = firstPath(perms);
  return to ? <Navigate to={to} replace /> : <ErrorState message="Your account has no module access yet." />;
}

// Wraps every page of the shell: passes the layout's context on to the page and adds CIRA AI on all of them.
// It sits inside Layout's outlet, so the assistant is inside .cd-root and gets the dashboard colours.
function WithAssistant() {
  const ctx = useOutletContext();
  return <><Outlet context={ctx} /><GlobalAssistant /></>;
}

function NotFound() {
  return <ErrorState message="This page does not exist." />;
}

function Centered({ children }) {
  return <div className="cd-root cd-center"><div>{children}</div></div>;
}

function Shell({ session }) {
  const navigate = useNavigate();
  const { data: me, error, loading, reload } = useLoad(() => api("/me/permissions/"), []);

  useEffect(() => {
    const toLogin = () => navigate("/login", { replace: true });
    window.addEventListener("crm:unauthorized", toLogin);
    return () => window.removeEventListener("crm:unauthorized", toLogin);
  }, [navigate]);

  async function signOut() { await logoutRequest(); navigate("/login", { replace: true }); }

  const signOutButton = <button type="button" className="cd-btn ghost" onClick={signOut}>Sign out</button>;
  let content;
  if (loading) content = <Centered><LoadingState /></Centered>;
  else if (error) content = <Centered><ErrorState message={error} onRetry={reload} />{signOutButton}</Centered>;
  else if (!me.employee) {
    content = (
      <Centered>
        <div className="cd-msg warn">This login has no employee profile yet. Ask your administrator to run <code>bootstrap_crm_org</code>.</div>
        {signOutButton}
      </Centered>
    );
  } else {
    content = (
      <Routes>
        <Route element={<Layout me={me} session={session} onSignOut={signOut} />}>
          <Route element={<WithAssistant />}>
            <Route index element={<Home />} />
            <Route path="analytics" element={<Navigate to="/dashboard" replace />} />
            <Route path="users" element={<Guard perm="user_management.view"><Users /></Guard>} />
            <Route path="users/add" element={<Navigate to="/dashboard/users" replace />} />
            <Route path="roles" element={<Guard perm="user_management.view"><Roles /></Guard>} />
            <Route path="teams/overview" element={<Guard perm="team_management.view"><TeamDashboard /></Guard>} />
            <Route path="teams/new" element={<Guard perm="team_management.create"><CreateTeam /></Guard>} />
            <Route path="teams" element={<Guard perm="team_management.view"><AllTeams /></Guard>} />
            <Route path="teams/leaders" element={<Guard perm="team_management.assign"><TeamLeaderAssignment /></Guard>} />
            <Route path="teams/members" element={<Guard perm="team_management.assign"><TeamMemberAssignment /></Guard>} />
            <Route path="teams/hierarchy" element={<Guard perm="team_management.view"><TeamHierarchy /></Guard>} />
            <Route path="teams/activity" element={<Guard perm="team_management.view"><TeamActivityHistory /></Guard>} />
            <Route path="teams/:id" element={<Guard perm="team_management.view"><TeamDetails /></Guard>} />
            <Route path="team-project/*" element={<Guard perm="project_management.view"><Guard perm="team_management.view"><TeamProjectRoutes /></Guard></Guard>} />
            <Route path="project-management/*" element={<Guard perm="project_management.view"><ProjectManagementRoutes /></Guard>} />
            <Route path="lead-management/*" element={<Guard perm="lead_management.view"><LeadManagementRoutes /></Guard>} />
            <Route path="activity-management/*" element={<Guard perm="activity_management.view"><ActivityManagementRoutes /></Guard>} />
            <Route path="target-management" element={<Guard perm="target_management.view"><TargetManagement key="all" /></Guard>} />
            <Route path="target-management/employee" element={<Guard perm="target_management.view"><TargetManagement key="employee" level="EMPLOYEE" /></Guard>} />
            <Route path="target-management/team" element={<Guard perm="target_management.view"><TargetManagement key="team" level="TEAM" /></Guard>} />
            <Route path="target-management/project" element={<Guard perm="target_management.view"><TargetManagement key="project" level="PROJECT" /></Guard>} />
            {/* Targets views: the backend permission gate first, then the role gate for each page */}
            <Route path="targets" element={<Guard perm="target_management.view"><TargetsLayout /></Guard>}>
              <Route index element={<RoleGuard allow={LEADERS}><TargetsDashboard /></RoleGuard>} />
              <Route path="set" element={<RoleGuard allow={LEADERS}><SetTargets /></RoleGuard>} />
              <Route path="team" element={<RoleGuard allow={LEADERS}><TeamTargets /></RoleGuard>} />
              <Route path="my" element={<RoleGuard allow={[...LEADERS, "USER"]}><MyTarget /></RoleGuard>} />
            </Route>
            <Route path="reports/*" element={<Guard perm="reports.view"><ReportsRoutes /></Guard>} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Route>
      </Routes>
    );
  }
  return <><style>{ALL_CSS}</style>{content}</>;
}

export default function CeoDashboard() {
  const session = getSession();
  if (!session || !session.user) return <Navigate to="/login" replace />;
  return <Shell session={session} />;
}