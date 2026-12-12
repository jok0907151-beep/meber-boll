import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: req });
          list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
        },
      },
    }
  );
  const { data: claimsData } = await supabase.auth.getClaims();
  const user = claimsData?.claims ?? null;
  const path = req.nextUrl.pathname;

  if (!user) {
    if (path.startsWith("/api/admin") || path.startsWith("/api/coach") || path.startsWith("/api/kiosk")) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    if (path.startsWith("/member") || path.startsWith("/admin") || path.startsWith("/coach") || path.startsWith("/kiosk")) {
      return NextResponse.redirect(new URL("/login", req.url));
    }
  }
  return res;
}

export const config = {
  matcher: ["/member/:path*", "/admin/:path*", "/coach/:path*", "/kiosk/:path*", "/api/admin/:path*", "/api/coach/:path*", "/api/kiosk/:path*"],
};
