import { NextRequest, NextResponse } from "next/server";
import { isStagingGatewayException, isStagingPublicPreviewRequest, stagingGatewayAllowsRequest, stagingGatewayConfiguration } from "@/lib/staging-gateway";

const STAGING_ROBOTS = "noindex, nofollow, noarchive";

function shouldIssueBasicChallenge(request: NextRequest, publicPreviewEnabled: boolean) {
  // Fully protected staging deliberately uses the browser's Basic-auth flow for
  // every resource. Public preview is the only mode where background denials
  // must stay silent to avoid native credential prompts while browsing.
  if (!publicPreviewEnabled) return true;
  const pathname = request.nextUrl.pathname;
  if (request.method !== "GET" || isPrefetch(request)) return false;
  if (pathname.startsWith("/api/") || pathname.startsWith("/_next/")) return false;
  if (request.headers.get("rsc") === "1" || request.headers.has("next-router-state-tree")) return false;

  const fetchMode = request.headers.get("sec-fetch-mode");
  const fetchDestination = request.headers.get("sec-fetch-dest");
  const accept = request.headers.get("accept");
  if (fetchMode && fetchMode !== "navigate") return false;
  if (fetchDestination && fetchDestination !== "document") return false;
  if (accept && !accept.toLowerCase().includes("text/html")) return false;

  return pathname === "/admin" || pathname.startsWith("/admin/");
}

function stagingBlockedResponse(configurationState: "invalid" | "enabled", issueBasicChallenge = false) {
  const response = new NextResponse(configurationState === "invalid" ? "Staging access is unavailable." : "Staging authentication required.", {
    status: configurationState === "invalid" ? 503 : 401,
    headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": STAGING_ROBOTS },
  });
  if (configurationState === "enabled" && issueBasicChallenge) response.headers.set("WWW-Authenticate", 'Basic realm="What the UFO staging", charset="UTF-8"');
  return response;
}

function isPrefetch(request: NextRequest) {
  return request.headers.has("next-router-prefetch") || request.headers.get("purpose") === "prefetch";
}

function needsContentSecurityPolicy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  return !isPrefetch(request)
    && !pathname.startsWith("/api/")
    && !pathname.startsWith("/_next/static/")
    && !pathname.startsWith("/_next/image/")
    && pathname !== "/favicon.ico";
}

export function proxy(request: NextRequest) {
  const gateway = stagingGatewayConfiguration();
  const staging = gateway.state !== "disabled";
  if (staging && !isStagingGatewayException(request.method, request.nextUrl.pathname)) {
    if (gateway.state === "invalid") return stagingBlockedResponse("invalid");
    const gatewayAuthenticated = stagingGatewayAllowsRequest(request.headers.get("authorization"), gateway);
    const publicPreviewAllowed = gateway.state === "enabled"
      && gateway.publicPreviewEnabled
      && isStagingPublicPreviewRequest(request.method, request.nextUrl.pathname);
    if (!gatewayAuthenticated && !publicPreviewAllowed) {
      return stagingBlockedResponse("enabled", shouldIssueBasicChallenge(request, gateway.publicPreviewEnabled));
    }
  }

  if (!needsContentSecurityPolicy(request)) {
    const response = NextResponse.next();
    if (staging) response.headers.set("X-Robots-Tag", STAGING_ROBOTS);
    return response;
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const development = process.env.NODE_ENV !== "production";
  const productionHttps = !development && process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://");
  const mapRoute = request.nextUrl.pathname === "/map" || request.nextUrl.pathname.startsWith("/admin/encounters/");
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' 'nonce-${nonce}'`,
    ...(mapRoute ? ["style-src-attr 'unsafe-inline'", "style-src-elem 'self' 'unsafe-inline'"] : []),
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${mapRoute ? " https://tiles.openfreemap.org" : ""}${development ? " ws: wss:" : ""}`,
    "worker-src 'self'",
    "media-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(productionHttps ? ["upgrade-insecure-requests"] : []),
  ].join("; ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", policy);
  if (staging) response.headers.set("X-Robots-Tag", STAGING_ROBOTS);
  return response;
}

export const config = {
  matcher: "/:path*",
};
