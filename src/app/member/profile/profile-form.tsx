"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { updateProfile } from "./actions";

type ProfileData = {
  member_code?: string | null;
  member_code_10?: string | null;
  full_name: string;
  phone: string | null;
  bank_account_name: string | null;
  birth_date: string | null;
  age_group: string | null;
  parent_name: string | null;
  jersey_number: string | null;
  checkin_pin?: string | null;
  address?: string | null;
  page_name?: string | null;
  line_contact_id?: string | null;
  blood_type?: string | null;
  occupation?: string | null;
  other_notes?: string | null;
};

export function ProfileForm({
  profile,
  ageGroups,
  allowChangeRegCode = true,
}: {
  profile: ProfileData;
  ageGroups: string[];
  allowChangeRegCode?: boolean;
}) {
  const router = useRouter();
  const [childName, setChildName] = useState("");
  const [childAgeGroup, setChildAgeGroup] = useState(ageGroups[0] ?? "U10");
  const [childMsg, setChildMsg] = useState("");
  const [busyChild, setBusyChild] = useState(false);

  async function addChild(e: React.FormEvent) {
    e.preventDefault();
    if (!childName.trim()) return;
    setBusyChild(true);
    setChildMsg("");
    const res = await fetch("/api/member/children", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName: childName, ageGroup: childAgeGroup }),
    });
    setBusyChild(false);
    if (res.ok) {
      setChildName("");
      setChildMsg("เพิ่มบุตรหลานเรียบร้อย ✅");
      router.refresh();
    } else {
      const j = await res.json().catch(() => ({}));
      setChildMsg(j.error || "เพิ่มไม่สำเร็จ");
    }
  }

  const input = "min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm";
  return (
    <div className="space-y-5">
      <form action={updateProfile} className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-ink">ข้อมูลส่วนตัว</h2>
          {profile.member_code && (
            <span className="rounded-full bg-accent-blue px-3 py-1 text-xs font-bold text-secondary">
              รหัสสมาชิก: {profile.member_code}
            </span>
          )}
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-muted">ชื่อ-นามสกุล</label>
          <input name="fullName" defaultValue={profile.full_name} required className={input} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-muted">เบอร์โทร</label>
            <input name="phone" defaultValue={profile.phone ?? ""} className={input} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-muted">รุ่นอายุ</label>
            <select name="ageGroup" defaultValue={profile.age_group ?? ""} className={input}>
              <option value="">-- ไม่ระบุ --</option>
              {ageGroups.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-muted">วันเกิด</label>
            <input name="birthDate" type="date" defaultValue={profile.birth_date ?? ""} className={input} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-muted">เบอร์เสื้อ</label>
            <input name="jerseyNumber" defaultValue={profile.jersey_number ?? ""} className={input} />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-muted">ชื่อบัญชีธนาคารที่ใช้โอน (ช่วยจับคู่สลิป)</label>
          <input name="bankAccountName" defaultValue={profile.bank_account_name ?? ""} className={input} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-muted">ชื่อผู้ปกครอง (กรณีเยาวชน)</label>
          <input name="parentName" defaultValue={profile.parent_name ?? ""} className={input} />
        </div>
        <div className="space-y-2 rounded-xl bg-slate-50 p-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-muted">
              รหัสลงทะเบียน 10 หลัก (ใช้กรอกที่เครื่องแอดมิน){!allowChangeRegCode ? " — ล็อกการแก้ไขโดยแอดมิน" : ""}
            </label>
            <div className="flex gap-2">
              <input
                id="profileCode10"
                name="memberCode10"
                defaultValue={profile.member_code_10 ?? ""}
                maxLength={10}
                readOnly={!allowChangeRegCode}
                placeholder="เช่น 6912345678"
                className={`${input} ${!allowChangeRegCode ? "bg-slate-100 text-muted" : ""}`}
              />
              {allowChangeRegCode && (
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById("profileCode10") as HTMLInputElement | null;
                    if (el) el.value = String(Math.floor(1000000000 + Math.random() * 9000000000));
                  }}
                  className="shrink-0 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-secondary"
                >
                  สุ่มใหม่
                </button>
              )}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-muted">PIN เช็กชื่อที่แท็บเล็ตสนาม (4-6 หลัก)</label>
            <input name="checkinPin" defaultValue={profile.checkin_pin ?? ""} readOnly={!allowChangeRegCode} maxLength={6} placeholder="เช่น 1234" className={`${input} ${!allowChangeRegCode ? "bg-slate-100 text-muted" : ""}`} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-muted">กรุ๊ปเลือด</label>
            <select name="bloodType" defaultValue={profile.blood_type ?? ""} className={input}>
              <option value="">-- ไม่ระบุ --</option>
              <option value="A">A</option>
              <option value="B">B</option>
              <option value="AB">AB</option>
              <option value="O">O</option>
              <option value="ไม่ทราบ">ไม่ทราบ</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-muted">อาชีพ / สถานศึกษา</label>
            <input name="occupation" defaultValue={profile.occupation ?? ""} className={input} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-muted">ไอดีไลน์ (LINE ID)</label>
            <input name="lineContactId" defaultValue={profile.line_contact_id ?? ""} className={input} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-muted">ชื่อเพจ / เฟซบุ๊ก</label>
            <input name="pageName" defaultValue={profile.page_name ?? ""} className={input} />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-muted">ที่อยู่ปัจจุบัน</label>
          <textarea name="address" rows={2} defaultValue={profile.address ?? ""} className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-muted">ข้อมูลอื่น ๆ</label>
          <input name="otherNotes" defaultValue={profile.other_notes ?? ""} className={input} />
        </div>
        <button className="min-h-11 w-full rounded-xl bg-primary font-bold text-white hover:bg-primary-dark">
          บันทึกข้อมูล
        </button>
      </form>

      <form onSubmit={addChild} className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="font-bold text-ink">โหมดผู้ปกครอง: เพิ่มบุตรหลาน</h2>
        <p className="text-xs text-muted">จัดการบัตร QR และจ่ายค่าสมาชิกให้บุตรหลานได้จากบัญชีเดียว</p>
        <div className="flex gap-2">
          <input
            value={childName}
            onChange={(e) => setChildName(e.target.value)}
            placeholder="ชื่อ-นามสกุล บุตรหลาน"
            required
            className="min-h-11 flex-1 rounded-xl border border-slate-200 px-3 text-sm"
          />
          <select
            value={childAgeGroup}
            onChange={(e) => setChildAgeGroup(e.target.value)}
            className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm"
          >
            {ageGroups.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
        </div>
        {childMsg && <p className="text-xs font-bold text-primary-dark">{childMsg}</p>}
        <button
          disabled={busyChild}
          className="min-h-11 w-full rounded-xl bg-secondary font-bold text-white hover:opacity-90 disabled:opacity-50"
        >
          {busyChild ? "กำลังเพิ่ม..." : "+ เพิ่มบุตรหลาน"}
        </button>
      </form>
    </div>
  );
}
