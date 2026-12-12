import {
  LayoutDashboard,
  Users,
  Package,
  Wallet,
  FileText,
  BarChart3,
  CalendarDays,
  QrCode,
  Megaphone,
  MessageCircle,
  ArrowDownToLine,
  History,
  Settings,
  GitFork,
} from "lucide-react";

export type ClubRole = "owner" | "finance" | "coach" | "member";

export type AdminNavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: ("owner" | "finance" | "coach")[];
  exact?: boolean;
};

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { href: "/admin", label: "ตรวจสลิป & ภาพรวม", icon: LayoutDashboard, roles: ["owner", "finance"], exact: true },
  { href: "/admin/members", label: "สมาชิก", icon: Users, roles: ["owner", "finance", "coach"] },
  { href: "/admin/lineage", label: "สายรหัส & ผังอายุ", icon: GitFork, roles: ["owner", "finance", "coach"] },
  { href: "/admin/packages", label: "แพ็กเกจ", icon: Package, roles: ["owner", "finance"] },
  { href: "/admin/finance", label: "การเงิน & กระเป๋า", icon: Wallet, roles: ["owner", "finance"], exact: true },
  { href: "/admin/finance/invoices", label: "บิล & ค้างชำระ", icon: FileText, roles: ["owner", "finance"] },
  { href: "/admin/finance/reports", label: "รายงาน & Export", icon: BarChart3, roles: ["owner", "finance"] },
  { href: "/admin/events", label: "ตารางซ้อม & กิจกรรม", icon: CalendarDays, roles: ["owner", "coach"] },
  { href: "/coach/scan", label: "สแกนเช็กชื่อ", icon: QrCode, roles: ["owner", "coach"] },
  { href: "/admin/announcements", label: "ประกาศ", icon: Megaphone, roles: ["owner", "coach"] },
  { href: "/admin/line", label: "LINE OA & Broadcast", icon: MessageCircle, roles: ["owner", "finance"] },
  { href: "/admin/bank-incoming", label: "ยอดเงินเข้า (v2)", icon: ArrowDownToLine, roles: ["owner", "finance"] },
  { href: "/admin/audit-logs", label: "Audit Log", icon: History, roles: ["owner", "finance"] },
  { href: "/admin/settings", label: "ตั้งค่า", icon: Settings, roles: ["owner"] },
];
