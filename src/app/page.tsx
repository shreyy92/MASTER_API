import { DashboardOverview } from "@/features/dashboard/DashboardOverview";
import { getDashboardPreviewSnapshot } from "@/services/sampleDashboardService";

export default function OverviewPage() {
  const snapshot = getDashboardPreviewSnapshot();

  return <DashboardOverview snapshot={snapshot} />;
}
