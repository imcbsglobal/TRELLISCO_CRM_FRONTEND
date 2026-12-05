import LeadWorkspace from "./LeadWorkspace";

// `source` fixes the lead type (Direct / Social Media / Referral pages). Empty = all leads.
// Same monday-style board as the main Leads page.
export default function LeadList({ source = "", title = "All leads" }) {
  return <LeadWorkspace source={source} title={title} />;
}