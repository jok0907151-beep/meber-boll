import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth/require-staff";
import { toMonthKey } from "@/lib/format";
import { getMonthlyFinanceReport } from "@/lib/finance/report-query";
import { buildFinanceReportPdf } from "@/lib/pdf/finance-report";

export async function GET(req: Request) {
  const { sb } = await requireStaff();
  const { searchParams } = new URL(req.url);
  const rawMonth = searchParams.get("month");
  const monthKey = rawMonth && /^\d{4}-\d{2}$/.test(rawMonth) ? rawMonth : toMonthKey();

  const report = await getMonthlyFinanceReport(sb, monthKey);
  const buffer = await buildFinanceReportPdf(report);

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="klongrian-fc-finance-${monthKey}.pdf"`,
    },
  });
}
