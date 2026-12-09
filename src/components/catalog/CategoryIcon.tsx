import {
  BarChart3,
  BrainCircuit,
  CloudSun,
  Cpu,
  CreditCard,
  GraduationCap,
  HeartPulse,
  Image as ImageIcon,
  Landmark,
  Languages,
  Layers,
  MapPin,
  MessageSquare,
  Newspaper,
  Shield,
  Sparkles,
  Wrench,
} from "lucide-react";
import type { ComponentType } from "react";

const CATEGORY_ICON_MAP: Record<string, ComponentType<{ className?: string }>> = {
  "brain-circuit": BrainCircuit,
  "cloud-sun": CloudSun,
  cpu: Cpu,
  "credit-card": CreditCard,
  "graduation-cap": GraduationCap,
  "heart-pulse": HeartPulse,
  image: ImageIcon,
  "map-pin": MapPin,
  landmark: Landmark,
  languages: Languages,
  newspaper: Newspaper,
  "message-square": MessageSquare,
  "bar-chart-3": BarChart3,
  shield: Shield,
  sparkles: Sparkles,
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
