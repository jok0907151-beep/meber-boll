import { describe, it, expect } from "vitest";
import { parseBankNotification } from "./bank-parser";

describe("parseBankNotification", () => {
  it("parses K PLUS incoming notification", () => {
    const res = parseBankNotification("K PLUS: เงินเข้าบัญชี ฿500.17 จาก นาย สมชาย ใจดี Ref: K123456");
    expect(res).toEqual({
      amount: 500.17,
      bankCode: "KBANK",
      senderName: "นาย สมชาย ใจดี",
      refNo: "K123456",
    });
  });

  it("parses SCB Easy incoming notification", () => {
    const res = parseBankNotification("SCB Easy: รับโอนเงิน 300.25 บาท จาก นางสาว สมหญิง");
    expect(res?.amount).toBe(300.25);
    expect(res?.bankCode).toBe("SCB");
  });

  it("parses Krungthai NEXT and Bualuang incoming notifications", () => {
    expect(parseBankNotification("Krungthai NEXT รับเงินเข้า 1,250.50 บาท")?.bankCode).toBe("KTB");
    expect(parseBankNotification("BualuangM เงินเข้า 50.09 บาท")?.bankCode).toBe("BBL");
  });

  it("returns null for outgoing transactions or general chat messages", () => {
    expect(parseBankNotification("K PLUS: โอนเงินออก 500.00 บาท")).toBeNull();
    expect(parseBankNotification("สวัสดีครับโค้ช วันนี้ซ้อมกี่โมง")).toBeNull();
  });
});
