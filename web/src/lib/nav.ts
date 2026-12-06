import { Bell, LayoutGrid, Radio, Settings, Users, Globe2, type LucideIcon } from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  short: string;
  icon: LucideIcon;
}

export const NAV: NavItem[] = [
  { to: "", label: "Overview", short: "Home", icon: LayoutGrid },
  { to: "inbox", label: "Inbox", short: "Inbox", icon: Bell },
  { to: "activity", label: "Activity", short: "Activity", icon: Radio },
  { to: "senders", label: "Senders", short: "Senders", icon: Users },
  { to: "network", label: "Network", short: "Network", icon: Globe2 },
  { to: "settings", label: "Settings", short: "Settings", icon: Settings },
];

/** Section of the current /app/:who/<section> path, "" for overview. */
export function sectionOf(pathname: string): string {
  return pathname.split("/")[3] ?? "";
}
