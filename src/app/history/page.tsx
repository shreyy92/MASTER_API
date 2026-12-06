import { RecentActivityList } from "@/components/dashboard/RecentActivityList";
import { getDashboardPreviewSnapshot } from "@/services/sampleDashboardService";

export default function HistoryPage() {
  const snapshot = getDashboardPreviewSnapshot();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Request History
        </h1>
        <p className="mt-1 text-[14px] text-[#8C8C8C]">
          Sample telemetry preview of recent API requests and key lifecycle events.
        </p>
      </div>
      <RecentActivityList items={snapshot.recentActivity} />
    </div>
  );
}
