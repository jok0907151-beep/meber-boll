import Link from "next/link";

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8">
      <div className="rounded-3xl bg-white p-6 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-primary">PDPA · เวอร์ชัน 1.0</p>
        <h1 className="mt-1 text-2xl font-bold text-ink">นโยบายความเป็นส่วนตัว</h1>
        <p className="mt-1 text-sm text-muted">ชมรมฟุตบอล คลองเรียน เอฟซี (คลองเรียน 2)</p>

        <div className="mt-6 space-y-4 text-sm leading-relaxed text-ink">
          <section>
            <h2 className="font-bold text-secondary">1. ข้อมูลที่ชมรมเก็บรวบรวม</h2>
            <p className="mt-1 text-muted">
              ชื่อ-นามสกุล, เบอร์โทรศัพท์, อีเมล, วันเดือนปีเกิด, รุ่นอายุ, ชื่อผู้ปกครอง (กรณีสมาชิกเยาวชน),
              ชื่อบัญชีธนาคารที่ใช้โอนเงิน, รูปภาพสลิปการโอนเงิน และประวัติการเข้าซ้อมของสมาชิก
            </p>
          </section>
          <section>
            <h2 className="font-bold text-secondary">2. วัตถุประสงค์ในการใช้ข้อมูล</h2>
            <p className="mt-1 text-muted">
              เพื่อยืนยันตัวตนสมาชิก ตรวจสอบการชำระค่าบำรุงชมรม ออกใบเสร็จ จัดกลุ่มรุ่นอายุในการฝึกซ้อม
              และแจ้งข่าวสารตารางซ้อม/แข่งขันผ่าน LINE Official Account ของชมรม
            </p>
          </section>
          <section>
            <h2 className="font-bold text-secondary">3. ข้อมูลเยาวชนและสิทธิ์ของเจ้าของข้อมูล</h2>
            <p className="mt-1 text-muted">
              กรณีผู้เล่นอายุต่ำกว่า 20 ปี การสมัครสมาชิกและการยินยอมต้องดำเนินการโดยผู้ปกครอง
              สมาชิกสามารถขอดาวน์โหลดสำเนาข้อมูลส่วนบุคคลของตนเองเป็นไฟล์ JSON ได้ที่หน้าโปรไฟล์ หรือแจ้งแอดมินเพื่อขอแก้ไข/ลบข้อมูล
            </p>
          </section>
        </div>

        <div className="mt-6 flex gap-3">
          <Link href="/member" className="rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white">
            กลับหน้าสมาชิก
          </Link>
          <Link href="/login" className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-bold text-ink">
            หน้าเข้าสู่ระบบ
          </Link>
        </div>
      </div>
    </main>
  );
}
