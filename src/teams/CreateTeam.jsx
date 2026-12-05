import { useNavigate, useOutletContext } from "react-router-dom";
import { Card, PageHeader } from "../ceo_section/ui";
import TeamForm from "./TeamForm";
import { useNotice } from "./TeamBits";

export default function CreateTeam() {
  const { perms } = useOutletContext();
  const navigate = useNavigate();
  const [toast, notify] = useNotice();
  return (
    <>
      <PageHeader title="Create Team" sub="Add a team to your organization" />
      <Card>
        <TeamForm
          canAssign={!!perms["team_management.assign"]}
          onCancel={() => navigate("/dashboard/teams")}
          onSaved={(t) => { notify(`Team "${t.name}" created.`); setTimeout(() => navigate("/dashboard/teams"), 900); }}
        />
      </Card>
      {toast}
    </>
  );
}