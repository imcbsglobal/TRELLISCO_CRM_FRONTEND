import { Navigate, Route, Routes } from "react-router-dom";
import { ErrorState } from "../ceo_section/ui";
import { ActivityDashboard, ActivityList, CreateActivityPage } from "./ActivityPages";
import { FollowUpCalendar, FollowUpDashboard, FollowUpList } from "./FollowUpPages";
import { ActivityHistory, FollowUpHistory } from "./HistoryPages";
import { CallHistory, Overview } from "./ActivitiesFollowups";
import ReminderSettingsPage from "./ReminderSettings";
import { Guard } from "./activityUi";
import { ReturnFromCallPrompt } from "./CallActions";
import "./ActivitiesFollowups.scss";

export default function ActivityManagementRoutes() {
  return (
    <>
    <ReturnFromCallPrompt />
    <Routes>
      <Route index element={<Navigate to="activities" replace />} />
      <Route path="overview" element={<Overview />} />
      <Route path="dashboard" element={<ActivityDashboard />} />

      <Route path="activities" element={<ActivityList scope="" />} />
      <Route path="activities/mine" element={<ActivityList scope="mine" />} />
      <Route path="activities/team" element={<ActivityList scope="team" />} />
      <Route path="activities/calls" element={<CallHistory />} />
      <Route path="activities/history" element={<ActivityHistory />} />
      <Route path="create" element={<Guard need="create"><CreateActivityPage /></Guard>} />

      <Route path="followups" element={<Navigate to="today" replace />} />
      <Route path="followups/dashboard" element={<FollowUpDashboard />} />
      <Route path="followups/today" element={<FollowUpList bucket="today" />} />
      <Route path="followups/upcoming" element={<FollowUpList bucket="upcoming" />} />
      <Route path="followups/overdue" element={<FollowUpList bucket="overdue" />} />
      <Route path="followups/completed" element={<FollowUpList bucket="completed" />} />
      <Route path="followups/calendar" element={<FollowUpCalendar />} />
      <Route path="followups/history" element={<FollowUpHistory />} />

      <Route path="settings/reminders" element={<Guard need="approve"><ReminderSettingsPage /></Guard>} />

      <Route path="*" element={<ErrorState message="This page does not exist." />} />
    </Routes>
    </>
  );
}