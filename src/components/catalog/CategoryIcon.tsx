import {
  BarChart3,
  BrainCircuit,
  CloudSun,
  Landmark,
  Layers,
  MapPin,
  MessageSquare,
  Newspaper,
  Wrench,
} from "lucide-react";
import type { ComponentType } from "react";

const CATEGORY_ICON_MAP: Record<string, ComponentType<{ className?: string }>> = {
  "brain-circuit": BrainCircuit,
  "cloud-sun": CloudSun,
  "map-pin": MapPin,
  landmark: Landmark,
  newspaper: Newspaper,
  "message-square": MessageSquare,
  "bar-chart-3": BarChart3,
  wrench: Wrench,
  layers: Layers,
};

export function CategoryIcon({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  const Icon = CATEGORY_ICON_MAP[name] ?? Layers;
  return <Icon className={className} />;
}
