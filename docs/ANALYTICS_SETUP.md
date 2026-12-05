# Cloudflare Web Analytics

AI Starter Hub is deployed on GitHub Pages with the production domain:

- Site: https://id-share.xyz/
- Canonical host: id-share.xyz
- Sitemap: https://id-share.xyz/sitemap.xml

## Current deployment status

Cloudflare Web Analytics is enabled on the production site. The beacon token is configured in `analytics-config.js`; it is a public site identifier, not an account credential. Do not replace it with an API token or Global API Key.

The analytics loader is included on the homepage, tutorial directory, and generated tool-detail pages. Personal profile pages are not instrumented by this integration.

## Privacy and scope

- No database or custom event endpoint is used.
- The integration is intended for aggregate traffic and page-view metrics.
- Search text, favorites, account identity, and form contents are not sent as analytics event properties by the current event configuration.
- Event instrumentation remains consent-gated where configured. Review Cloudflare's current analytics documentation and applicable privacy requirements before changing collection behavior.

## Verification

Open the production site and verify that the Cloudflare Web Analytics dashboard receives page-view data. Never commit account credentials, API keys, or private credentials.

## Feedback without a database

Visitors can report broken links or outdated information, or suggest a tool:

- [Website feedback](https://github.com/starterhub-dev/ai-tools/issues/new?template=bug_report.yml)
- [Suggest an AI tool](https://github.com/starterhub-dev/ai-tools/issues/new?template=tool_request.yml)
