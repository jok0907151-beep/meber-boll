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
  tier: "core" | "more";
  group: "ใช้งานประจำวัน" | "เช็กชื่อ & รายงาน" | "บริหารชมรม" | "ตั้งค่า & เชื่อมต่อ";
  icon: typeof LayoutDashboard;
  roles: ("owner" | "finance" | "coach")[];
  exact?: boolean;
};

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  // 5 Core Daily Operation Menus
  { href: "/admin", label: "ภาพรวม & ตรวจสลิป", tier: "core", group: "ใช้งานประจำวัน", icon: LayoutDashboard, roles: ["owner", "finance"], exact: true },
  { href: "/admin/events", label: "ปฏิทินเปิดกิจกรรม & เก็บเงิน", tier: "core", group: "ใช้งานประจำวัน", icon: CalendarDays, roles: ["owner", "finance", "coach"] },
  { href: "/admin/members", label: "สมาชิก & สมัครใหม่", tier: "core", group: "ใช้งานประจำวัน", icon: Users, roles: ["owner", "finance", "coach"] },
  { href: "/kiosk", label: "เช็กชื่อหน้าสนาม (Kiosk)", tier: "core", group: "ใช้งานประจำวัน", icon: Tablet, roles: ["owner", "finance", "coach"] },
  { href: "/admin/finance", label: "การเงิน & กระเป๋าเงิน", tier: "core", group: "ใช้งานประจำวัน", icon: Wallet, roles: ["owner", "finance"], exact: true },

  // Collapsible Extras ("เมนูเพิ่มเติม")
  { href: "/coach/scan", label: "สแกน QR โค้ช", tier: "more", group: "เช็กชื่อ & รายงาน", icon: QrCode, roles: ["owner", "finance", "coach"] },
  { href: "/admin/attendance", label: "สรุปมาสนาม 30–370 วัน", tier: "more", group: "เช็กชื่อ & รายงาน", icon: ClipboardCheck, roles: ["owner", "finance", "coach"] },
  { href: "/admin/finance/invoices", label: "บิล & ค้างชำระ", tier: "more", group: "เช็กชื่อ & รายงาน", icon: FileText, roles: ["owner", "finance"] },
  { href: "/admin/finance/reports", label: "รายงาน & Export", tier: "more", group: "เช็กชื่อ & รายงาน", icon: BarChart3, roles: ["owner", "finance"] },

  { href: "/admin/packages", label: "แพ็กเกจสมาชิก", tier: "more", group: "บริหารชมรม", icon: Package, roles: ["owner", "finance"] },
  { href: "/admin/inventory", label: "คลังอุปกรณ์ชมรม", tier: "more", group: "บริหารชมรม", icon: Boxes, roles: ["owner", "finance", "coach"] },
  { href: "/admin/votes", label: "โหวตเลือกประธาน / ประชุม", tier: "more", group: "บริหารชมรม", icon: Vote, roles: ["owner", "finance"] },
  { href: "/admin/governance", label: "กฎชมรม & โปรแกรมส่งทีม", tier: "more", group: "บริหารชมรม", icon: ShieldCheck, roles: ["owner", "finance", "coach"] },
  { href: "/admin/lineage", label: "สายรหัส & ผังอายุ", tier: "more", group: "บริหารชมรม", icon: GitFork, roles: ["owner", "finance", "coach"] },
  { href: "/admin/media", label: "รูป & วิดีโอกิจกรรม", tier: "more", group: "บริหารชมรม", icon: ImageIcon, roles: ["owner", "coach"] },
  { href: "/admin/announcements", label: "ประกาศชมรม", tier: "more", group: "บริหารชมรม", icon: Megaphone, roles: ["owner", "coach"] },

  { href: "/admin/settings", label: "ตั้งค่าระบบ (PromptPay)", tier: "more", group: "ตั้งค่า & เชื่อมต่อ", icon: Settings, roles: ["owner"] },
  { href: "/admin/line", label: "LINE OA (ตัวเลือกเสริม)", tier: "more", group: "ตั้งค่า & เชื่อมต่อ", icon: MessageCircle, roles: ["owner", "finance"] },
  { href: "/admin/bank-incoming", label: "ยอดเงินเข้า v2 (เสริม)", tier: "more", group: "ตั้งค่า & เชื่อมต่อ", icon: ArrowDownToLine, roles: ["owner", "finance"] },
  { href: "/admin/audit-logs", label: "ประวัติการใช้งาน (Log)", tier: "more", group: "ตั้งค่า & เชื่อมต่อ", icon: History, roles: ["owner", "finance"] },
];
