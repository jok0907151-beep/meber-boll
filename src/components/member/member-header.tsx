import Link from "next/link";
import { Shield } from "lucide-react";

export function MemberHeader({ isStaff }: { isStaff?: boolean }) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-md items-center justify-between px-5">
        <Link href="/member" className="flex items-center gap-2 font-bold text-ink">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-primary text-base text-white">⚽</span>
          <span>คลองเรียน เอฟซี</span>
        </Link>
        {isStaff && (
          <Link
            href="/admin"
            className="inline-flex items-center gap-1 rounded-lg bg-accent-blue px-2.5 py-1.5 text-xs font-bold text-secondary"
          >
            <Shield className="h-3.5 w-3.5" />
            หลังบ้าน
          </Link>
        )}
      </div>
    </header>
  );
}
