export function isStagingPublicPreview() {
  return process.env.APP_ENVIRONMENT === "staging"
    && process.env.STAGING_ACCESS_ENABLED === "true"
    && process.env.STAGING_PUBLIC_PREVIEW_ENABLED === "true";
}
