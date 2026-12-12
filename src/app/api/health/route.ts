import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const sb = await createClient();
    const { error } = await sb.from("packages").select("id").limit(1);
    return NextResponse.json(
      {
        ok: !error,
        db: error ? "degraded" : "up",
        timestamp: new Date().toISOString(),
      },
      { status: error ? 503 : 200 }
    );
  } catch {
    return NextResponse.json(
      { ok: false, db: "down", timestamp: new Date().toISOString() },
      { status: 503 }
    );
  }
}
