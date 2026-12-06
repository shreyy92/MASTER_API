import {
  SAMPLE_API_CATEGORIES,
  SAMPLE_KPI_CARDS,
  SAMPLE_RECENT_ACTIVITY,
} from "@/constants/sampleDashboardData";
import type {
  ActivityEventItem,
  ApiCategoryFolder,
  KpiMetricItem,
} from "@/types/dashboard";

export interface DashboardPreviewSnapshot {
  kpis: KpiMetricItem[];
  categories: ApiCategoryFolder[];
  recentActivity: ActivityEventItem[];
  isSampleData: true;
}

/**
 * Synchronous sample-data provider for the Stage 2 frontend foundation.
 * No backend endpoints or fake network calls are performed.
 */
export function getDashboardPreviewSnapshot(): DashboardPreviewSnapshot {
  return {
    kpis: SAMPLE_KPI_CARDS,
    categories: SAMPLE_API_CATEGORIES,
    recentActivity: SAMPLE_RECENT_ACTIVITY,
    isSampleData: true,
  };
}
