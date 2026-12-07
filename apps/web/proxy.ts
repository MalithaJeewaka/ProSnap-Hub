import { NextRequest, NextResponse } from "next/server";

const ACCESS_COOKIE = "lumi_access_token";
const REFRESH_COOKIE = "lumi_refresh_token";

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname.startsWith("/dashboard")) {
    const hasAccess = request.cookies.has(ACCESS_COOKIE);
    const hasRefresh = request.cookies.has(REFRESH_COOKIE);

    if (!hasAccess && !hasRefresh) {
      const loginUrl = new URL("/auth/login", request.url);
      loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*"],
};
