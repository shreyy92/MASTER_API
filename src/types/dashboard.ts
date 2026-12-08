export type NavIconName =
  | "layout-dashboard"
  | "folder-kanban"
  | "compass"
  | "boxes"
  | "layers"
  | "key-round"
  | "shield-check"
  | "terminal"
  | "activity"
  | "history"
  | "book-open"
  | "settings";

export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: NavIconName;
  group: "primary" | "secondary";
  badge?: string;
}

export interface ProjectSummary {
  id: string;
  name: string;
  environment: "production" | "staging" | "development";
  region: string;
}

export type ActivityStatus = "success" | "error" | "pending" | "info";

export interface KpiMetricItem {
  id: string;
  title: string;
  value: string;
  subtitle: string;
  trend?: string;
  trendDirection?: "up" | "down" | "neutral";
  sparkline?: number[];
  progressPercent?: number;
  statusIndicator?: {
    label: string;
    tone: ActivityStatus;
  };
  actionLabel?: string;
  actionHref?: string;
  icon: "activity" | "key-round" | "server" | "gauge";
}

export type CategoryIconName =
  | "brain-circuit"
  | "cloud-sun"
  | "map-pin"
  | "bar-chart-3"
  | "server-cog"
  | "message-square"
  | "clapperboard"
  | "shield-check";

export interface ApiCategoryFolder {
  id: string;
  name: string;
  description: string;
  apiCount: number;
  icon: CategoryIconName;
  accentHue: string;
  slug: string;
}

export interface ActivityEventItem {
  id: string;
  status: ActivityStatus;
  statusCodeLabel: string;
  method?: "GET" | "POST" | "PUT" | "DELETE" | "KEY";
  target: string;
  provider: string;
  keyMask: string;
  responseTimeMs: number | null;
  relativeTime: string;
  isoTimestamp: string;
  category: "request" | "key";
}

export interface UserProfileSummary {
  name: string;
  handle: string;
  role: string;
  initials: string;
}
