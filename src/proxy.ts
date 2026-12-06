import { convexAuthNextjsProxy, nextjsProxyRedirect } from "@/lib/convexAuth";

export const proxy = convexAuthNextjsProxy(async (request, { isAuthenticated }) => {
  const pathname = request.nextUrl.pathname;
  const hasOAuthCode = request.nextUrl.searchParams.has("code");

  if (pathname === "/login") {
    if (!hasOAuthCode && (await isAuthenticated())) {
      return nextjsProxyRedirect(request, "/");
    }
    return;
  }

  if (!hasOAuthCode && !(await isAuthenticated())) {
    return nextjsProxyRedirect(request, "/login");
  }
});

export const config = {
  matcher: [
    "/((?!auth|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
