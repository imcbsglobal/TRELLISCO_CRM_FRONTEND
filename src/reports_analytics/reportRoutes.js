// One place that knows where each report lives. The sidebar shows one item per group; the other reports of a group
// are tabs inside the page. The first tab of a group sits at the group's own path, so the sidebar item stays
// highlighted on every tab (its path is a prefix of the others).
export const BASE = "/dashboard/reports";

export const NAV_GROUPS = [
  {
    id: "leads",
    tabs: [
      { slug: "leads", label: "All leads", path: "leads" },
      { slug: "lead-sources", label: "Sources", path: "leads/sources" },
      { slug: "lead-conversion", label: "Conversion", path: "leads/conversion" },
      { slug: "lost-leads", label: "Lost leads", path: "leads/lost" },
    ],
  },
  {
    id: "performance",
    tabs: [
      { slug: "employees", label: "Employees", path: "performance" },
      { slug: "teams", label: "Teams", path: "performance/teams" },
      { slug: "projects", label: "Projects", path: "performance/projects" },
    ],
  },
];

const PATHS = {};
NAV_GROUPS.forEach((g) => g.tabs.forEach((t) => { PATHS[t.slug] = t.path; }));

// Full URL of a report by its backend slug ("dashboard" is the root).
export const pathFor = (slug) => (slug === "dashboard" ? BASE : `${BASE}/${PATHS[slug] || slug}`);
export const employeePath = (id) => `${BASE}/performance/employees/${id}`;

// The group a report belongs to (an employee's detail page belongs to Performance), or null.
export const groupOf = (category) =>
  NAV_GROUPS.find((g) => g.tabs.some((t) => t.slug === category)) || (category === "employee" ? NAV_GROUPS[1] : null);

// Old URLs, kept working so bookmarks and links do not break.
export const OLD_PATHS = {
  "lead-sources": "leads/sources",
  "lead-conversion": "leads/conversion",
  "lost-leads": "leads/lost",
  employees: "performance",
  teams: "performance/teams",
  projects: "performance/projects",
};