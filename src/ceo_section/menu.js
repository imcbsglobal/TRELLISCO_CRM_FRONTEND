// Sidebar structure. An item shows only when the BACKEND says the user holds `perm`
// AND the page exists (`ready`). `perm` may be a list: the user must hold every permission in it.
export const SHOW_UPCOMING = false;

const D = "/dashboard";
const RV = "reports.view";
const TP = ["project_management.view", "team_management.view"];

const item = (label, slug, perm, ready = false) => ({
  label,
  path: slug ? `${D}/${slug}` : D,
  perm,
  ready,
});

export const MENU = [
  {
    id: "dashboard",
    label: "Dashboard",
    items: [
      item("Dashboard", "", "dashboard.view", true),
    ],
  },
  {
    id: "organization",
    label: "Organization",
    items: [
      item("Organization Profile", "organization/profile", "organization_management.view"),
      item("Company Details", "organization/company", "organization_management.view"),
      item("Branches", "organization/branches", "organization_management.view"),
      item("Departments", "organization/departments", "organization_management.view"),
    ],
  },
  {
    id: "users",
    label: "User Management",
    items: [
      item("User Dashboard", "users/overview", "user_management.view"),
      item("All Users", "users", "user_management.view", true),
      item("User Invitations", "users/invitations", "user_management.manage"),
      item("User Control", "users/control", "user_management.manage"),
      item("User Activity History", "users/activity", "user_management.view"),
    ],
  },
  {
    id: "access",
    label: "Role & Access Management",
    items: [
      item("Permission Master", "access/permissions", "user_management.manage"),
      item("Role Assignment", "access/assignment", "user_management.assign"),
      item("User Access Control", "access/users", "user_management.assign"),
    ],
  },
  {
    id: "team-project",
    label: "Team & Project Management",
    items: [
      item("Workspace", "team-project", TP, true),
    ],
  },
  {
    id: "leads",
    label: "Lead Management",
    items: [
      item("Leads", "lead-management/leads", "lead_management.view", true),
    ],
  },
  {
    id: "customers",
    label: "Customer Management",
    items: [
      item("All Customers", "customers", "customer_management.view"),
      item("Customer Details", "customers/details", "customer_management.view"),
      item("Customer History", "customers/history", "customer_management.view"),
    ],
  },
  {
    id: "targets",
    label: "Target Management",
    items: [
      item("Deals", "target-management", "target_management.view", true),
      item("Target Allocation", "target-management/allocation", "target_management.assign"),
      item("Target Achievement", "target-management/achievement", "target_management.view"),
      item("Target History", "target-management/history", "target_management.view"),
    ],
  },
  {
    id: "reports",
    label: "Reports & Analytics",
    items: [
      item("Executive Dashboard", "reports", RV, true),
      item("Lead Reports", "reports/leads", [RV, "lead_management.view"], true),
      item("Lead Sources", "reports/lead-sources", [RV, "lead_management.view"], true),
      item("Lead Conversion", "reports/lead-conversion", [RV, "lead_management.view"], true),
      item("Lost Leads", "reports/lost-leads", [RV, "lead_management.view"], true),
      item("Employee Performance", "reports/employees", RV, true),
      item("Team Performance", "reports/teams", [RV, "team_management.view"], true),
      item("Project Performance", "reports/projects", [RV, "project_management.view"], true),
      item("Activity Reports", "reports/activities", [RV, "activity_management.view"], true),
      item("Follow-up Reports", "reports/follow-ups", [RV, "followup_management.view"], true),
      item("Target Achievement", "reports/targets", [RV, "target_management.view"], true),
      item("User Activity Reports", "reports/user-activity", [RV, "user_management.view"], true),
      item("Custom Reports", "reports/custom", RV, true),
    ],
  },
  {
    id: "policies",
    label: "Policy Management",
    items: [
      item("User Policies", "policies/user", "administration.view"),
      item("Lead Policies", "policies/lead", "administration.view"),
      item("Follow-up Policies", "policies/followup", "administration.view"),
      item("Approval Policies", "policies/approval", "administration.view"),
      item("Performance Policies", "policies/performance", "administration.view"),
      item("Security Policies", "policies/security", "administration.view"),
    ],
  },
  {
    id: "approvals",
    label: "Approval Management",
    items: [
      item("Pending Approvals", "approvals/pending", "administration.view"),
      item("Approved Requests", "approvals/approved", "administration.view"),
      item("Rejected Requests", "approvals/rejected", "administration.view"),
      item("Approval History", "approvals/history", "administration.view"),
    ],
  },
  {
    id: "notifications",
    label: "Notifications",
    items: [
      item("All Notifications", "notifications", "notifications.view"),
      item("System Notifications", "notifications/system", "notifications.view"),
      item("User Notifications", "notifications/user", "notifications.view"),
    ],
  },
  {
    id: "audit",
    label: "Audit Logs",
    items: [
      item("Login History", "audit/logins", "administration.view"),
      item("User Activities", "audit/activities", "administration.view"),
      item("Permission Changes", "audit/permissions", "administration.view"),
      item("Configuration Changes", "audit/configuration", "administration.view"),
    ],
  },
  {
    id: "settings",
    label: "Settings",
    items: [
      item("Role Master", "roles", "user_management.view", true),
      item("General Settings", "settings/general", "settings.view"),
      item("User Settings", "settings/users", "settings.view"),
      item("Role & Permission Settings", "settings/roles", "settings.view"),
      item("Security Settings", "settings/security", "settings.view"),
      item("Notification Settings", "settings/notifications", "settings.view"),
      item("CRM Settings", "settings/crm", "settings.view"),
      item("Approval Settings", "settings/approvals", "settings.view"),
      item("Integration Settings", "settings/integrations", "settings.view"),
      item("Data & Backup Settings", "settings/data", "settings.view"),
    ],
  },
];

// An item is visible only if the user has permission and its page is ready.
const holds = (perms, perm) => [].concat(perm).every((p) => !!perms?.[p]);
const shown = (perms, i) => holds(perms, i.perm) && (i.ready || SHOW_UPCOMING);

// Return only groups containing accessible menu items.
export function visibleGroups(perms = {}) {
  return MENU
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => shown(perms, item)),
    }))
    .filter((group) => group.items.length > 0);
}

// Find the first accessible, implemented page.
export function firstPath(perms = {}) {
  for (const group of MENU) {
    for (const menuItem of group.items) {
      if (menuItem.ready && holds(perms, menuItem.perm)) {
        return menuItem.path;
      }
    }
  }

  return null;
}

// Find the breadcrumb for the current route.
export function findCrumb(pathname) {
  const path = pathname.replace(/\/+$/, "") || "/";

  let best = null;
  for (const group of MENU) {
    for (const menuItem of group.items) {
      const exact = menuItem.path === path;
      // deeper pages (e.g. a project workspace) fall back to the closest menu item
      const prefix = menuItem.path !== D && path.startsWith(`${menuItem.path}/`);
      if (exact) return { group: group.label, item: menuItem.label };
      if (prefix && (!best || menuItem.path.length > best.len)) {
        best = { len: menuItem.path.length, group: group.label, item: menuItem.label };
      }
    }
  }

  return best ? { group: best.group, item: best.item } : null;
}