import { PlaceholderSectionView } from "@/features/routes/PlaceholderSectionView";

export default function AnalyticsPage() {
  return (
    <PlaceholderSectionView
      title="Usage & Analytics"
      description="Inspect request throughput, provider error rates, P95 latency, and quota utilization."
      stageNote="Time-series aggregation and live provider telemetry charts will connect once the telemetry ingestion pipeline is implemented."
    />
  );
}
