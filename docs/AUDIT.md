# Project review · 2026-12-06

## Scope and evidence

Reviewed the frontend and backend as separate public repositories, their source layout, API contracts, CI workflows, security settings, wiki sources, and the deployed service. TypeScript formatting follows the [Google TypeScript Style Guide](https://google.github.io/styleguide/tsguide.html) together with the repository ESLint and Prettier rules.

Frontend verification: 12 unit tests, 21 Playwright end-to-end tests, 48 route/viewport combinations across 1440×900, 1024×768, 891×828, 768×1024, 390×844 and 844×390, TypeScript, lint, formatting, global style/motion boundary checks, and production build passed. No horizontal overflow or browser page errors appeared in the layout matrix.

Backend verification: 76 unit tests, 28 PostgreSQL integration tests against a disposable isolated database, lint, formatting, TypeScript build and the production dependency audit passed. The disposable database container was removed after the run. The frontend and backend workflow checks passed before the final source updates; pushes start CI and release checks for the final commits.

## Security boundaries reviewed

- Public catalog responses use explicit display fields. Administration routes use `/api/v1/admin/*`; server authorization checks every management read and write. Anonymous requests to operational endpoints returned 401 at the origin. Removed legacy management routes return 404.
- Identity and Agent endpoints require their respective sessions, use strict schema validation, same-site cookies and origin checks. Management, identity and Agent responses are `private, no-store`; replayable TLS early-data writes return 425. Logout clears private query caches.
- Upstream source URLs are HTTPS-only, hostname allowlisted, resolved against private and non-routable ranges, and fetched without redirects. Request bodies, upstream responses, downloads and Agent loops have explicit size or time bounds.
- Passwords use salted scrypt. New hashes use `N=2^15, r=8, p=3`, matching an OWASP-listed parameter set. Existing `N=2^14, r=8, p=1` hashes remain verifiable and are upgraded after successful login using a conditional database update. [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- CodeQL default setup uses the extended query suite on both repositories. Dependabot alerts/security updates, secret scanning and push protection are enabled. Production dependency audits reported no known vulnerabilities at review time.
- The `dsh-market.feichuan.ltd` Cloudflare zone is Free. A host-scoped Free Managed Ruleset, host-scoped sensitive-probe and old-TLS blocks, and a dynamic-cache bypass are configured. Bot Fight Mode and crawler controls were already enabled. Cloudflare Free has one zone rate-limit rule; it was left unused because a rule scoped to this hostname could not be expressed safely for the shared zone. Application limits still protect sign-in, mail-code issuance and sensitive writes. [Cloudflare WAF plan matrix](https://developers.cloudflare.com/waf/)
- The account and administration entry points remain one application and domain, but separate routes, layouts, navigation, response fields and authorization rules. This is a logical access boundary; it is not a separate frontend deployment or origin.

## Deployment verification and limits

From the authorized server connection, the web origin returned 200 for `/`, `/readyz` and `/marketplace.json`, and 401 for the anonymous admin-session endpoint. Cloudflare API state confirms that the host-specific rules are enabled and that the old `/plugins/` cache prefix was purged.

Automated requests from the review environment to the Cloudflare public edge returned 403 before the origin. This prevented independent verification of current edge response headers from that network. The origin checks and Cloudflare configuration API were verified separately; this report does not claim a successful browser session through the edge from the review environment.

The API and management interface share a deployment and domain. Authorization is enforced in the backend on each request, but an independently hosted admin application would be a separate infrastructure decision. Cloudflare rate limiting cannot be constrained safely to this hostname under the current shared-zone Free-plan rule limit.
