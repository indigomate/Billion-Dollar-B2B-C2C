import {
  Bookmark,
  Briefcase,
  Compass,
  DollarSign,
  FileText,
  Home,
  Inbox,
  MessageSquare,
  Scale,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
  Calendar,
  BookOpen,
  type LucideIcon,
} from "lucide-react";

export type DashboardRole = "seeker" | "earner" | "legal_partner";

export type NavItem = { to: string; label: string; icon: LucideIcon; end?: boolean };
export type NavGroup = { label: string | null; items: NavItem[] };

/** Primary mobile dock — the three product lanes, not a 12-item hamburger. */
export const SEEKER_DOCK: NavItem[] = [
  { to: "/dashboard/opportunities", label: "Jobs", icon: Briefcase },
  { to: "/dashboard/marketplace", label: "Blueprints", icon: Compass },
  { to: "/dashboard/consultations", label: "Mentors", icon: Users },
];

const SEEKER_DOCK_PATHS = new Set(SEEKER_DOCK.map((item) => item.to));

export function groupsForRole(role: DashboardRole, isAdmin: boolean): NavGroup[] {
  const adminGroup: NavGroup | null = isAdmin
    ? {
        label: "Admin",
        items: [
          { to: "/admin/blueprints", label: "Blueprint review", icon: Compass },
          { to: "/admin/verification", label: "Verification", icon: ShieldCheck },
          { to: "/admin/payouts", label: "Admin payouts", icon: DollarSign },
        ],
      }
    : null;

  switch (role) {
    case "earner":
      return [
        {
          label: "Your desk",
          items: [
            { to: "/dashboard", label: "Home", icon: Home, end: true },
            { to: "/dashboard/blueprints", label: "My blueprints", icon: Compass },
          ],
        },
        {
          label: "Seekers",
          items: [
            { to: "/dashboard/seekers", label: "Guide seekers", icon: Users },
            { to: "/dashboard/queue", label: "Consultations", icon: Calendar },
            { to: "/dashboard/messages", label: "Messages", icon: MessageSquare },
          ],
        },
        {
          label: "Money",
          items: [{ to: "/dashboard/payouts", label: "Payouts", icon: DollarSign }],
        },
        {
          label: "Account",
          items: [
            { to: "/dashboard/verification", label: "Verification", icon: ShieldCheck },
            { to: "/dashboard/settings", label: "Settings", icon: Settings },
          ],
        },
        ...(adminGroup ? [adminGroup] : []),
      ];
    case "legal_partner":
      return [
        {
          label: "Your desk",
          items: [{ to: "/dashboard", label: "Home", icon: Home, end: true }],
        },
        {
          label: "Clients",
          items: [
            { to: "/dashboard/inquiries", label: "Inquiries", icon: Inbox },
            { to: "/dashboard/messages", label: "Messages", icon: MessageSquare },
            { to: "/dashboard/corridors", label: "Corridors", icon: Compass },
          ],
        },
        {
          label: "Account",
          items: [
            { to: "/dashboard/compliance", label: "Compliance", icon: Scale },
            { to: "/dashboard/settings", label: "Settings", icon: Settings },
          ],
        },
        ...(adminGroup ? [adminGroup] : []),
      ];
    case "seeker":
      return [
        {
          label: "Your corridor",
          items: [{ to: "/dashboard", label: "Home", icon: Home, end: true }],
        },
        {
          label: "Find work",
          items: [
            { to: "/dashboard/opportunities", label: "Jobs", icon: Briefcase },
            { to: "/dashboard/cv", label: "CV", icon: FileText },
            { to: "/dashboard/applications", label: "Job tracker", icon: Bookmark },
            { to: "/dashboard/marketplace", label: "Blueprints", icon: Compass },
          ],
        },
        {
          label: "Get help",
          items: [
            { to: "/dashboard/learn", label: "Learn", icon: BookOpen },
            { to: "/dashboard/consultations", label: "Mentors", icon: Users },
            { to: "/dashboard/messages", label: "Messages", icon: MessageSquare },
          ],
        },
        {
          label: "Track",
          items: [
            { to: "/dashboard/pipeline", label: "Pipeline", icon: ShieldCheck },
            { to: "/dashboard/library", label: "Workspace", icon: Bookmark },
          ],
        },
        {
          label: null,
          items: [
            { to: "/dashboard/wallet", label: "Plan & tokens", icon: Wallet },
            { to: "/dashboard/settings", label: "Settings", icon: Settings },
          ],
        },
        ...(adminGroup ? [adminGroup] : []),
      ];
    default: {
      const exhaustive: never = role;
      return exhaustive;
    }
  }
}

/** Mobile More sheet: skip lanes that already sit on the dock. */
export function mobileMoreGroups(role: DashboardRole, isAdmin: boolean): NavGroup[] {
  const groups = groupsForRole(role, isAdmin);
  if (role !== "seeker") return groups;
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !SEEKER_DOCK_PATHS.has(item.to)),
    }))
    .filter((group) => group.items.length > 0);
}
