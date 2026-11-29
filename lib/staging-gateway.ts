import { createHash, timingSafeEqual } from "node:crypto";

export type StagingGatewayConfiguration =
  | { state: "disabled" }
  | { state: "invalid" }
  | { state: "enabled"; username: string; password: string; publicPreviewEnabled: boolean };

const PUBLIC_PREVIEW_PAGES = new Set([
  "/",
  "/about",
  "/contact",
  "/encounters",
  "/guidelines",
  "/matts-files",
  "/mothership",
  "/privacy",
  "/terms",
]);

const PUBLIC_PREVIEW_ASSETS = new Set([
  "/apple-icon.png",
  "/category-cornish.webp",
  "/category-creatures.webp",
  "/category-ghosts.webp",
  "/category-ufo.webp",
  "/favicon-32x32.png",
  "/favicon-48x48.png",
  "/favicon.ico",
  "/icon-192x192.png",
  "/icon-512x512.png",
  "/icon.png",
  "/manifest.webmanifest",
  "/reference-artwork.png",
]);

function fixedLengthEqual(left: string, right: string) {
  const leftHash = createHash("sha256").update(left, "utf8").digest();
  const rightHash = createHash("sha256").update(right, "utf8").digest();
  return timingSafeEqual(leftHash, rightHash);
}

export function stagingGatewayConfiguration(environment: NodeJS.ProcessEnv = process.env): StagingGatewayConfiguration {
  const staging = environment.APP_ENVIRONMENT === "staging";
  const explicitlyEnabled = environment.STAGING_ACCESS_ENABLED === "true";
  const previewValue = environment.STAGING_PUBLIC_PREVIEW_ENABLED ?? "false";
  if (previewValue !== "true" && previewValue !== "false") return { state: "invalid" };
  const publicPreviewEnabled = previewValue === "true";
  if (publicPreviewEnabled && !staging) return { state: "invalid" };
  if (!staging && !explicitlyEnabled) return { state: "disabled" };
  if (!staging || !explicitlyEnabled) return { state: "invalid" };

  const username = environment.STAGING_ACCESS_USERNAME;
  const password = environment.STAGING_ACCESS_PASSWORD;
  if (!username || username.length < 3 || username.length > 64 || username.includes(":")) return { state: "invalid" };
  if (!password || password.length < 32 || password.length > 256) return { state: "invalid" };
  return { state: "enabled", username, password, publicPreviewEnabled };
}

export function stagingGatewayAllowsRequest(authorization: string | null, configuration: StagingGatewayConfiguration) {
  if (configuration.state === "disabled") return true;
  if (configuration.state !== "enabled" || !authorization?.startsWith("Basic ")) return false;
  try {
    const decoded = Buffer.from(authorization.slice(6), "base64").toString("utf8");
    const separator = decoded.indexOf(":");
    if (separator < 1) return false;
    const username = decoded.slice(0, separator);
    const password = decoded.slice(separator + 1);
    return fixedLengthEqual(username, configuration.username) && fixedLengthEqual(password, configuration.password);
  } catch {
    return false;
  }
}

export function isStagingGatewayException(method: string, pathname: string) {
  return method === "GET" && (pathname === "/health/live" || pathname === "/health/ready")
    || method === "POST" && pathname === "/api/webhooks/resend";
}

function isSingleSafeSegment(pathname: string, prefix: string, excluded?: string) {
  if (!pathname.startsWith(prefix)) return false;
  const segment = pathname.slice(prefix.length);
  return Boolean(segment)
    && segment !== excluded
    && /^[A-Za-z0-9_-]+$/.test(segment);
}

export function isStagingPublicPreviewRequest(method: string, rawPathname: string) {
  if (method !== "GET" && method !== "HEAD") return false;
  const pathname = rawPathname.length > 1 ? rawPathname.replace(/\/+$/, "") : rawPathname;

  if (PUBLIC_PREVIEW_PAGES.has(pathname) || PUBLIC_PREVIEW_ASSETS.has(pathname)) return true;
  if (pathname.startsWith("/_next/static/") && !pathname.includes("..") && !pathname.includes("\\") && !/%2f|%5c/i.test(pathname)) return true;
  if (pathname === "/_next/image") return true;
  if (pathname === "/api/auth/get-session") return true;
  if (isSingleSafeSegment(pathname, "/api/media/")) return true;
  if (isSingleSafeSegment(pathname, "/encounters/")) return true;
  if (isSingleSafeSegment(pathname, "/members/")) return true;
  if (isSingleSafeSegment(pathname, "/mothership/", "new")) return true;
  return false;
}
