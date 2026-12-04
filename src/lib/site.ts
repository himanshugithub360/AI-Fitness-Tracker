/**
 * The public address of the site, for links that must be absolute (share images, the
 * sitemap). Vercel sets VERCEL_PROJECT_PRODUCTION_URL on every deploy; locally the
 * value from .env is used.
 */
export const SITE_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000");

export const SITE_NAME = "APEX";
export const SITE_TITLE = "APEX: AI calorie tracker and fitness coach";
export const SITE_DESCRIPTION =
  "Snap a meal, say what you ate, or scan a barcode. Mistral and Gemini count the calories and macros, and an AI coach that knows your day tells you what to do next.";
