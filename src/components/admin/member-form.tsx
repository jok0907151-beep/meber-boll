"use client";
import { useState } from "react";
import { calculateAge, suggestAgeGroup } from "@/lib/age";

const POSITIONS = ["ผู้รักษาประตู", "กองหลัง", "กองกลาง", "กองหน้า", "อื่น ๆ"];

type MemberInitial = {
  id?: string;
  member_code?: string | null;
  member_code_10?: string | null;
  is_goalkeeper?: boolean;
  full_name?: string;
  nickname?: string | null;
  phone?: string | null;
  email?: string | null;
  birth_date?: string | null;
  age_group?: string | null;
  position?: string | null;
  jersey_number?: string | null;
  bank_account_name?: string | null;
  parent_name?: string | null;
  emergency_phone?: string | null;
  medical_note?: string | null;
  checkin_pin?: string | null;
  address?: string | null;
  page_name?: string | null;
  line_contact_id?: string | null;
  blood_type?: string | null;
  occupation?: string | null;
  other_notes?: string | null;
  is_active?: boolean;
};

type Pkg = { id: number; name: string; price: number; duration_days: number };

export function MemberForm({
  mode,
  initial,
  ageGroups,
  packages,
  action,
}: {
  mode: "create" | "edit";
  initial?: MemberInitial;
  ageGroups: string[];
  packages?: Pkg[];
  action: (fd: FormData) => Promise<void>;
}) {
  const [birthDate, setBirthDate] = useState(initial?.birth_date ?? "");
  const [ageGroup, setAgeGroup] = useState(initial?.age_group ?? "");

  const computedAge = calculateAge(birthDate);
  const suggested = suggestAgeGroup(computedAge, ageGroups);

  function onBirthDateChange(val: string) {
    setBirthDate(val);
    const nextAge = calculateAge(val);
    const nextSug = suggestAgeGroup(nextAge, ageGroups);
    if (nextSug) setAgeGroup(nextSug);
  }

  const input = "min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-primary";
  const label = "mb-1 block text-xs font-bold text-muted";

  return (
    <form action={action} className="space-y-5 rounded-2xl bg-white p-6 shadow-sm">
      {initial?.id && <input type="hidden" name="memberId" value={initial.id} />}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-bold text-ink">
            {mode === "create" ? "ข้อมูลสมาชิกใหม่" : "แก้ไขข้อมูลสมาชิก"}
          </h2>
          <p className="text-xs text-muted">กรอกวันเกิดเพื่อคำนวณอายุและแนะนำรุ่นอายุอัตโนมัติ</p>
        </div>
        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-surface px-4 py-2 text-sm font-bold">
          <input
            type="checkbox"
            name="isActive"
            defaultChecked={initial?.is_active ?? true}
            value="true"
            className="h-4 w-4 accent-primary"
          />
          <span>เปิดใช้งานสมาชิก (Active)</span>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label className={label}>รหัสสมาชิก (เว้นว่างให้ระบบออกให้อัตโนมัติ)</label>
          <input name="memberCode" defaultValue={initial?.member_code ?? ""} placeholder="เช่น KR-0010 หรือเว้นว่าง" className={input} />
        </div>
        <div>
          <label className={label}>ชื่อ-นามสกุล *</label>
          <input name="fullName" defaultValue={initial?.full_name ?? ""} required placeholder="ด.ช. ต้นกล้า คลองเรียน" className={input} />
        </div>
        <div>
          <label className={label}>ชื่อเล่น</label>
          <input name="nickname" defaultValue={initial?.nickname ?? ""} placeholder="น้องต้นกล้า" className={input} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label className={label}>วันเกิด</label>
          <input
            name="birthDate"
            type="date"
            value={birthDate}
            onChange={(e) => onBirthDateChange(e.target.value)}
            className={input}
          />
        </div>
        <div>
          <label className={label}>อายุปัจจุบัน (คำนวณอัตโนมัติ)</label>
          <div className="flex min-h-11 items-center justify-between rounded-xl bg-surface px-3 text-sm font-bold text-secondary">
            <span>{computedAge !== null ? `${computedAge} ปี` : "ยังไม่ระบุวันเกิด"}</span>
            {suggested && suggested !== ageGroup && (
              <button
                type="button"
                onClick={() => setAgeGroup(suggested)}
                className="rounded-lg bg-accent-blue px-2 py-0.5 text-xs text-secondary"
              >
                แนะนำ {suggested}
              </button>
            )}
          </div>
        </div>
        <div>
          <label className={label}>รุ่นอายุ (Age Group)</label>
          <select
            name="ageGroup"
            value={ageGroup}
            onChange={(e) => setAgeGroup(e.target.value)}
            className={input}
          >
            <option value="">-- ไม่ระบุ --</option>
            {ageGroups.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label className={label}>เบอร์โทรศัพท์</label>
          <input name="phone" defaultValue={initial?.phone ?? ""} placeholder="08x-xxx-xxxx" className={input} />
        </div>
        <div>
          <label className={label}>อีเมล (ถ้ามี)</label>
          <input name="email" type="email" defaultValue={initial?.email ?? ""} placeholder="member@example.com" className={input} />
        </div>
        <div>
          <label className={label}>ชื่อบัญชีธนาคารที่ใช้โอน</label>
          <input name="bankAccountName" defaultValue={initial?.bank_account_name ?? ""} placeholder="ช่วยจับคู่สลิป" className={input} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label className={label}>ตำแหน่งที่เล่น</label>
          <select name="position" defaultValue={initial?.position ?? ""} className={input}>
            <option value="">-- ไม่ระบุ --</option>
            {POSITIONS.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={label}>เบอร์เสื้อ</label>
          <input name="jerseyNumber" defaultValue={initial?.jersey_number ?? ""} placeholder="เช่น 10" className={input} />
        </div>
        <div>
          <label className={label}>เบอร์ติดต่อฉุกเฉิน</label>
          <input name="emergencyPhone" defaultValue={initial?.emergency_phone ?? ""} placeholder="เบอร์ผู้ปกครอง/ญาติ" className={input} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label className={label}>ชื่อผู้ปกครอง (กรณีเยาวชน)</label>
          <input name="parentName" defaultValue={initial?.parent_name ?? ""} className={input} />
        </div>
        <div>
          <label className={label}>โรคประจำตัว / แพ้ยา / หมายเหตุ</label>
          <input name="medicalNote" defaultValue={initial?.medical_note ?? ""} placeholder="ไม่มี" className={input} />
        </div>
        <div>
          <label className={label}>PIN เช็กชื่อแท็บเล็ตสนาม (4-6 หลัก)</label>
          <input name="checkinPin" defaultValue={initial?.checkin_pin ?? ""} maxLength={6} placeholder="เช่น 1234" className={input} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-xl bg-slate-50 p-3 sm:grid-cols-2">
        <div>
          <label className={label}>รหัสประจำตัวลงทะเบียน 10 หลัก (เปลี่ยนได้)</label>
          <div className="flex gap-2">
            <input
              id="memberCode10Input"
              name="memberCode10"
              defaultValue={initial?.member_code_10 ?? ""}
              maxLength={10}
              placeholder="เช่น 6912345678 (กรอกในเครื่องแอดมินได้)"
              className={input}
            />
            <button
              type="button"
              onClick={() => {
                const el = document.getElementById("memberCode10Input") as HTMLInputElement | null;
                if (el) el.value = String(Math.floor(1000000000 + Math.random() * 9000000000));
              }}
              className="shrink-0 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-secondary hover:bg-slate-100"
            >
              สุ่ม 10 หลัก
            </button>
          </div>
        </div>
        <label className="flex items-center gap-2 self-end rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-bold text-primary-dark">
          <input type="checkbox" name="isGoalkeeper" defaultChecked={initial?.is_goalkeeper ?? false} className="h-4 w-4 accent-primary" />
          <span>ตำแหน่งผู้รักษาประตู (ประตูฟรีค่าเตะบอล)</span>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label className={label}>กรุ๊ปเลือด</label>
          <select name="bloodType" defaultValue={initial?.blood_type ?? ""} className={input}>
            <option value="">-- ไม่ระบุ --</option>
            <option value="A">A</option>
            <option value="B">B</option>
            <option value="AB">AB</option>
            <option value="O">O</option>
            <option value="ไม่ทราบ">ไม่ทราบ</option>
          </select>
        </div>
        <div>
          <label className={label}>อาชีพ / สถานศึกษา</label>
          <input name="occupation" defaultValue={initial?.occupation ?? ""} placeholder="เช่น นักเรียน / พนักงานบริษัท" className={input} />
        </div>
        <div>
          <label className={label}>ไอดีไลน์ (LINE ID)</label>
          <input name="lineContactId" defaultValue={initial?.line_contact_id ?? ""} placeholder="เช่น @lineid" className={input} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={label}>ชื่อเพจ / เฟซบุ๊ก</label>
          <input name="pageName" defaultValue={initial?.page_name ?? ""} placeholder="ชื่อเฟซบุ๊กหรือเพจ" className={input} />
        </div>
        <div>
          <label className={label}>ข้อมูลอื่น ๆ</label>
          <input name="otherNotes" defaultValue={initial?.other_notes ?? ""} placeholder="รายละเอียดเพิ่มเติม" className={input} />
        </div>
      </div>

      <div>
        <label className={label}>ที่อยู่ปัจจุบัน</label>
        <textarea name="address" rows={2} defaultValue={initial?.address ?? ""} placeholder="บ้านเลขที่ ถนน ตำบล อำเภอ จังหวัด" className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm outline-none focus:border-primary" />
      </div>

      {mode === "create" && packages && packages.length > 0 && (
        <div className="rounded-2xl border border-primary/20 bg-accent-green/30 p-4">
          <p className="mb-2 text-sm font-bold text-primary-dark">แพ็กเกจเริ่มต้น (ตัวเลือกเสริม)</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <select name="initialPackageId" className={input}>
              <option value="0">-- ยังไม่เลือกแพ็กเกจ --</option>
              {packages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (฿{p.price} / {p.duration_days} วัน)
                </option>
              ))}
            </select>
            <select name="initialPackageAction" className={input}>
              <option value="none">ไม่ต้องดำเนินการ</option>
              <option value="invoice">ออกบิลรอสมาชิกจ่าย (PromptPay/แนบสลิป)</option>
              <option value="activate">เปิดใช้งานแพ็กเกจให้ทันที (Active)</option>
            </select>
          </div>
        </div>
      )}

      <button className="min-h-12 w-full rounded-xl bg-primary font-bold text-white hover:bg-primary-dark">
        {mode === "create" ? "+ บันทึกและเพิ่มสมาชิกใหม่" : "บันทึกการแก้ไขข้อมูล"}
      </button>
    </form>
  );
}
