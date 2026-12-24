import { Building2, CalendarDays, ListTodo, Settings, Timer, TrendingUp } from "lucide-react";
import type { NavItem } from "@/types";

export const NAV_PRIMARY: NavItem[] = [
  { label: "Home", href: "/dashboard", icon: Building2 },
  { label: "Board", href: "/kanban", icon: ListTodo },
  { label: "Calendar", href: "/calendar", icon: CalendarDays },
  { label: "Focus", href: "/pomodoro", icon: Timer },
  { label: "Progress", href: "/analytics", icon: TrendingUp },
];

export const NAV_SETTINGS: NavItem = { label: "Settings", href: "/settings", icon: Settings };
