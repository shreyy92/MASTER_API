import type { NavItem } from "@/types/dashboard";

export const NAVIGATION_ITEMS: NavItem[] = [
  {
    id: "overview",
    label: "Overview",
    href: "/",
    icon: "layout-dashboard",
    group: "primary",
  },
  {
    id: "projects",
    label: "Projects",
    href: "/projects",
    icon: "folder-kanban",
    group: "primary",
  },
  {
    id: "discovery",
    label: "API Discovery",
    href: "/discovery",
    icon: "compass",
    group: "primary",
  },
  {
    id: "categories",
    label: "Categories",
    href: "/categories",
    icon: "layers",
    group: "primary",
  },
  {
    id: "keys",
    label: "API Keys",
    href: "/keys",
    icon: "key-round",
    group: "primary",
  },
  {
    id: "analytics",
    label: "Usage & Analytics",
    href: "/analytics",
    icon: "activity",
    group: "primary",
  },
  {
    id: "history",
    label: "Request History",
    href: "/history",
    icon: "history",
    group: "primary",
  },
  {
    id: "docs",
    label: "Documentation",
    href: "/docs",
    icon: "book-open",
    group: "secondary",
  },
  {
    id: "settings",
    label: "Settings",
    href: "/settings",
    icon: "settings",
    group: "secondary",
  },
];

export const ROUTE_BREADCRUMBS: Record<string, string> = {
  "/": "Overview",
  "/projects": "Projects",
  "/discovery": "API Discovery",
  "/categories": "Categories",
  "/keys": "API Keys",
  "/analytics": "Usage & Analytics",
  "/history": "Request History",
  "/docs": "Documentation",
  "/settings": "Settings",
  "/login": "Sign In",
  "/register": "Create Account",
  "/forgot-password": "Forgot Password",
  "/reset-password": "Reset Password",
};
