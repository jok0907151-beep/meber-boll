"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function LiffLinkPage() {
  const router = useRouter();
  const liffId = process.env.NEXT_PUBLIC_LINE_LIFF_ID;
  const [status, setStatus] = useState(
    liffId ? "กำลังเชื่อมต่อ LINE..." : "ยังไม่ได้ตั้งค่า NEXT_PUBLIC_LINE_LIFF_ID กรุณาใช้รหัสผูกบัญชีแทน"
  );
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!liffId) return;

    let cancelled = false;
    const s = document.createElement("script");
    s.src = "https://static.line-scdn.net/liff/edge/2/sdk.js";
    s.onload = async () => {
      if (cancelled) return;
      const liff = (window as unknown as {
        liff: {
          init: (o: { liffId: string }) => Promise<void>;
          isLoggedIn: () => boolean;
          login: () => void;
          getIDToken: () => string | null;
        };
      }).liff;
      await liff.init({ liffId });
      if (!liff.isLoggedIn()) {
        liff.login();
        return;
      }
      const idToken = liff.getIDToken();
      const res = await fetch("/api/line/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
      if (res.status === 401) {
        router.push("/login?next=/liff/link");
        return;
      }
      if (res.ok) {
        setStatus("เชื่อมต่อ LINE สำเร็จ ✅");
        setDone(true);
      } else {
        setStatus("เชื่อมต่อไม่สำเร็จ กรุณาลองใช้รหัส KR-XXXXXX");
      }
    };
    document.body.appendChild(s);
    return () => {
      cancelled = true;
    };
  }, [liffId, router]);

  return (
    <main className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center px-5 py-12 text-center">
      <div className="w-full rounded-3xl bg-white p-6 shadow-sm">
        <p className="text-lg font-bold text-ink">{status}</p>
        {done && (
          <Link href="/member" className="mt-4 inline-block rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white">
            กลับหน้าสมาชิก
          </Link>
        )}
      </div>
    </main>
  );
}
