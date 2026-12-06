import type { Kind } from "@crier/js";
import { Bell, Coins, Landmark, Info, type LucideIcon } from "lucide-react";

export const KIND_META: Record<Kind, { label: string; color: string; ink: string; soft: string; icon: LucideIcon }> = {
  action: { label: "Action", color: "#D97706", ink: "#B45309", soft: "#FEF3E2", icon: Bell },
  payment: { label: "Payment", color: "#059669", ink: "#047857", soft: "#E3F6EF", icon: Coins },
  governance: { label: "Governance", color: "#7C3AED", ink: "#6D28D9", soft: "#F0EAFE", icon: Landmark },
  info: { label: "Info", color: "#2563EB", ink: "#1D4ED8", soft: "#E6EEFD", icon: Info },
};

export function kindMeta(k: string) {
  return KIND_META[k as Kind] ?? KIND_META.info;
}
