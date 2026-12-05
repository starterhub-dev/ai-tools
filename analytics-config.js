/*
 * AI Starter Hub analytics configuration.
 *
 * Cloudflare Web Analytics is enabled for the production site. The configured
 * value is the public site beacon token, not an account API credential.
 * No database or custom analytics server is required.
 *
 * This is a public site identifier, not an API secret. Never place API keys,
 * passwords, or Cloudflare account credentials here.
 */
window.ASH_ANALYTICS_CONFIG = Object.freeze({
  cloudflareBeaconToken: "68d005cec54f4708840ca697ce7f05f1"
});
