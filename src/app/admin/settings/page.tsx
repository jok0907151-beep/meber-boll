import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { saveSettings } from "./actions";

export const instant = false;

export default async function SettingsPage() {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  const { data: me } = await sb.from("profiles").select("role").eq("id", user!.id).single();
  if (!me || me.role !== "owner") redirect("/admin");

  const { data: rows } = await sb.from("settings").select("key, value");
  const map = new Map((rows ?? []).map((r) => [r.key, r.value]));

  const promptpayId = String(map.get("promptpay_id") ?? "0000000000").replace(/^"|"$/g, "");
  const autoMatch = map.get("auto_match_enabled") === true || map.get("auto_match_enabled") === "true";
  const coachFieldPay = map.get("coach_field_pay_enabled") !== false && map.get("coach_field_pay_enabled") !== "false";
  const kioskEnabled = map.get("kiosk_enabled") !== false && map.get("kiosk_enabled") !== "false";
  const selfCheckinEnabled = map.get("self_checkin_enabled") !== false && map.get("self_checkin_enabled") !== "false";
  const allowMemberChangeRegCode = map.get("allow_member_change_reg_code") !== false && map.get("allow_member_change_reg_code") !== "false";
  const requireMemberConfirm = map.get("require_member_confirm_manual") !== false && map.get("require_member_confirm_manual") !== "false";
  const dynamicQrEnabled = map.get("dynamic_qr_enabled") !== false && map.get("dynamic_qr_enabled") !== "false";
  const geofenceEnabled = map.get("geofence_enabled") === true || map.get("geofence_enabled") === "true";
  const fieldLat = String(map.get("field_lat") ?? "7.0086").replace(/^"|"$/g, "");
  const fieldLng = String(map.get("field_lng") ?? "100.4747").replace(/^"|"$/g, "");
  const fieldRadiusM = String(map.get("field_radius_m") ?? "250").replace(/^"|"$/g, "");
  const gdriveSyncEnabled = map.get("gdrive_sync_enabled") === true || map.get("gdrive_sync_enabled") === "true";
  const gdriveFolderId = String(map.get("gdrive_folder_id") ?? "").replace(/^"|"$/g, "");
  const gdriveWebhookUrl = String(map.get("gdrive_webhook_url") ?? "").replace(/^"|"$/g, "");
  const sources = Array.isArray(map.get("line_bank_feed_sources"))
    ? (map.get("line_bank_feed_sources") as string[]).join(", ")
    : "";
  const ageGroups = Array.isArray(map.get("age_groups"))
    ? (map.get("age_groups") as string[]).join(", ")
    : "U8, U10, U12, U14, U16, U18, Open, Veteran";

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-6">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">ตั้งค่าระบบ (Owner เท่านั้น)</h1>
          <p className="text-sm text-muted">ตั้งค่า PromptPay และสวิตช์เปิด/ปิดระบบดึงยอดอัตโนมัติ v2</p>
        </div>
        <Link href="/admin/audit-logs" className="text-sm font-bold text-secondary hover:underline">
          ดู Audit Log →
        </Link>
      </div>

      <form action={saveSettings} className="space-y-5 rounded-2xl bg-white p-6 shadow-sm">
        <div>
          <label className="mb-1 block text-sm font-bold text-ink">เลข PromptPay ชมรม (เบอร์โทร 10 หลัก หรือ เลขบัตร/นิติบุคคล 13 หลัก)</label>
          <input
            name="promptpayId"
            defaultValue={promptpayId}
            required
            className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
          />
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              name="autoMatchEnabled"
              defaultChecked={autoMatch}
              className="mt-1 h-4 w-4 accent-primary"
            />
            <div>
              <p className="font-bold text-ink">เปิดใช้งาน Payment v2 Auto-Match (ดึงยอดเงินเข้าจาก LINE อัตโนมัติ)</p>
              <p className="text-xs text-muted">
                ค่าเริ่มต้นคือปิดไว้ (v1 ใช้แนบสลิป + แอดมินยืนยัน) เมื่อเปิดแล้ว ระบบจะจับคู่ยอดเศษสตางค์อัตโนมัติเฉพาะรายการที่ตรงกัน 100%
              </p>
            </div>
          </label>
        </div>

        <div>
          <label className="mb-1 block text-sm font-bold text-ink">LINE Group / User ID ที่อนุญาตให้ส่งแจ้งเตือนธนาคาร (คั่นด้วยจุลภาค)</label>
          <input
            name="bankFeedSources"
            defaultValue={sources}
            placeholder="เช่น C1234abcd..., U9876efgh..."
            className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
          />
        </div>

        <div className="space-y-2 rounded-2xl border border-primary/20 bg-accent-green/30 p-4">
          <p className="text-sm font-bold text-primary-dark">โหมดเช็กชื่อและเก็บเงินหน้าสนาม (เปิด/ปิดได้ตามต้องการ)</p>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm">
            <input type="checkbox" name="coachFieldPayEnabled" defaultChecked={coachFieldPay} className="h-4 w-4 accent-primary" />
            <span>เปิดให้โค้ชเก็บเงินสด / โชว์ QR PromptPay ทันทีในหน้าสแกน (`/coach/scan`)</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm">
            <input type="checkbox" name="kioskEnabled" defaultChecked={kioskEnabled} className="h-4 w-4 accent-primary" />
            <span>เปิดโหมดแท็บเล็ตสนาม (`/kiosk`) ให้สมาชิกกดชื่อ + PIN 4 หลักเช็กชื่อเอง</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm">
            <input type="checkbox" name="selfCheckinEnabled" defaultChecked={selfCheckinEnabled} className="h-4 w-4 accent-primary" />
            <span>เปิดโหมดสแกน QR สนาม (`/member/self-checkin`) ให้สมาชิกเช็กชื่อจากมือถือตัวเอง</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm">
            <input type="checkbox" name="allowMemberChangeRegCode" defaultChecked={allowMemberChangeRegCode} className="h-4 w-4 accent-primary" />
            <span>อนุญาตให้สมาชิกเปลี่ยนรหัสลงทะเบียน 10 หลัก / PIN ด้วยตนเองได้ (ในหน้าโปรไฟล์)</span>
          </label>
        </div>

        <div className="space-y-3 rounded-2xl border border-secondary/20 bg-accent-blue/30 p-4">
          <p className="text-sm font-bold text-secondary">ระบบป้องกันการแกล้งกันในการเช็กชื่อ</p>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm">
            <input type="checkbox" name="requireMemberConfirm" defaultChecked={requireMemberConfirm} className="h-4 w-4 accent-primary" />
            <span>แอดมิน/โค้ชกดเช็กชื่อแบบ Manual → ต้องรอสมาชิกกด &quot;อนุญาต/ยืนยัน&quot; บนมือถือตัวเอง</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm">
            <input type="checkbox" name="dynamicQrEnabled" defaultChecked={dynamicQrEnabled} className="h-4 w-4 accent-primary" />
            <span>บัตร QR สมาชิกเปลี่ยนรหัสทุก 60 วินาที (Dynamic QR กันแคปหน้าจอส่งต่อ)</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm">
            <input type="checkbox" name="geofenceEnabled" defaultChecked={geofenceEnabled} className="h-4 w-4 accent-primary" />
            <span>ตรวจพิกัด GPS สนามเมื่อสมาชิกกดสแกนนิ้วเช็กชื่อเอง (กันกดจากที่บ้าน)</span>
          </label>
          <div className="grid grid-cols-3 gap-2 pt-1">
            <div>
              <label className="mb-1 block text-xs text-muted">ละติจูดสนาม</label>
              <input name="fieldLat" defaultValue={fieldLat} className="min-h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted">ลองจิจูดสนาม</label>
              <input name="fieldLng" defaultValue={fieldLng} className="min-h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted">รัศมี (เมตร)</label>
              <input name="fieldRadiusM" type="number" defaultValue={fieldRadiusM} className="min-h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs" />
            </div>
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4">
          <p className="text-sm font-bold text-primary-dark">เชื่อมต่อ Google Drive ฟรี (เก็บรูป & วิดีโอกิจกรรม)</p>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm">
            <input type="checkbox" name="gdriveSyncEnabled" defaultChecked={gdriveSyncEnabled} className="h-4 w-4 accent-primary" />
            <span>เปิดส่งรูป/วิดีโอไปเก็บที่ Google Drive อัตโนมัติ (ค่อยเสียบทีหลังได้)</span>
          </label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-muted">Google Drive Folder ID</label>
              <input name="gdriveFolderId" defaultValue={gdriveFolderId} placeholder="เช่น 1AbCdEf..." className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted">Apps Script Webhook URL (ฟรี)</label>
              <input name="gdriveWebhookUrl" defaultValue={gdriveWebhookUrl} placeholder="https://script.google.com/macros/s/..." className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs" />
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-bold text-ink">รุ่นอายุในชมรม (คั่นด้วยจุลภาค)</label>
          <input
            name="ageGroups"
            defaultValue={ageGroups}
            placeholder="U8, U10, U12, U14, U16, U18, Open, Veteran"
            className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
          />
        </div>

        <button className="min-h-11 rounded-xl bg-primary px-6 font-bold text-white hover:bg-primary-dark">
          บันทึกการตั้งค่า
        </button>
      </form>
    </main>
  );
}
