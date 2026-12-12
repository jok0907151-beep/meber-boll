"use client";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";

export function MemberQR({ value, dynamic = false }: { value: string; dynamic?: boolean }) {
  const [refreshed, setRefreshed] = useState<string | null>(null);

  useEffect(() => {
    if (!dynamic) return;
    const timer = setInterval(async () => {
      const res = await fetch("/api/member/qr-token").catch(() => null);
      if (res?.ok) {
        const j = await res.json();
        if (j.value) setRefreshed(j.value);
      }
    }, 45_000);
    return () => clearInterval(timer);
  }, [dynamic]);

  const qrValue = refreshed ?? value;

  return (
    <div className="flex flex-col items-center">
      <QRCodeSVG value={qrValue} size={84} fgColor="#0f172a" />
      {dynamic && <span className="mt-1 text-[10px] font-bold text-primary-dark">รีเฟรชทุก 1 นาที</span>}
    </div>
  );
}
