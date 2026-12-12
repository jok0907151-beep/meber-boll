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
  Tablet,
  Image as ImageIcon,
  ClipboardCheck,
  Boxes,
  Vote,
  ShieldCheck,
} from "lucide-react";

export type ClubRole = "owner" | "finance" | "coach" | "member";

export type AdminNavItem = {
  href: string;
  label: string;
  group: "ภาพรวม" | "สมาชิก & สายรหัส" | "การเงิน & รายงาน" | "สนาม & LINE" | "ระบบ";
  icon: typeof LayoutDashboard;
  roles: ("owner" | "finance" | "coach")[];
  exact?: boolean;
};

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { href: "/admin", label: "ตรวจสลิป & ภาพรวม", group: "ภาพรวม", icon: LayoutDashboard, roles: ["owner", "finance"], exact: true },
  { href: "/admin/members", label: "รายชื่อสมาชิก", group: "สมาชิก & สายรหัส", icon: Users, roles: ["owner", "finance", "coach"] },
  { href: "/admin/lineage", label: "สายรหัส & ผังอายุ", group: "สมาชิก & สายรหัส", icon: GitFork, roles: ["owner", "finance", "coach"] },
  { href: "/admin/packages", label: "แพ็กเกจสมาชิก", group: "สมาชิก & สายรหัส", icon: Package, roles: ["owner", "finance"] },
  { href: "/admin/finance", label: "กระเป๋าเงิน & โอน", group: "การเงิน & รายงาน", icon: Wallet, roles: ["owner", "finance"], exact: true },
  { href: "/admin/finance/invoices", label: "บิล & ค้างชำระ", group: "การเงิน & รายงาน", icon: FileText, roles: ["owner", "finance"] },
  { href: "/admin/finance/reports", label: "รายงาน & Export", group: "การเงิน & รายงาน", icon: BarChart3, roles: ["owner", "finance"] },
  { href: "/coach/scan", label: "สแกน QR เช็กชื่อ", group: "สนาม & LINE", icon: QrCode, roles: ["owner", "coach"] },
  { href: "/kiosk", label: "แท็บเล็ตสนาม (Kiosk)", group: "สนาม & LINE", icon: Tablet, roles: ["owner", "coach"] },
  { href: "/admin/attendance", label: "สรุปมาสนาม 30 วัน", group: "สนาม & LINE", icon: ClipboardCheck, roles: ["owner", "finance", "coach"] },
  { href: "/admin/inventory", label: "คลังอุปกรณ์ชมรม", group: "ระบบ", icon: Boxes, roles: ["owner", "finance", "coach"] },
  { href: "/admin/votes", label: "โหวตชมรม", group: "ระบบ", icon: Vote, roles: ["owner", "finance"] },
  { href: "/admin/governance", label: "กฎชมรม & โปรแกรมทีม", group: "ระบบ", icon: ShieldCheck, roles: ["owner", "finance", "coach"] },
  { href: "/admin/events", label: "ตารางซ้อม & แข่งขัน", group: "สนาม & LINE", icon: CalendarDays, roles: ["owner", "coach"] },
  { href: "/admin/media", label: "รูป & วิดีโอกิจกรรม", group: "สนาม & LINE", icon: ImageIcon, roles: ["owner", "coach"] },
  { href: "/admin/announcements", label: "ประกาศชมรม", group: "สนาม & LINE", icon: Megaphone, roles: ["owner", "coach"] },
  { href: "/admin/line", label: "LINE OA & Broadcast", group: "สนาม & LINE", icon: MessageCircle, roles: ["owner", "finance"] },
  { href: "/admin/bank-incoming", label: "ยอดเงินเข้า (v2)", group: "ระบบ", icon: ArrowDownToLine, roles: ["owner", "finance"] },
  { href: "/admin/audit-logs", label: "Audit Log", group: "ระบบ", icon: History, roles: ["owner", "finance"] },
  { href: "/admin/settings", label: "ตั้งค่าระบบ", group: "ระบบ", icon: Settings, roles: ["owner"] },
];
