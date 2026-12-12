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

  const [{ data: profile }, { data: creds }, { data: ageRow }] = await Promise.all([
    sb
      .from("profiles")
      .select("full_name, phone, bank_account_name, birth_date, age_group, parent_name, jersey_number")
      .eq("id", activeId)
      .single(),
    sb.from("webauthn_credentials").select("id, device_name, created_at").eq("user_id", user!.id),
    sb.from("settings").select("value").eq("key", "age_groups").maybeSingle(),
  ]);

  const ageGroups: string[] = Array.isArray(ageRow?.value)
    ? ageRow.value
    : ["U8", "U10", "U12", "U14", "U16", "U18", "Open", "Veteran"];

  return (
    <main className="mx-auto w-full max-w-md space-y-5 px-5 py-6">
      <h1 className="text-2xl font-bold text-ink">โปรไฟล์ & การตั้งค่า</h1>
      {profile && <ProfileForm profile={profile} ageGroups={ageGroups} />}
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
