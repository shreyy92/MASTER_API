import { ExploreApisSection } from "@/features/dashboard/ExploreApisSection";
import { getDashboardPreviewSnapshot } from "@/services/sampleDashboardService";

export default function CategoriesPage() {
  const snapshot = getDashboardPreviewSnapshot();

  return (
    <div className="space-y-6">
      <ExploreApisSection categories={snapshot.categories} />
    </div>
  );
}
