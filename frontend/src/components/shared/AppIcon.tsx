import {
  Briefcase,
  Building2,
  Calendar,
  FileText,
  Folder,
  GraduationCap,
  Shield,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";

export const APP_ICON_OPTIONS = [
  { key: "building", label: "Property" },
  { key: "file-text", label: "Documents" },
  { key: "graduation-cap", label: "Education" },
  { key: "users", label: "People" },
  { key: "briefcase", label: "Business" },
  { key: "wallet", label: "Billing" },
  { key: "calendar", label: "Schedule" },
  { key: "sparkles", label: "Custom" },
  { key: "folder", label: "General" },
  { key: "shield", label: "Compliance" },
] as const;

export type AppIconKey = (typeof APP_ICON_OPTIONS)[number]["key"];

export function AppIcon({
  icon,
  className = "h-4 w-4",
}: {
  icon?: string | null;
  className?: string;
}) {
  switch (icon) {
    case "building":
      return <Building2 className={className} aria-hidden="true" />;
    case "file-text":
      return <FileText className={className} aria-hidden="true" />;
    case "graduation-cap":
      return <GraduationCap className={className} aria-hidden="true" />;
    case "users":
      return <Users className={className} aria-hidden="true" />;
    case "briefcase":
      return <Briefcase className={className} aria-hidden="true" />;
    case "wallet":
      return <Wallet className={className} aria-hidden="true" />;
    case "calendar":
      return <Calendar className={className} aria-hidden="true" />;
    case "sparkles":
      return <Sparkles className={className} aria-hidden="true" />;
    case "shield":
      return <Shield className={className} aria-hidden="true" />;
    case "folder":
    default:
      return <Folder className={className} aria-hidden="true" />;
  }
}
