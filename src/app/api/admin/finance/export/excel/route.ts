import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { requireStaff } from "@/lib/auth/require-staff";
import { toMonthKey } from "@/lib/format";
import { getMonthlyFinanceReport } from "@/lib/finance/report-query";

export async function GET(req: Request) {
  const { sb } = await requireStaff();
  const { searchParams } = new URL(req.url);
  const rawMonth = searchParams.get("month");
  const monthKey = rawMonth && /^\d{4}-\d{2}$/.test(rawMonth) ? rawMonth : toMonthKey();

  const report = await getMonthlyFinanceReport(sb, monthKey);
  const wb = new ExcelJS.Workbook();
  wb.creator = "คลองเรียน เอฟซี";

  // Sheet 1: สรุปประจำเดือน
  const s1 = wb.addWorksheet("สรุปประจำเดือน");
  s1.columns = [
    { header: "หมวดหมู่", key: "category", width: 28 },
    { header: "ประเภท", key: "type", width: 14 },
    { header: "ยอดรวม (บาท)", key: "total", width: 18 },
  ];
  s1.addRow({ category: "รายรับรวม", type: "สรุป", total: report.totalIncome });
  s1.addRow({ category: "รายจ่ายรวม", type: "สรุป", total: report.totalExpense });
  s1.addRow({ category: "คงเหลือสุทธิ", type: "สรุป", total: report.netProfit });
  s1.addRow({});
  for (const c of report.categories) {
    s1.addRow({
      category: c.category,
      type: c.type === "income" ? "รายรับ" : "รายจ่าย",
      total: c.total,
    });
  }
  s1.getColumn("total").numFmt = "#,##0.00";

  // Sheet 2: รายการเดินบัญชี
  const s2 = wb.addWorksheet("รายการเดินบัญชี");
  s2.columns = [
    { header: "วันที่", key: "date", width: 14 },
    { header: "ประเภท", key: "type", width: 12 },
    { header: "หมวดหมู่", key: "category", width: 22 },
    { header: "กระเป๋าเงิน", key: "wallet", width: 18 },
    { header: "จำนวนเงิน", key: "amount", width: 16 },
    { header: "หมายเหตุ", key: "note", width: 32 },
  ];
  for (const tx of report.transactions) {
    s2.addRow({
      date: tx.occurred_at,
      type: tx.type === "income" ? "รายรับ" : "รายจ่าย",
      category: tx.category,
      wallet: tx.wallet,
      amount: tx.amount,
      note: tx.note ?? "",
    });
  }
  s2.getColumn("amount").numFmt = "#,##0.00";

  // Sheet 3: ค้างชำระ
  const s3 = wb.addWorksheet("ค้างชำระ");
  s3.columns = [
    { header: "บิล #", key: "id", width: 10 },
    { header: "สมาชิก", key: "member", width: 26 },
    { header: "แพ็กเกจ", key: "pkg", width: 18 },
    { header: "ยอดโอน", key: "amount", width: 16 },
    { header: "ครบกำหนด", key: "due", width: 14 },
    { header: "สถานะ", key: "status", width: 14 },
  ];
  for (const inv of report.overdueList) {
    s3.addRow({
      id: inv.id,
      member: inv.memberName,
      pkg: inv.packageName,
      amount: inv.uniqueAmount,
      due: inv.dueDate ?? "-",
      status: inv.status === "overdue" ? "เลยกำหนด" : "รอชำระ",
    });
  }
  s3.getColumn("amount").numFmt = "#,##0.00";

  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(Buffer.from(buf), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="klongrian-fc-finance-${monthKey}.xlsx"`,
    },
  });
}
