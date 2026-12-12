export type ParsedBankTx = {
  amount: number;
  bankCode: "KBANK" | "SCB" | "KTB" | "BBL" | "PROMPTPAY" | "OTHER";
  senderName: string | null;
  refNo: string | null;
};

const OUTGOING_KEYWORDS = ["ถอนเงิน", "โอนเงินออก", "ชำระค่าสินค้า", "หักบัญชี", "จ่ายบิล"];
const INCOMING_KEYWORDS = ["เงินเข้า", "รับเงิน", "รับโอน", "โอนเข้า", "ฝากเงิน"];

export function parseBankNotification(rawText: string): ParsedBankTx | null {
  const text = rawText.trim();
  if (!text) return null;

  if (OUTGOING_KEYWORDS.some((kw) => text.includes(kw)) && !INCOMING_KEYWORDS.some((kw) => text.includes(kw))) {
    return null;
  }
  if (!INCOMING_KEYWORDS.some((kw) => text.includes(kw))) {
    return null;
  }

  const amtMatch = text.match(/(?:฿|THB|จำนวน|ยอด|เข้า)\s*([0-9,]+\.\d{2})/i) ?? text.match(/([0-9,]+\.\d{2})\s*(?:บาท|THB)/i);
  if (!amtMatch) return null;

  const amount = Number(amtMatch[1].replace(/,/g, ""));
  if (!Number.isFinite(amount) || amount <= 0) return null;

  let bankCode: ParsedBankTx["bankCode"] = "OTHER";
  if (/K\s*PLUS|กสิกร|KBANK/i.test(text)) bankCode = "KBANK";
  else if (/SCB|ไทยพาณิชย์/i.test(text)) bankCode = "SCB";
  else if (/Krungthai|กรุงไทย|KTB/i.test(text)) bankCode = "KTB";
  else if (/Bualuang|กรุงเทพ|BBL/i.test(text)) bankCode = "BBL";
  else if (/PromptPay|พร้อมเพย์/i.test(text)) bankCode = "PROMPTPAY";

  const senderMatch = text.match(/(?:จาก|From)\s+([^\n\r()]+?)(?:\s+(?:เข้า|เลขที่|Ref|$))/i);
  const refMatch = text.match(/(?:Ref|อ้างอิง|เลขที่รายการ)[:\s#]*([A-Za-z0-9_-]{6,})/i);

  return {
    amount: Number(amount.toFixed(2)),
    bankCode,
    senderName: senderMatch ? senderMatch[1].trim() : null,
    refNo: refMatch ? refMatch[1].trim() : null,
  };
}
