import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifySession } from "@/lib/auth/session";
import { DEMO_ONLY } from "@/lib/demo/mode";

const PRIVATE = /^\/(routes|alerts|account)(\/|$)/;

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (DEMO_ONLY) {
    return pathname === "/demo"
      ? NextResponse.next()
      : NextResponse.redirect(new URL("/demo", request.url));
  }
  if (!PRIVATE.test(pathname)) return NextResponse.next();

  const token = request.cookies.get("auth_token")?.value;

  if (!token) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const session = await verifySession(token);
  if (!session) {
    const response = NextResponse.redirect(new URL("/login", request.url));
    response.cookies.delete("auth_token");
    return response;
  }

  return NextResponse.next();
}

export const config = {
  // Tudo, menos os arquivos estáticos do Next.
  matcher: ["/((?!_next/).*)"],
};
