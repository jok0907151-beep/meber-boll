import type { LineMessage } from "./client";

function bubble(headerBg: string, headerText: string, bodyContents: Record<string, unknown>[], footerBtn?: { label: string; uri: string }): Record<string, unknown> {
  return {
    type: "bubble",
    header: {
      type: "box",
      layout: "vertical",
      backgroundColor: headerBg,
      contents: [{ type: "text", text: headerText, color: "#FFFFFF", weight: "bold", size: "md" }],
    },
    body: {
      type: "box",
      layout: "vertical",
      spacing: "sm",
      contents: bodyContents,
    },
    ...(footerBtn
      ? {
          footer: {
            type: "box",
            layout: "vertical",
            contents: [
              {
                type: "button",
                style: "primary",
                color: "#16A34A",
                action: { type: "uri", label: footerBtn.label, uri: footerBtn.uri },
              },
            ],
          },
        }
      : {}),
  };
}

export function buildNewBillFlex(invoiceId: number, packageName: string, uniqueAmount: number, dueDate: string | null, payUrl: string): LineMessage {
  return {
    type: "flex",
    altText: `บิลใหม่ #${invoiceId} ยอด ฿${uniqueAmount.toFixed(2)}`,
    contents: bubble(
      "#1D4ED8",
      `⚽ บิลค่าสมาชิก #${invoiceId}`,
      [
        { type: "text", text: `แพ็กเกจ: ${packageName}`, size: "sm" },
        { type: "text", text: `ยอดโอน: ฿${uniqueAmount.toFixed(2)}`, size: "xl", weight: "bold", color: "#15803D" },
        { type: "text", text: `ครบกำหนด: ${dueDate ?? "-"}`, size: "xs", color: "#64748B" },
      ],
      { label: "ชำระเงินทันที", uri: payUrl }
    ),
  };
}

export function buildPaymentApprovedFlex(invoiceId: number, amount: number, packageName: string, endDate: string): LineMessage {
  return {
    type: "flex",
    altText: `ยืนยันการชำระเงิน #${invoiceId} สำเร็จ`,
    contents: bubble("#16A34A", "✅ ยืนยันการชำระเงินแล้ว", [
      { type: "text", text: `บิล #${invoiceId} · ${packageName}`, size: "sm" },
      { type: "text", text: `ยอด ฿${amount.toFixed(2)}`, size: "lg", weight: "bold", color: "#15803D" },
      { type: "text", text: `สมาชิกใช้ได้ถึง: ${endDate}`, size: "sm", color: "#0F172A" },
    ]),
  };
}

export function buildPaymentRejectedFlex(invoiceId: number, reason: string, retryUrl: string): LineMessage {
  return {
    type: "flex",
    altText: `สลิปบิล #${invoiceId} ไม่ผ่านการตรวจสอบ`,
    contents: bubble(
      "#DC2626",
      "❌ สลิปไม่ผ่านการตรวจสอบ",
      [
        { type: "text", text: `บิล #${invoiceId}`, size: "sm", weight: "bold" },
        { type: "text", text: `เหตุผล: ${reason}`, size: "sm", wrap: true },
      ],
      { label: "ส่งสลิปใหม่", uri: retryUrl }
    ),
  };
}

export function buildExpiringFlex(memberName: string, packageName: string, endDate: string, daysLeft: number, renewUrl: string): LineMessage {
  return {
    type: "flex",
    altText: `สมาชิกใกล้หมดอายุในอีก ${daysLeft} วัน`,
    contents: bubble(
      "#F59E0B",
      "⏳ สมาชิกใกล้หมดอายุ",
      [
        { type: "text", text: `คุณ ${memberName}`, size: "sm", weight: "bold" },
        { type: "text", text: `แพ็กเกจ ${packageName} จะหมดอายุในอีก ${daysLeft} วัน (${endDate})`, size: "sm", wrap: true },
      ],
      { label: "ต่ออายุสมาชิก", uri: renewUrl }
    ),
  };
}

export function buildAnnouncementFlex(title: string, body: string, ageGroup: string): LineMessage {
  return {
    type: "flex",
    altText: `📢 ${title}`,
    contents: bubble("#1D4ED8", `📢 ${title}`, [
      { type: "text", text: `กลุ่มเป้าหมาย: ${ageGroup === "all" ? "สมาชิกทุกคน" : ageGroup}`, size: "xs", color: "#64748B" },
      { type: "text", text: body, size: "sm", wrap: true },
    ]),
  };
}
