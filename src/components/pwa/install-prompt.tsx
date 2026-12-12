"use client";
import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIos, setShowIos] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    const isDismissed = localStorage.getItem("kr_pwa_dismissed") === "1";
    const isStandalone = window.matchMedia("(display-mode: standalone)").matches;
    if (isDismissed || isStandalone) return;

    const ua = navigator.userAgent;
    const isIos = /iPhone|iPad|iPod/i.test(ua) && !/CriOS|FxiOS/i.test(ua);
    if (isIos) {
      const id = requestAnimationFrame(() => {
        setShowIos(true);
        setDismissed(false);
      });
      return () => cancelAnimationFrame(id);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setDismissed(false);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  if (dismissed || (!deferred && !showIos)) return null;

  function close() {
    localStorage.setItem("kr_pwa_dismissed", "1");
    setDismissed(true);
  }

  return (
    <div className="mx-5 mt-3 flex items-center justify-between gap-3 rounded-2xl border border-primary/20 bg-accent-green/60 p-3 text-sm">
      <div className="flex-1">
        <p className="font-bold text-primary-dark">ติดตั้งแอป คลองเรียน เอฟซี</p>
        <p className="text-xs text-ink">
          {showIos
            ? "แตะปุ่ม แชร์ (Share) ด้านล่าง แล้วเลือก 'เพิ่มไปยังหน้าจอโฮม'"
            : "เพิ่มลงหน้าจอมือถือ เปิดบัตร QR ได้เร็วขึ้น"}
        </p>
      </div>
      {deferred && (
        <button
          type="button"
          onClick={async () => {
            await deferred.prompt();
            await deferred.userChoice;
            close();
          }}
          className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-white"
        >
          <Download className="h-3.5 w-3.5" />
          ติดตั้ง
        </button>
      )}
      <button type="button" onClick={close} aria-label="ปิด" className="p-1 text-muted">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
