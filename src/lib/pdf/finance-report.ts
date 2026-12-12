import path from "node:path";
import pdfmake from "pdfmake";
import type { TDocumentDefinitions } from "pdfmake/interfaces";
import { formatTHB } from "@/lib/format";
import type { getMonthlyFinanceReport } from "@/lib/finance/report-query";

const fontsDir = path.join(process.cwd(), "src", "lib", "pdf", "fonts");

pdfmake.addFonts({
  Sarabun: {
    normal: path.join(fontsDir, "Sarabun-Regular.ttf"),
    bold: path.join(fontsDir, "Sarabun-Bold.ttf"),
    italics: path.join(fontsDir, "Sarabun-Regular.ttf"),
    bolditalics: path.join(fontsDir, "Sarabun-Bold.ttf"),
  },
});

type ReportData = Awaited<ReturnType<typeof getMonthlyFinanceReport>>;

export async function buildFinanceReportPdf(report: ReportData): Promise<Buffer> {
  const docDefinition: TDocumentDefinitions = {
    defaultStyle: { font: "Sarabun", fontSize: 10 },
    content: [
      { text: "ชมรมฟุตบอล คลองเรียน เอฟซี (คลองเรียน 2)", style: "header" },
      { text: `รายงานการเงินประจำเดือน ${report.monthKey}`, style: "subheader", margin: [0, 2, 0, 12] },
      {
        table: {
          widths: ["*", "*", "*"],
          body: [
            [
              { text: "รายรับรวม", bold: true, fillColor: "#dcfce7" },
              { text: "รายจ่ายรวม", bold: true, fillColor: "#fee2e2" },
              { text: "คงเหลือสุทธิ", bold: true, fillColor: "#dbeafe" },
            ],
            [
              formatTHB(report.totalIncome),
              formatTHB(report.totalExpense),
              formatTHB(report.netProfit),
            ],
          ],
        },
        margin: [0, 0, 0, 16],
      },
      { text: "สรุปแยกตามหมวดหมู่", bold: true, fontSize: 12, margin: [0, 0, 0, 6] },
      {
        table: {
          headerRows: 1,
          widths: ["*", 80, 110],
          body: [
            [
              { text: "หมวดหมู่", bold: true, fillColor: "#f1f5f9" },
              { text: "ประเภท", bold: true, fillColor: "#f1f5f9" },
              { text: "จำนวนเงิน", bold: true, fillColor: "#f1f5f9", alignment: "right" },
            ],
            ...report.categories.map((c) => [
              c.category,
              c.type === "income" ? "รายรับ" : "รายจ่าย",
              { text: formatTHB(c.total), alignment: "right" as const },
            ]),
          ],
        },
        margin: [0, 0, 0, 16],
      },
      { text: `รายการเดินบัญชี (${report.transactions.length} รายการ)`, bold: true, fontSize: 12, margin: [0, 0, 0, 6] },
      {
        table: {
          headerRows: 1,
          widths: [65, 50, "*", 80, 80],
          body: [
            [
              { text: "วันที่", bold: true, fillColor: "#f1f5f9" },
              { text: "ประเภท", bold: true, fillColor: "#f1f5f9" },
              { text: "หมวดหมู่ / หมายเหตุ", bold: true, fillColor: "#f1f5f9" },
              { text: "กระเป๋า", bold: true, fillColor: "#f1f5f9" },
              { text: "จำนวนเงิน", bold: true, fillColor: "#f1f5f9", alignment: "right" },
            ],
            ...report.transactions.map((t) => [
              t.occurred_at,
              t.type === "income" ? "รายรับ" : "รายจ่าย",
              t.note ? `${t.category} (${t.note})` : t.category,
              t.wallet,
              { text: formatTHB(t.amount), alignment: "right" as const },
            ]),
          ],
        },
      },
      {
        columns: [
          { text: "\n\nลงชื่อ...........................................\nผู้จัดทำรายงาน", alignment: "center" },
          { text: "\n\nลงชื่อ...........................................\nผู้อนุมัติ (เจ้าของชมรม)", alignment: "center" },
        ],
        margin: [0, 24, 0, 0],
      },
    ],
    styles: {
      header: { fontSize: 16, bold: true, color: "#15803d" },
      subheader: { fontSize: 12, bold: true, color: "#1d4ed8" },
    },
  };

  return pdfmake.createPdf(docDefinition).getBuffer();
}
