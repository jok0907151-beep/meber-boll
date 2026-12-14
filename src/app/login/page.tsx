"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Shield } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { PasskeyLoginButton } from "@/components/auth/passkey-login-button";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg("");
    const sb = createClient();
    const { data: authData, error } = mode === "login"
      ? await sb.auth.signInWithPassword({ email, password })
      : await sb.auth.signUp({ email, password, options: { data: { full_name: name } } });
    if (error) {
      setBusy(false);
      return setMsg(error.message);
    }
    let target = "/member";
    if (authData.user) {
      const { data: profile } = await sb.from("profiles").select("role").eq("id", authData.user.id).single();
      if (profile?.role === "owner" || profile?.role === "finance") target = "/admin";
      else if (profile?.role === "coach") target = "/coach/scan";
    }
    setBusy(false);
    router.push(target);
    router.refresh();
  }

  const input = "min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-accent-green";
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-5 py-10">
      <div className="mb-8 text-center">
        <div className="mx-auto mb-3 grid h-16 w-16 place-items-center rounded-2xl bg-primary text-white shadow-md shadow-primary/20">
          <Shield className="h-8 w-8 stroke-[2.2]" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">คลองเรียน เอฟซี</h1>
        <p className="mt-1 text-sm text-muted">ระบบสมาชิกฟุตบอล คลองเรียน 2</p>
      </div>
      <form onSubmit={submit} className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
        {mode === "signup" && <input className={input} placeholder="ชื่อ-นามสกุล" value={name} onChange={(e) => setName(e.target.value)} required />}
        <input className={input} type="email" placeholder="อีเมล" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className={input} type="password" placeholder="รหัสผ่าน (อย่างน้อย 6 ตัว)" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required />
        {msg && <p className="text-sm text-danger">{msg}</p>}
        <button disabled={busy} className="h-12 w-full rounded-xl bg-primary font-bold text-white hover:bg-primary-dark disabled:opacity-60">
          {busy ? "กำลังดำเนินการ..." : mode === "login" ? "เข้าสู่ระบบ" : "สมัครสมาชิก"}
        </button>
        <PasskeyLoginButton />
      </form>
      <button onClick={() => setMode(mode === "login" ? "signup" : "login")} className="mt-4 text-sm font-medium text-secondary">
        {mode === "login" ? "ยังไม่มีบัญชี? สมัครสมาชิก" : "มีบัญชีแล้ว? เข้าสู่ระบบ"}
      </button>
    </main>
  );
}
