// สร้าง payload PromptPay (EMVCo) พร้อมยอดเงิน
const f = (id: string, v: string) => id + v.length.toString().padStart(2, "0") + v;

function crc16(s: string) {
  let crc = 0xffff;
  for (let i = 0; i < s.length; i++) {
    crc ^= s.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
  }
  return (crc & 0xffff).toString(16).toUpperCase().padStart(4, "0");
}

export function promptpayPayload(id: string, amount: number) {
  const digits = id.replace(/\D/g, "");
  const target = digits.length >= 13 ? f("02", digits) : f("01", ("0066" + digits.replace(/^0/, "")).padStart(13, "0"));
  const body =
    f("00", "01") + f("01", "12") +
    f("29", f("00", "A000000677010111") + target) +
    f("53", "764") + f("54", amount.toFixed(2)) + f("58", "TH") + "6304";
  return body + crc16(body);
}
