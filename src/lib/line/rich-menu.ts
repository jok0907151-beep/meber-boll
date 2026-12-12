export function buildRichMenuDefinition(appUrl: string) {
  return {
    size: { width: 2500, height: 843 },
    selected: true,
    name: "คลองเรียน เอฟซี เมนูหลัก",
    chatBarText: "เมนูสมาชิก ⚽",
    areas: [
      {
        bounds: { x: 0, y: 0, width: 625, height: 843 },
        action: { type: "uri", label: "บัตรสมาชิก", uri: `${appUrl}/member` },
      },
      {
        bounds: { x: 625, y: 0, width: 625, height: 843 },
        action: { type: "uri", label: "ชำระเงิน", uri: `${appUrl}/member` },
      },
      {
        bounds: { x: 1250, y: 0, width: 625, height: 843 },
        action: { type: "postback", label: "สถานะของฉัน", data: "action=my_status" },
      },
      {
        bounds: { x: 1875, y: 0, width: 625, height: 843 },
        action: { type: "uri", label: "ผูกบัญชี", uri: `${appUrl}/member/link-line` },
      },
    ],
  };
}
