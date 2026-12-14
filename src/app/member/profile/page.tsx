import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getActiveMemberId } from "@/lib/auth/active-member";
import { PasskeyManager } from "@/components/auth/passkey-manager";
import { PushToggle } from "@/components/pwa/push-toggle";
import { ProfileForm } from "./profile-form";
import { logout } from "./actions";

export const instant = false;

export default async function ProfilePage() {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  const activeId = await getActiveMemberId(user!.id);

  const [{ data: profile }, { data: creds }, { data: ageRow }, { data: mentees }, { data: regCodeFlag }] = await Promise.all([
    sb
      .from("profiles")
      .select("member_code, member_code_10, full_name, phone, bank_account_name, birth_date, age_group, parent_name, jersey_number, checkin_pin, address, page_name, line_contact_id, blood_type, occupation, other_notes, mentor_id")
      .eq("id", activeId)
      .single(),
    sb.from("webauthn_credentials").select("id, device_name, created_at").eq("user_id", user!.id),
    sb.from("settings").select("value").eq("key", "age_groups").maybeSingle(),
    sb.from("profiles").select("id, full_name, nickname, age_group").eq("mentor_id", activeId),
    sb.from("settings").select("value").eq("key", "allow_member_change_reg_code").maybeSingle(),
  ]);
  const allowChangeRegCode = regCodeFlag?.value !== false && regCodeFlag?.value !== "false";

  const { data: mentor } = profile?.mentor_id
    ? await sb.from("profiles").select("full_name, nickname, age_group, phone").eq("id", profile.mentor_id).maybeSingle()
    : { data: null };

  const ageGroups: string[] = Array.isArray(ageRow?.value)
    ? ageRow.value
    : ["U8", "U10", "U12", "U14", "U16", "U18", "Open", "Veteran"];

  return (
    <main className="mx-auto w-full max-w-md space-y-5 px-5 py-6">
      <h1 className="text-2xl font-bold text-ink">โปรไฟล์ & การตั้งค่า</h1>

      {(mentor || (mentees && mentees.length > 0)) && (
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="font-bold text-ink">สายรหัสของฉัน (พี่ดูแลน้อง)</p>
          {mentor && (
            <p className="mt-1.5 text-sm text-secondary">
              พี่รหัส: <span className="font-bold">{mentor.full_name}</span> {mentor.nickname ? `(${mentor.nickname})` : ""} · {mentor.age_group ?? "-"}
            </p>
          )}
          {mentees && mentees.length > 0 && (
            <div className="mt-2 text-sm text-primary-dark">
              <p className="font-bold">น้องรหัสที่ดูแล ({mentees.length}):</p>
              {mentees.map((k) => (
                <p key={k.id} className="text-xs text-ink">• {k.full_name} {k.nickname ? `(${k.nickname})` : ""} · {k.age_group ?? "-"}</p>
              ))}
            </div>
          )}
        </div>
      )}

      {profile && <ProfileForm profile={profile} ageGroups={ageGroups} allowChangeRegCode={allowChangeRegCode} />}
      <PasskeyManager credentials={creds ?? []} />
      <PushToggle />

      <div className="space-y-2 rounded-2xl bg-white p-4 shadow-sm">
        <a
          href="/api/pdpa/export"
          className="flex min-h-11 items-center justify-between rounded-xl px-3 text-sm font-bold text-secondary hover:bg-slate-50"
        >
          <span>ดาวน์โหลดข้อมูลส่วนบุคคล (PDPA JSON)</span>
          <span>↓</span>
        </a>
        <Link
          href="/privacy"
          className="flex min-h-11 items-center justify-between rounded-xl px-3 text-sm font-medium text-ink hover:bg-slate-50"
        >
          <span>นโยบายความเป็นส่วนตัว</span>
          <span>→</span>
        </Link>
        <form action={logout}>
          <button className="min-h-11 w-full rounded-xl bg-red-50 text-sm font-bold text-danger hover:bg-red-100">
            ออกจากระบบ
          </button>
        </form>
      </div>
    </main>
  );
}
