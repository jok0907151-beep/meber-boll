import Link from "next/link";

export default function OfflinePage() {
  return (
    <main className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center px-5 py-16 text-center">
      <div className="rounded-3xl bg-white p-8 shadow-sm">
        <p className="text-4xl">📡</p>
        <h1 className="mt-3 text-xl font-bold text-ink">ไม่มีการเชื่อมต่ออินเทอร์เน็ต</h1>
        <p className="mt-1 text-sm text-muted">กรุณาตรวจสอบสัญญาณมือถือหรือ Wi-Fi แล้วลองใหม่อีกครั้ง</p>
        <Link href="/member" className="mt-5 inline-block rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white">
          ลองโหลดใหม่
        </Link>
      </div>
    </main>
  );
}
