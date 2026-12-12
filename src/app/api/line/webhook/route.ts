import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyLineSignature } from "@/lib/line/verify";
import { getUserProfile, replyMessage } from "@/lib/line/client";
import { processBankNotification } from "@/lib/line/auto-match";

type LineEvent = {
  type: string;
  replyToken?: string;
  source?: { type?: string; userId?: string; groupId?: string };
  message?: { type?: string; text?: string };
  postback?: { data?: string };
};

export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-line-signature");
  if (!verifyLineSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const payload = JSON.parse(rawBody) as { events?: LineEvent[] };
  const sb = createAdminClient();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://klongrian-fc.vercel.app";

  const { data: sourcesRow } = await sb
    .from("settings")
    .select("value")
    .eq("key", "line_bank_feed_sources")
    .maybeSingle();
  const bankSources: string[] = Array.isArray(sourcesRow?.value) ? sourcesRow.value : [];

  for (const ev of payload.events ?? []) {
    const userId = ev.source?.userId;
    const sourceId = ev.source?.groupId ?? userId ?? "";

    if (ev.type === "follow" && ev.replyToken) {
      await replyMessage(ev.replyToken, [
        {
          type: "text",
          text: `ยินดีต้อนรับสู่ คลองเรียน เอฟซี ⚽\nเชื่อมต่อบัญชีสมาชิกเพื่อรับแจ้งเตือนบิลและตารางซ้อมได้ที่:\n${appUrl}/member/link-line\nหรือพิมพ์รหัส KR-XXXXXX ที่ได้จากหน้าเว็บส่งมาที่นี่ครับ`,
        },
      ]).catch(() => {});
    } else if (ev.type === "unfollow" && userId) {
      await sb.from("profiles").update({ line_user_id: null, line_linked_at: null }).eq("line_user_id", userId);
    } else if (ev.type === "message" && ev.message?.type === "text" && ev.message.text) {
      const text = ev.message.text.trim();
      const codeMatch = text.match(/^(KR-[A-Z0-9]{6})$/i);

      if (codeMatch && userId && ev.replyToken) {
        const code = codeMatch[1].toUpperCase();
        const { data: linkRow } = await sb
          .from("line_link_codes")
          .select("code, member_id, expires_at, used_at")
          .eq("code", code)
          .maybeSingle();

        if (!linkRow || linkRow.used_at || new Date(linkRow.expires_at) < new Date()) {
          await replyMessage(ev.replyToken, [
            { type: "text", text: "รหัสไม่ถูกต้องหรือหมดอายุแล้ว กรุณาสร้างรหัสใหม่ในหน้าสมาชิกครับ" },
          ]).catch(() => {});
        } else {
          const lineProfile = await getUserProfile(userId).catch(() => null);
          await Promise.all([
            sb
              .from("profiles")
              .update({
                line_user_id: userId,
                line_linked_at: new Date().toISOString(),
                line_display_name: lineProfile?.displayName ?? null,
              })
              .eq("id", linkRow.member_id),
            sb.from("line_link_codes").update({ used_at: new Date().toISOString() }).eq("code", code),
          ]);
          const { data: member } = await sb.from("profiles").select("full_name").eq("id", linkRow.member_id).single();
          await replyMessage(ev.replyToken, [
            { type: "text", text: `✅ เชื่อมต่อบัญชีสำเร็จ! สวัสดีคุณ ${member?.full_name || "สมาชิก"}` },
          ]).catch(() => {});
        }
      } else if (sourceId && bankSources.includes(sourceId)) {
        await processBankNotification(text, sourceId).catch(() => {});
      }
    } else if (ev.type === "postback" && ev.replyToken) {
      const data = ev.postback?.data ?? "";
      if (data === "action=my_status" && userId) {
        const { data: profile } = await sb.from("profiles").select("id, full_name").eq("line_user_id", userId).maybeSingle();
        if (!profile) {
          await replyMessage(ev.replyToken, [
            { type: "text", text: `กรุณาเชื่อมต่อบัญชีก่อนที่ ${appUrl}/member/link-line` },
          ]).catch(() => {});
        } else {
          const [{ data: ms }, { data: bills }] = await Promise.all([
            sb.from("memberships").select("end_date").eq("member_id", profile.id).order("end_date", { ascending: false }).limit(1).maybeSingle(),
            sb.from("invoices").select("id, unique_amount").eq("member_id", profile.id).in("status", ["unpaid", "overdue"]),
          ]);
          await replyMessage(ev.replyToken, [
            {
              type: "text",
              text: `⚽ คุณ ${profile.full_name}\nหมดอายุสมาชิก: ${ms?.end_date ?? "-"}\nบิลค้างชำระ: ${bills?.length ?? 0} รายการ\nดูบัตรสมาชิก: ${appUrl}/member`,
            },
          ]).catch(() => {});
        }
      } else if (data === "action=how_to_link") {
        await replyMessage(ev.replyToken, [
          { type: "text", text: `วิธีผูกบัญชี: เข้าเว็บ ${appUrl}/member/link-line แล้วนำรหัส KR-XXXXXX มาส่งในแชทนี้ครับ` },
        ]).catch(() => {});
      }
    }
  }

  return NextResponse.json({ ok: true });
}
