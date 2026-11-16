# Electrika INC: Comprehensive Website Audit

| | |
|---|---|
| **Audit date** | 8 November 2026 |
| **Code audited** | `main`, commit `0de0739` ("price list addition") |
| **Production checked** | `https://electrikainc.in` (passive GET and HEAD requests only) |
| **Project files changed** | None, apart from adding this report |

## How to read the evidence labels

| Label | Meaning |
|---|---|
| **Confirmed** | Reproduced by a test or observed in a live response |
| **Confirmed in code** | The code or a library's source proves the behaviour, but it was not triggered against the real service |
| **Potential** | The risk is real, but it depends on something outside this repository |
| **Needs owner check** | Only the business, or someone with dashboard access, can settle it |

## How the audit was kept safe

- The production build and all API and form tests ran on a **copy in a temporary folder with no `.env.local`**. In that state the enquiry API runs in mock mode, so no email was sent and no Google Sheet row was written.
- The copy used a dummy Google Analytics ID during browser testing, so no audit traffic reached your real analytics property.
- Secrets were searched by pattern and only counts or file names were recorded. No secret value appears in this report.
- Nothing was POSTed to production. No brute-force, load or destructive test was run.

**The site changed during the audit.** Commit `0de0739` was made under your git account at 22:27 IST and pushed while checks were running. This audit did not make that commit. Before it, `/price-list` returned 404 in production. After it, the page returned 200. Production observations made around 22:27 to 22:30 may overlap a deployment, and DEP-03 accounts for that.

---

# 1. Executive Summary

The site is a sound static-first Next.js catalogue. The build passes, TypeScript is clean, all 25 sitemap URLs return 200, no image is broken, every page has a unique title and description, and no secret was found in the code, the browser bundles or git history.

The serious problems are concentrated in **the path that turns a visitor into a lead**, and in a few production settings.

| Severity | Security | Performance | QA | SEO | Code | Deployment | Business | **Total** |
|---|---|---|---|---|---|---|---|---|
| Critical | 0 | 0 | 0 | 0 | 0 | 0 | 0 | **0** |
| High | 4 | 1 | 5 | 3 | 0 | 2 | 0 | **15** |
| Medium | 5 | 4 | 6 | 3 | 4 | 4 | 6 | **32** |
| Low | 3 | 2 | 2 | 6 | 4 | 1 | 3 | **21** |
| Informational | 1 | 0 | 0 | 0 | 0 | 0 | 0 | **1** |

No finding is rated Critical, because no confirmed path to compromise was found. `npm audit` does report Next.js as Critical. SEC-03 explains why that rating does not transfer directly to this deployment, and why the upgrade is still urgent.

## The issues that matter most

1. **A lead can be lost while the customer sees "success" (QA-05).** The Resend library reports failures as a return value, but the code only handles thrown errors, so a failed email is recorded as sent.
2. **The quote button does nothing on 6 of the 22 product pages (QA-01, QA-02).** Five hero buttons point at anchors that do not exist, and the cable drum page has four "Get Quote" buttons with no action.
3. **Phone and tablet visitors have no way to tap to call (QA-03).** The only `tel:` link is hidden at 1024px and below.
4. **The enquiry endpoint can be abused (SEC-01, SEC-02).** Rate limiting is bypassed by changing one header, unescaped input reaches your inbox as HTML, and the auto-reply can be aimed at any email address.
5. **`www.electrikainc.in` is down (DEP-01).** It returned Cloudflare 522 or 523 on every attempt. Plain `http://` is also served without a redirect to HTTPS (SEC-04).
6. **Search engines are given bad signals.** `robots.txt` blocks `/_next/` (SEO-01), any made-up product URL returns an indexable 200 page (SEO-02), and every product is declared as price ₹0, in stock (SEO-03).

## Measurement limits

No Lighthouse score or real-user Core Web Vitals figure is reported, because neither was available. Section 4 gives local lab observations, clearly labelled.

---

# 2. Project Architecture Overview

## Stack, confirmed from the repository and live responses

| Area | What is actually in place | Evidence |
|---|---|---|
| Framework | Next.js 16.2.9 App Router with Turbopack, React 19.2.4, TypeScript 5.9.3 in strict mode | `package.json:12-15`, build log |
| Rendering | 3 static pages, 22 pre-rendered product pages, 1 dynamic API route | Build output |
| Styling | CSS Modules plus `globals.css` and `responsive-layouts.css` | `src/app/` |
| Data | TypeScript files only, no database | `src/data/*.ts` |
| Backend | One route: `POST /api/enquiry` | `src/app/api/enquiry/route.ts` |
| Integrations | Resend, Google Apps Script webhook into a Sheet, Google Analytics | `src/services/`, `layout.tsx:97-110` |
| Zoho CRM | **A stub.** It logs the lead and returns a fake ID | `src/services/crm.ts:16-26` |
| Hosting | Cloudflare Workers through OpenNext | Live headers `x-opennext: 1`, `server: cloudflare` |
| Domain | `electrikainc.in`, proxied by Cloudflare | DNS and headers |
| Tests and CI | No test runner, no test files, no CI configuration in the repository | `package.json`, `git ls-files` |

## Environment variables, names only

| Variable | In local `.env.local` | Used in | Production value |
|---|---|---|---|
| `GOOGLE_SHEET_WEBAPP_URL` | Yes | `googleSheets.ts:2`, `route.ts:119` | Cannot be verified |
| `BUSINESS_EMAIL` | Yes | `email.ts:28` | Cannot be verified |
| `RESEND_API_KEY` | **No** | `email.ts:4`, `route.ts:120` | Cannot be verified |
| `SENDER_EMAIL` | **No** | `email.ts:6` | Cannot be verified |

## Routes

| Route | Type | Result on local build |
|---|---|---|
| `/` | Static | 200 |
| `/about-us` | Static | 200 |
| `/price-list` | Static | 200 |
| `/products/[slug]` (22 slugs) | SSG | 200 for all 22 |
| `/products/<anything else>` | Rendered on demand | **200, see SEO-02** |
| `/api/enquiry` | Dynamic | POST only, GET returns 405 |
| `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest` | Static | 200 |

## Feature status

| Status | Features |
|---|---|
| **Exists and works** (tested) | All 25 pages; 37 internal links; 120 image URLs; desktop navigation; mobile hamburger menu; 12 PDF files present on disk and the 2 sampled served correctly; form validation and success state in mock mode; product pre-selection on product pages; WhatsApp links with the correct number and pre-filled product text; default 404 for unknown top-level URLs |
| **Exists but incomplete or faulty** | Enquiry email handling (QA-05); rate limiting (SEC-02); quote buttons on 6 product pages (QA-01, QA-02); product selector for keyboard users (QA-04); phone number validation (QA-07) |
| **Appears to exist but does not** | Zoho CRM sync, which is a stub that reports success; the site search declared in structured data (SEO-07) |
| **Missing** | Product search, product filters, privacy policy, cookie consent, per-product datasheet downloads, certificates, custom 404 and error pages, loading states, automated tests, conversion tracking |
| **Cannot be verified from here** | Real email and Sheet delivery in production; Apps Script code; Cloudflare WAF, rate rules and plan; production environment variables; Search Console status; LinkedIn and Instagram links |

---

# 3. Critical Security Findings

No finding reached Critical severity. High findings are listed first.

### SEC-01: Unescaped customer input is placed into the business email HTML
- **Category:** Application security, HTML injection
- **Severity:** High
- **Location:** `src/app/api/enquiry/route.ts:88,104,107`; `src/services/email.ts:55,59,73`
- **Status:** Confirmed in code. The API accepted these payloads in mock mode; no real email was sent.
- **Evidence:** Only name, company, requirement and city are escaped, and only for `<` and `>`. `productRequired`, `quantity` and `sourceUrl` go into the template unchanged. The API returned 200 for `<img src=x onerror=alert(1)>` as the product, `<b>9</b>` as the quantity, and `"><a href="https://evil.example">click</a>` as the source URL, which breaks out of the `href` attribute at `email.ts:73`.
- **Why it matters:** Your team opens these emails and trusts them because they come from your own website.
- **Potential impact:** Convincing phishing links or tracking pixels inside a genuine-looking lead notification. Most email clients remove scripts, so links and remote images are the realistic risk.
- **Recommended solution:** HTML-escape every value at the point of use in `email.ts`, including quotes. Accept `productRequired` only from the known product list. Only output `sourceUrl` after checking it is an `https://electrikainc.in` URL.
- **Immediate attention:** Yes

### SEC-02: The enquiry endpoint can be used to send email to any address, and rate limiting is ineffective
- **Category:** Application security, abuse prevention
- **Severity:** High
- **Location:** `src/app/api/enquiry/route.ts:7,33-43,145`; `src/services/email.ts:109-114`
- **Status:** Confirmed locally for the bypass. Production WAF rules cannot be seen and might reduce this.
- **Evidence:** The limiter uses the client-supplied `x-forwarded-for` header as its key. A second request with the same value got 429, and a third with a different value immediately got 200. The limit is stored in memory, which is not shared across Worker instances and is lost when an instance restarts. The map is never pruned. A request with a foreign `Origin` header was accepted, and there is no CAPTCHA. The honeypot is a field named `honeypot`, which a script targeting this form can simply leave empty.
- **Why it matters:** Each accepted request sends an automatic email from your domain to whichever address the caller supplies. It includes the caller-supplied name, so it can carry a short message.
- **Potential impact:** Harassment of third parties through your domain, damage to sender reputation, exhausted Resend quota, junk rows in the Sheet, and real leads buried in spam.
- **Recommended solution:** Add Cloudflare Turnstile and verify it on the server. Add a Cloudflare rate-limiting rule for `/api/enquiry`. Use `cf-connecting-ip` rather than `x-forwarded-for` if an application-level limit is kept, backed by shared storage. Reject requests whose `Origin` is not your domain.
- **Immediate attention:** Yes

### SEC-03: Next.js and sharp versions have published security advisories
- **Category:** Dependency vulnerabilities
- **Severity:** High. `npm audit` says Critical; see the reachability assessment below.
- **Location:** `package.json:12,17`
- **Status:** Confirmed by `npm audit`. Reachability was assessed from advisory text and this codebase.
- **Evidence:** `npm audit` reports 18 vulnerabilities (1 critical, 8 high, 9 moderate). Next.js 16.2.9 is covered by 20 advisories. The fix is available in 16.4.5, which `npm audit` marks as non-breaking semver.

| Advisory group | Applies to this site? |
|---|---|
| Image Optimization RCE through SVG or AVIF (GHSA-2464-fhr4-w9xw, GHSA-2xp9-vwfh-vxw4) | Depends on `sharp`, and one states glibc Linux. **Unlikely on the Workers runtime, which cannot run native sharp.** It would apply if the `output: "standalone"` build were ever hosted on Linux. |
| RCE on Windows-hosted servers (GHSA-p293-qw3h-jr36) | Not the production platform |
| RCE in `next/og` and in `use cache` | Neither feature is used |
| Server Actions advisories | No `"use server"` in the code |
| Middleware or proxy bypass | No middleware or proxy file |
| Image Optimization SSRF (GHSA-cjq9-62q9-8jv4) | The advisory requires `images.remotePatterns`, and none are configured |
| SSG/ISR cache poisoning (GHSA-mcj8-r9mp-w47p) | The advisory requires a root-level catch-all page, and there is none |
| Other cache-confusion and information-disclosure items | Not individually verified against the OpenNext runtime |

- **Why it matters:** Exposure appears limited today, but that rests on the current hosting and on features you have not used yet.
- **Potential impact:** Adopting a feature later, or moving hosts, could expose a remotely exploitable flaw.
- **Recommended solution:** Upgrade `next` and `eslint-config-next` to the same current patched version, and `sharp` to 0.35.5 or later, or remove it (CODE-05). Run the build and retest on a preview before releasing. The remaining high and moderate findings are in development tooling such as `brace-expansion` and `js-yaml`.
- **Immediate attention:** Yes

### SEC-04: Plain HTTP is served without redirecting to HTTPS, and HSTS is absent
- **Category:** Configuration, transport security
- **Severity:** High
- **Location:** Cloudflare SSL/TLS settings, outside the repository
- **Status:** Confirmed. `http://electrikainc.in/` and `/about-us` both returned `200` over HTTP with no `Location` header, and no `Strict-Transport-Security` header appeared on HTTPS responses.
- **Why it matters:** The enquiry form collects names, phone numbers and email addresses. A visitor who arrives on `http://` stays on it.
- **Potential impact:** Page content and form data can be read or altered on the network path, and browsers show a "Not secure" warning.
- **Recommended solution:** Turn on Cloudflare "Always Use HTTPS". Add HSTS once `www` is fixed (DEP-01), starting with a short `max-age`.
- **Immediate attention:** Yes

### SEC-05: No security response headers are set
- **Category:** Configuration, security headers
- **Severity:** Medium
- **Location:** `next.config.ts:3-5`
- **Status:** Confirmed on production responses
- **Evidence:** `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` and `Permissions-Policy` are all absent. Cloudflare may be able to add them, but none were present in responses.
- **Why it matters:** These headers are low-cost protection against clickjacking and content injection.
- **Potential impact:** The site can be framed by another page, and there is no second line of defence if a script injection ever appears.
- **Recommended solution:** Add `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options` and `Permissions-Policy` first. Introduce CSP in report-only mode, because Next.js inline scripts and Google Analytics need explicit allowances.
- **Immediate attention:** No

### SEC-06: API input has no type or length validation
- **Category:** Unsafe input handling, error handling
- **Severity:** Medium
- **Location:** `src/app/api/enquiry/route.ts:11,46-75`
- **Status:** Confirmed locally
- **Evidence:** Malformed JSON returned 500. A numeric `fullName`, an object `productRequired` and a numeric `cityState` each returned 500 from a `TypeError`. A phone or email sent as a one-item array passed the regex by type coercion and returned 200. An object quantity and a 1 MB `requirement` also returned 200.
- **Why it matters:** Bad input should be rejected cleanly. Oversized or wrongly typed values currently flow through to email and the Sheet.
- **Potential impact:** Inflated Worker CPU use, junk data, and a misleading "our team has been notified" message when no notification exists.
- **Recommended solution:** Validate the body with one schema: strings only, a maximum length per field, and a product from the known list. Return 400 for invalid input.
- **Immediate attention:** No

### SEC-07: Customer text may be interpreted as formulas in Google Sheets
- **Category:** Injection
- **Severity:** Medium
- **Location:** `src/app/api/enquiry/route.ts:81-95`; `src/services/googleSheets.ts:14-16`
- **Status:** Potential. The API accepted `=HYPERLINK("https://evil.example","x")` as a name; the Apps Script is not in the repository.
- **Why it matters:** Values starting with `=`, `+`, `-` or `@` can run as spreadsheet formulas when written as-is.
- **Potential impact:** Misleading links in your lead sheet, or data leaving through formulas that fetch external URLs.
- **Recommended solution:** Prefix such values with an apostrophe before writing, in the route or in the Apps Script.
- **Immediate attention:** No

### SEC-08: Full customer details are written to server logs on every enquiry
- **Category:** Sensitive data exposure
- **Severity:** Medium
- **Location:** `src/services/crm.ts:17`; `src/app/api/enquiry/route.ts:124`
- **Status:** Confirmed. The local server log contained the full lead object.
- **Why it matters:** The Zoho stub runs on every submission, so names, phones, emails and requirements go to Workers logs even though no CRM exists.
- **Potential impact:** Personal data retained in a place nobody manages, accessible to anyone with log access.
- **Recommended solution:** Remove the log statement, or log only the lead ID.
- **Immediate attention:** No

### SEC-09: Personal data and analytics are collected with no privacy notice or consent
- **Category:** Compliance
- **Severity:** Medium
- **Location:** `src/app/layout.tsx:97-110`; `src/components/QuickEnquiry.tsx`; no privacy route exists under `src/app/`
- **Status:** Confirmed that no privacy page, terms page or consent mechanism exists. Legal applicability needs professional advice.
- **Why it matters:** The form collects personal data and sends it to Google and Resend, and analytics runs on every page. India's Digital Personal Data Protection framework sets notice and consent expectations.
- **Potential impact:** Compliance exposure, and lower trust from corporate procurement teams that check for a privacy policy.
- **Recommended solution:** Publish a privacy policy, link it in the footer and beside the form, and take legal advice on consent requirements.
- **Immediate attention:** No

### SEC-10: The Google Sheet webhook appears to have no shared secret
- **Category:** Insecure API endpoint
- **Severity:** Low
- **Location:** `src/services/googleSheets.ts:9-17`
- **Status:** Needs owner check. The URL is not exposed in the code, bundles or git history, and the Apps Script was not available to review.
- **Why it matters:** The request carries no token, so the URL itself is the only protection.
- **Potential impact:** If the URL leaks, anyone could write rows to the Sheet.
- **Recommended solution:** Send a secret in the request body and verify it in the Apps Script.
- **Immediate attention:** No

### SEC-11: The API response exposes internal integration status
- **Category:** Information disclosure
- **Severity:** Low
- **Location:** `src/app/api/enquiry/route.ts:180`
- **Status:** Confirmed
- **Evidence:** Every success response includes `debug: { sheetLogged, emailSent, autoResponseSent, zohosynced, isMockRun }`.
- **Why it matters:** It tells an attacker which integrations are working, and `zohosynced` is always true because of the stub.
- **Potential impact:** Minor help to someone probing the endpoint.
- **Recommended solution:** Remove `debug` from the response.
- **Immediate attention:** No

### SEC-12: The `X-Powered-By: Next.js` header is exposed
- **Category:** Information disclosure
- **Severity:** Low
- **Location:** `next.config.ts:3-5`
- **Status:** Confirmed on production
- **Why it matters:** It confirms the framework to automated scanners.
- **Potential impact:** Minimal on its own.
- **Recommended solution:** Set `poweredByHeader: false`.
- **Immediate attention:** No

### SEC-13: The source repository is publicly accessible
- **Category:** Repository exposure
- **Severity:** Informational
- **Location:** `github.com/dhruvaggarwal4818/final-electrika-website`
- **Status:** Confirmed. The repository page returned 200 to an unauthenticated request.
- **Evidence:** Pattern scans of the working tree and all git history found no API keys, private keys, Apps Script URLs or tracked `.env` files.
- **Why it matters:** No secret is exposed today, but a future accidental commit would be public immediately.
- **Potential impact:** Competitors can read your site logic and assets.
- **Recommended solution:** Make the repository private unless being public is intentional.
- **Immediate attention:** No

## Security areas checked with no issue found

| Area | Result |
|---|---|
| Secrets in browser bundles | None. `GOOGLE_SHEET`, `RESEND_API` and `script.google.com` were absent from all client JS |
| `NEXT_PUBLIC_` variables | None used |
| Secrets in git history | None matched for Resend, Google, private key, GitHub or Cloudflare token patterns |
| `.env.local` | Not tracked by git; ignored by `.gitignore` |
| Sensitive paths in production | `/.env`, `/.env.local`, `/.git/config`, `/package.json`, `/next.config.ts` all returned 404 |
| XSS in pages | All 10 uses of `dangerouslySetInnerHTML` output JSON-LD built from developer-controlled data. The unknown-slug page renders the slug through React's escaping |
| SQL or NoSQL injection | Not applicable, no database |
| File uploads | Not applicable, none exist |
| Authentication, sessions, cookies | Not applicable, none exist. This also means CSRF has no session to target; cross-site form abuse is covered in SEC-02 |
| Open redirects | No redirect logic found in the code |
| Image optimizer abuse | External URL rejected with 400 locally |
| CORS | No `Access-Control-Allow-Origin` header is sent, so other sites cannot read API responses |
| Cloudflare WAF, bot rules | **Cannot be verified** without dashboard access |

---

# 4. Performance Findings

## Measurements

These are **local lab figures** from Chromium against a production build on the same machine. They exclude real network conditions and do not predict real-user results.

| Metric | Result | Note |
|---|---|---|
| Lighthouse score | **Not available** | Not installed; installing needs your approval |
| LCP, field data | **Not available** | Requires Chrome UX Report or Search Console data |
| LCP, local desktop | 272 ms | Not representative. Element is the hero image |
| LCP, local mobile | **Not available** | The hidden browser pane did not report it |
| CLS, local | 0 | Desktop and mobile home page, no interaction |
| INP | **Not available** | Requires real interaction data |
| Production TTFB | 0.6 to 2.5 s on the home page | Few samples, reached through Cloudflare's French edge, so not representative of Indian users |

| Page | HTML (gzip) | CSS (gzip) | JS listed in HTML (gzip) |
|---|---|---|---|
| `/` | 191 KB (26 KB) | 164 KB (20 KB) | 670 KB (200 KB) |
| `/about-us` | 100 KB (18 KB) | 151 KB (18 KB) | 673 KB (200 KB) |
| `/price-list` | 71 KB (11 KB) | 144 KB (17 KB) | 668 KB (199 KB) |
| Product page | 92 to 134 KB (about 24 KB) | **312 KB (31 KB)** | 668 KB (199 KB) |

The JS totals include a 112 KB legacy polyfill file that modern browsers skip. Scrolling the entire home page at 1280px downloaded about 1.3 MB in total, of which about 757 KB was images across 42 requests.

**Working well:** static generation, `next/image` with WebP conversion in production, lazy loading on 73 of 75 home images, self-hosted Poppins and Inter, and the large SEO data file staying out of client bundles.

### PERF-01: Optimized images have no cache headers, and HTML bypasses the edge cache
- **Category:** Caching
- **Severity:** High
- **Location:** Deployment configuration, outside the repository. Next.js image defaults apply.
- **Status:** Confirmed on production for the sampled requests
- **Evidence:** Sampled `/_next/image` responses had no `Cache-Control` and no `CF-Cache-Status`. HTML pages carry `s-maxage=31536000` but also show no `CF-Cache-Status`, so they appear to run through the Worker every time. Files in `public/` send `max-age=0, must-revalidate`, although Cloudflare's edge does report a HIT for them.
- **Why it matters:** The home page alone contains 75 images, and each uncached one is another Worker request.
- **Potential impact:** Slower repeat visits, higher image-processing cost, and more pressure on Worker limits, which is relevant given the earlier error 1102 (DEP-03).
- **Recommended solution:** Set `images.minimumCacheTTL`. Configure the OpenNext cache and a Cloudflare cache rule for HTML and `/_next/image`. Add long-lived caching for images in `public/` and rename files when their content changes.
- **Immediate attention:** No

### PERF-02: Every product page downloads the CSS for all 22 products
- **Category:** CSS efficiency
- **Severity:** Medium
- **Location:** `src/app/products/[slug]/page.tsx:10-31`
- **Status:** Confirmed. Two different products both loaded the same 312 KB (31 KB gzip) of CSS.
- **Why it matters:** The static imports place every product's styles in one bundle. A page needs about one twenty-second of the product CSS.
- **Potential impact:** Extra parse work, which is most noticeable on low-end phones, growing with every new product.
- **Recommended solution:** Move to one shared template (CODE-02). As a smaller step, load each product component with `next/dynamic`.
- **Immediate attention:** No

### PERF-03: A render-blocking font is loaded on every page for a fallback that visitors should not see
- **Category:** Font loading
- **Severity:** Medium
- **Location:** `src/app/globals.css:2`; `src/app/layout.tsx:95-96`; `src/app/products/[slug]/product.module.css`
- **Status:** Confirmed. No element on the home page uses 42dot Sans, and only `product.module.css` applies it. Only the "under construction" fallback imports that file.
- **Evidence:** The built CSS starts with an `@import` from `fonts.googleapis.com`, which blocks rendering until it responds. The two `preconnect` tags in the layout add further connections, even though Poppins and Inter are self-hosted.
- **Why it matters:** Every visitor waits on a third-party connection for a font they never see.
- **Potential impact:** A slower first paint, and a dependency on Google's availability.
- **Recommended solution:** Remove the `@import` and both `preconnect` tags, and switch the fallback styling to Poppins or Inter.
- **Immediate attention:** No

### PERF-04: 29 full-width images have no `sizes` value, including the main hero
- **Category:** Image optimization
- **Severity:** Medium
- **Location:** `src/app/page.tsx:256`, `src/app/about-us/page.tsx:133` and others, 29 in total
- **Status:** Confirmed. The LCP image loaded at `w=1920` for a card capped at about 956px, from a source only 975px wide.
- **Why it matters:** Without `sizes`, browsers assume the image spans the whole screen.
- **Potential impact:** Larger image downloads on the element that decides LCP.
- **Recommended solution:** Add accurate `sizes` values, beginning with hero images.
- **Immediate attention:** No

### PERF-05: The brand strip uses a deprecated `<marquee>` with 36 images
- **Category:** Animation performance, accessibility
- **Severity:** Medium
- **Location:** `src/app/page.tsx:273-296`
- **Status:** Confirmed. The DOM contains 36 marquee images from 12 logos repeated three times.
- **Why it matters:** `<marquee>` is obsolete and has no pause control or reduced-motion behaviour, so people affected by motion cannot stop it.
- **Potential impact:** Continuous repainting on mobile and an accessibility failure for moving content.
- **Recommended solution:** Use a CSS transform animation with a hover and focus pause, and disable it under `prefers-reduced-motion`.
- **Immediate attention:** No

### PERF-06: Eleven font weights are configured
- **Category:** Font loading
- **Severity:** Low
- **Location:** `src/app/layout.tsx:9-21`
- **Status:** Confirmed. The build emitted 25 font files totalling 535 KB; only those a page uses are downloaded.
- **Why it matters:** Preload hints and CSS grow with every declared weight.
- **Potential impact:** Small startup cost.
- **Recommended solution:** Audit which weights are used and remove the rest.
- **Immediate attention:** No

### PERF-07: Some animation code does avoidable work
- **Category:** Unnecessary JavaScript execution
- **Severity:** Low
- **Location:** `src/components/ClientPills.tsx:20-34`; `src/components/Counter.tsx:37,66`
- **Status:** Confirmed in code
- **Evidence:** `ClientPills` calls `getBoundingClientRect` on 41 pills on each mouse move. `Counter` updates React state every frame, ignores reduced-motion preferences, and leaves `will-change` set permanently.
- **Why it matters:** These are small but unnecessary main-thread costs.
- **Potential impact:** Minor jank on slower machines.
- **Recommended solution:** Throttle with `requestAnimationFrame`, cache the positions, and respect reduced motion.
- **Immediate attention:** No

---

# 5. Functionality and QA Findings

### QA-01: Five main quote buttons point to anchors that do not exist
- **Category:** Buttons and calls to action
- **Severity:** High
- **Location:** `src/app/products/[slug]/HighMastPoles.tsx:61` (`#contact`); `DecoratedPoles.tsx:95`, `FloodLight.tsx:87`, `FlpLedLight.tsx:138`, `LedHighBay.tsx:145` (`#enquiry`)
- **Status:** Confirmed by crawling the rendered pages. The only form anchor is `#enquiry-form`.
- **Why it matters:** This is the main action in the hero of five product pages, including High Mast Poles.
- **Potential impact:** The button appears to do nothing, and leads are lost on key product pages.
- **Recommended solution:** Change all five to `#enquiry-form`.
- **Immediate attention:** Yes

### QA-02: Four "Get Quote" buttons on the cable drum page do nothing
- **Category:** Non-functional control
- **Severity:** High
- **Location:** `src/app/products/[slug]/CableDrums.tsx:188`
- **Status:** Confirmed in the browser. Clicking caused no scroll or URL change, and the button has no handler and sits outside any form.
- **Why it matters:** A buyer comparing drum variants is at the point of asking for a price.
- **Potential impact:** Lost high-intent enquiries.
- **Recommended solution:** Replace it with a link to `#enquiry-form`, ideally carrying the selected variant.
- **Immediate attention:** Yes

### QA-03: Phone and tablet visitors have no tap-to-call link
- **Category:** Mobile navigation, contact information
- **Severity:** High
- **Location:** `src/components/Header.module.css:179-181`; `src/components/Header.tsx:76-105`; `src/components/Footer.tsx:213-218`
- **Status:** Confirmed in the browser at 375px
- **Evidence:** The header's WhatsApp and Call buttons are hidden at 1024px and below. A code comment says they "will be in the menu or footer", but the menu contains neither. The footer shows phone numbers and the email as plain text. Every page has exactly one `tel:` link, which is the hidden one, and no `mailto:` link.
- **Why it matters:** Contractors on site are likely to be on phones, and "One Call Away" is the site's own message.
- **Potential impact:** A mobile buyer must copy a number by hand. WhatsApp remains available only in the footer area.
- **Recommended solution:** Add Call and WhatsApp to the mobile menu or a sticky bottom bar, and make all footer numbers and the email clickable.
- **Immediate attention:** No, but it is a small and high-value fix

### QA-04: The required product selector cannot be used with a keyboard
- **Category:** Accessibility, forms
- **Severity:** High
- **Location:** `src/components/QuickEnquiry.tsx:243-278`
- **Status:** Confirmed in the browser. The control is a `div` with `tabIndex -1` and no ARIA role, and is absent from the tab order. The label targets `productRequired`, an ID that does not exist.
- **Why it matters:** The field is mandatory on the home, About and Price List pages, where nothing pre-selects a product.
- **Potential impact:** Keyboard and screen-reader users cannot submit the form from those pages.
- **Recommended solution:** Use a native `<select>`, or a fully accessible listbox.
- **Immediate attention:** No

### QA-05: A failed email can be recorded as sent, so a lead can be lost silently
- **Category:** Email integration, reliability
- **Severity:** High
- **Location:** `src/services/email.ts:79,109`; `src/app/api/enquiry/route.ts:136-141,172-174`
- **Status:** Confirmed in code. The installed SDK's `fetchRequest` returns `{ data: null, error }` for API failures instead of throwing.
- **Evidence:** The route sets `emailSent = true` whenever the call does not throw, and it only reports failure if both the Sheet and the email fail. An invalid key, unverified domain or exhausted quota therefore counts as a sent email. Separately, `googleSheets.ts:19` checks only the HTTP status, so an Apps Script that returns an error with status 200 also counts as logged.
- **Why it matters:** If the Sheet also fails at that moment, the customer is told "submitted successfully" and no record exists anywhere.
- **Potential impact:** Permanently lost enquiries, with no alert to anyone.
- **Recommended solution:** Check the returned `error` and throw on it. Validate the Apps Script's response body. Save a failed lead somewhere durable or alert your team.
- **Immediate attention:** Yes

### QA-06: Missing configuration makes the form report success while saving nothing
- **Category:** Forms, reliability
- **Severity:** Medium
- **Location:** `src/app/api/enquiry/route.ts:122-125,172`
- **Status:** Confirmed locally. Whether production has these variables **needs an owner check**.
- **Evidence:** With neither variable set, the API returned `success: true` and only logged the lead to the console. The browser showed "Thank You".
- **Why it matters:** A lost or renamed variable during a deployment turns the production form into a black hole.
- **Potential impact:** All enquiries lost until someone notices the silence.
- **Recommended solution:** Allow mock mode only in development. In production, return an error and raise an alert. Then submit one real test enquiry yourself and confirm both the Sheet row and both emails arrive.
- **Immediate attention:** Yes, for the production check

### QA-07: Phone validation rejects valid business numbers
- **Category:** Form validation
- **Severity:** Medium
- **Location:** `src/app/api/enquiry/route.ts:60`; `src/components/QuickEnquiry.tsx:85`
- **Status:** Confirmed. `+919876543210`, `+91 98765 43210` and the landline `01242345678` were all rejected.
- **Why it matters:** Numbers copied from a contact card usually include `+91`, and company landlines are common in procurement.
- **Potential impact:** Friction at the final step, and abandoned enquiries.
- **Recommended solution:** Strip spaces, hyphens and a leading `+91` or `0`, then accept valid landline and international formats.
- **Immediate attention:** No

### QA-08: The FLP LED High Bay page overflows on phones
- **Category:** Responsive layout
- **Severity:** Medium
- **Location:** `src/app/products/[slug]/led-high-bay.module.css:347-351`
- **Status:** Confirmed at 375px. Page width was 474px against a 371px viewport. The other 21 product pages, the home page, About and Price List did not overflow.
- **Evidence:** `.zonesGrid` keeps four columns on phones, and `overflow-x: hidden` on `body` (`globals.css:90`) clips the excess.
- **Why it matters:** The zone cards convey hazardous-area suitability.
- **Potential impact:** Safety-relevant content cut off on mobile.
- **Recommended solution:** Collapse the grid to one or two columns at small widths.
- **Immediate attention:** No

### QA-09: No custom 404, error boundary or loading state
- **Category:** Error pages
- **Severity:** Medium
- **Location:** `src/app/` has no `not-found.tsx`, `error.tsx`, `global-error.tsx` or `loading.tsx`
- **Status:** Confirmed
- **Why it matters:** The default 404 has no header, products or contact route.
- **Potential impact:** A visitor from a bad link has no path back to the catalogue.
- **Recommended solution:** Add a branded `not-found.tsx` with product links and contact details, plus an `error.tsx`.
- **Immediate attention:** No

### QA-10: Form errors are not announced, and autofill hints are missing
- **Category:** Accessibility, forms
- **Severity:** Medium
- **Location:** `src/components/QuickEnquiry.tsx:173-177,195-345`
- **Status:** Confirmed in code
- **Evidence:** The error box has no `role="alert"` or `aria-live`. Inputs have no `autocomplete` values. Labels are screen-reader only, so a field loses its visible name once filled.
- **Why it matters:** Screen-reader users are not told why a submission failed, and mobile users retype details the browser could fill.
- **Potential impact:** More abandoned forms.
- **Recommended solution:** Add `role="alert"`, the appropriate `autocomplete` values, and field-level messages.
- **Immediate attention:** No

### QA-11: Product specifications and names are inconsistent
- **Category:** Content accuracy
- **Severity:** Medium
- **Location:** See table
- **Status:** Confirmed as inconsistencies. Which value is correct **needs an owner check**.

| Item | Inconsistency | Where |
|---|---|---|
| Flood light range | Page title says 50W to 400W; spec table says 10W to 500W | `seoData.ts:747`, `FloodLight.tsx:9` |
| Flood light temperature | Spec table says -20°C minimum; use cases list fittings to -30°C | `FloodLight.tsx` spec and use-case data |
| 125A plug | Card says "3P+E"; title says "5-Pin" | `productsData.ts:128`, `seoData.ts:1170` |
| FLP LED tube | Card says IP65; meta description says IP66 | `productsData.ts:74`, rendered description |
| Flood light page | Section labelled "Hazardous Area Applications" on a general outdoor flood light | `FloodLight.tsx:190` |
| Years in business | "Since 2002" and "25+ Years" conflict: 2026 minus 2002 is 24 | `Footer.tsx:112`, `about-us/page.tsx:146`, `page.tsx:397` |
| Spelling and naming | "Letching Mast Mechanism"; "Small Control Station — In Use" | `productsData.ts:53,160` |

- **Why it matters:** Engineers and purchase managers compare specifications line by line, and these go into tenders.
- **Potential impact:** Lost credibility, disputes, or a product being wrongly specified.
- **Recommended solution:** Have someone technical verify each page and keep each specification in a single source.
- **Immediate attention:** No

### QA-12: Mobile tap targets are small
- **Category:** Accessibility
- **Severity:** Low
- **Location:** `src/components/Header.tsx:28`; footer column links in `Footer.tsx`
- **Status:** Confirmed at 375px. The hamburger is 24×18px, and footer links are under 24px high.
- **Why it matters:** Small targets are hard to hit, particularly on site.
- **Potential impact:** Mis-taps on the primary navigation control.
- **Recommended solution:** Provide at least a 44×44px hit area on the hamburger, and more padding on footer links.
- **Immediate attention:** No

### QA-13: Minor asset issues
- **Category:** Assets
- **Severity:** Low
- **Location:** `EmergencyStopButton.tsx:29`; `CableDrums.tsx:230`; `LedHighBay.tsx:102`
- **Status:** Confirmed
- **Evidence:** A reference to the missing `/figma_assets_new/icon1.svg` exists but was not rendered. The German flag is hotlinked from Wikimedia. A permanently hidden `<img>` sits in the High Bay page.
- **Why it matters:** The hotlinked image depends on another organisation's server.
- **Potential impact:** Small risk of a broken image.
- **Recommended solution:** Host the flag locally, and remove the dead reference and hidden image.
- **Immediate attention:** No

## QA results

| Check | Result |
|---|---|
| Header and footer present on all pages | Pass |
| Desktop navigation | Pass |
| Mobile hamburger menu | Pass. With transitions disabled to allow measurement, it opened to 746px and all six links were clickable |
| Internal links (37) | All 200 |
| Images (120 URLs) | All 200 |
| Sitemap URLs (25) | All 200 |
| WhatsApp links | Correct number and pre-filled product text in code; `wa.me` itself not opened |
| PDFs | All 12 exist on disk and are linked; 2 sampled locally returned PDF content, and 1 confirmed in production |
| Form: invalid phone shows an error, correcting it submits | Pass in mock mode |
| Form: duplicate prevention | Client-side 15 seconds, in code |
| Browser console errors | None on the pages tested. Harmless CSS preload warnings on the home page |
| Search and product filters | **Do not exist** |
| External links (LinkedIn, Instagram, Maps) | **Not tested** |
| Colour contrast | **Not measured** |

---

# 6. SEO Findings

Search engines make their own decisions. These fixes remove technical obstacles and do not guarantee rankings.

### SEO-01: `robots.txt` blocks `/_next/`, including CSS, JavaScript and optimized images
- **Category:** Robots, indexability
- **Severity:** High
- **Location:** `src/app/robots.ts:10`
- **Status:** Confirmed in the local and production `robots.txt`
- **Evidence:** All stylesheets, scripts and `/_next/image` URLs sit under the blocked path, and every product image on the site is delivered through that path.
- **Why it matters:** Google recommends allowing the files needed to render a page. The HTML text remains readable, but Google cannot fully see the layout or fetch those image URLs.
- **Potential impact:** Weaker mobile rendering assessment and poor image search visibility, which matters for a product catalogue.
- **Recommended solution:** Remove `/_next/` from the disallow list. Also remove `/public/`, which is not a real URL path.
- **Immediate attention:** No, but it is a one-line fix with high value

### SEO-02: Any made-up product URL returns an indexable 200 page
- **Category:** Indexability, 404 handling
- **Severity:** High
- **Location:** `src/app/products/[slug]/page.tsx:68-73,268-270`
- **Status:** Confirmed locally and in production. `/products/does-not-exist` returned 200 with `index, follow`, the title "Product Under Construction", and `s-maxage=31536000`.
- **Why it matters:** Mistyped or malicious URLs create thin pages that claim to be valid, each cached for up to a year.
- **Potential impact:** Soft-404 reports in Search Console, wasted crawling, and unbounded cache entries created by anyone requesting random URLs.
- **Recommended solution:** Set `export const dynamicParams = false` and call `notFound()` for unknown slugs.
- **Immediate attention:** No

### SEO-03: Every product is declared as ₹0 and in stock
- **Category:** Structured data
- **Severity:** High
- **Location:** `src/app/products/[slug]/page.tsx:141-161`
- **Status:** Confirmed in rendered JSON-LD on all 22 product pages
- **Evidence:** Each `Offer` states `price: "0"` and `InStock`. No price exists on these pages, as they work on quotation.
- **Why it matters:** Google requires structured data to match the page. A ₹0 price is inaccurate.
- **Potential impact:** Loss of eligibility for rich results, possible manual action, or a search listing showing "₹0".
- **Recommended solution:** Remove `offers` until real prices can be published. Keep the rest of the `Product` markup.
- **Immediate attention:** No, but it should be fixed soon

### SEO-04: Business statistics appear as "0" in the HTML
- **Category:** Content quality, AI discoverability
- **Severity:** Medium
- **Location:** `src/components/Counter.tsx:12,63`; `src/app/page.tsx:574-592`
- **Status:** Confirmed. The pre-rendered HTML contains `0+`, `0+`, `0+` and `0%`, at zero opacity.
- **Why it matters:** Crawlers that do not run JavaScript, including many AI crawlers, read "0+ Years in Industry".
- **Potential impact:** Your strongest credibility numbers are lost or misreported.
- **Recommended solution:** Render the real target value on the server and animate only after hydration.
- **Immediate attention:** No

### SEO-05: Cloudflare's robots settings conflict with the site's AI-citation work
- **Category:** AI search discoverability
- **Severity:** Medium
- **Location:** Cloudflare managed `robots.txt`, outside the repository. Compare `ProductInfoBlocks.tsx`, "AI Citation Content Blocks".
- **Status:** Confirmed. Production `robots.txt` is prefixed by Cloudflare with `ai-train=no` and `Disallow: /` for GPTBot, ClaudeBot, Google-Extended, CCBot, Amazonbot, Applebot-Extended, Bytespider and others. It also blocks Baiduspider. `OAI-SearchBot` and `PerplexityBot` are not listed.
- **Why it matters:** The code invests in content for AI answers while the edge blocks several AI crawlers. Blocking training crawlers can be a deliberate and valid choice.
- **Potential impact:** Reduced presence in some AI products, depending on how each uses its crawler.
- **Recommended solution:** Decide on a policy, then set Cloudflare's AI crawler controls to match it.
- **Immediate attention:** No

### SEO-06: Social previews use a small logo declared as 1200×630
- **Category:** Open Graph
- **Severity:** Medium
- **Location:** `src/app/layout.tsx:54-56`; `src/app/about-us/page.tsx:29-31`; `src/app/products/[slug]/page.tsx:76,96-101`
- **Status:** Confirmed. The file is 453×135, and no product defines an `ogImage`. `/price-list` has no `og:image`.
- **Why it matters:** Pages are often shared over WhatsApp and email in B2B sales.
- **Potential impact:** Weak or cropped previews, with every product looking identical.
- **Recommended solution:** Create a real 1200×630 default image, and use product photos on product pages.
- **Immediate attention:** No

### SEO-07: Structured data declares a site search that does not exist
- **Category:** Structured data
- **Severity:** Low
- **Location:** `src/app/page.tsx:168-175`
- **Status:** Confirmed
- **Why it matters:** The `SearchAction` target, `/#products?q=...`, has no search behind it.
- **Potential impact:** Inaccurate markup.
- **Recommended solution:** Remove it until search exists.
- **Immediate attention:** No

### SEO-08: Heading levels skip on 14 pages
- **Category:** Heading hierarchy
- **Severity:** Low
- **Location:** `/about-us` and 13 product pages
- **Status:** Confirmed by crawl. Each page has exactly one `h1`.
- **Why it matters:** Screen readers and parsers rely on an ordered outline.
- **Potential impact:** Slightly weaker document structure.
- **Recommended solution:** Correct the levels in the shared template (CODE-02).
- **Immediate attention:** No

### SEO-09: Search Console verification is untidy
- **Category:** Technical SEO
- **Severity:** Low
- **Location:** `src/app/layout.tsx:77`; `public/googlecaed6833c4f37aa3.html`; `public/google57ebbe9d183ffcc4.html`
- **Status:** Confirmed for the observations. The actual verification state **needs an owner check**.
- **Evidence:** The meta tag contains a filename-style token rather than a meta verification token. Two HTML verification files exist, and one returned 307 to a URL without `.html` in production.
- **Why it matters:** Verification can lapse if Google cannot read a valid token.
- **Potential impact:** Loss of Search Console data.
- **Recommended solution:** Confirm in Search Console which method is active, ideally DNS, and remove the others.
- **Immediate attention:** No

### SEO-10: Manifest and icon settings are incorrect
- **Category:** Metadata
- **Severity:** Low
- **Location:** `src/app/layout.tsx:68-75`; `src/app/manifest.ts:11-17`
- **Status:** Confirmed. `/manifest.json` returns 404, and the served `<link>` correctly uses `/manifest.webmanifest`, so the layout setting is unused. `icon.png` is 453×135 but is declared as 180×180 for Apple devices.
- **Why it matters:** A wide logo is a poor favicon and home-screen icon.
- **Potential impact:** A distorted browser or search result icon.
- **Recommended solution:** Remove the unused setting and add square icons at 180, 192 and 512 pixels.
- **Immediate attention:** No

### SEO-11: Sitemap dates are hard-coded
- **Category:** Sitemap
- **Severity:** Low
- **Location:** `src/app/sitemap.ts:36,44`
- **Status:** Confirmed
- **Why it matters:** Search engines disregard `lastModified` dates that are not accurate.
- **Potential impact:** A weaker recrawl signal. The home page is also marked as changing daily when it does not.
- **Recommended solution:** Store a real last-updated date for each page.
- **Immediate attention:** No

### SEO-12: Some structured data values are not valid entities
- **Category:** Structured data
- **Severity:** Low
- **Location:** `src/data/seoData.ts:526,593,753,928,1792`; `products/[slug]/page.tsx:178`
- **Status:** Confirmed
- **Evidence:** Values such as `"Bajaj / Crompton / Surya"` and `"Electrika / Certified FLP Manufacturers"` are used as a single brand. The breadcrumb's Products item points to a `#` URL, and breadcrumbs are not visible on the page.
- **Why it matters:** A brand field is expected to name one real brand.
- **Potential impact:** Reduced usefulness to search and AI systems.
- **Recommended solution:** Use the true brand per product, and show breadcrumbs on the page.
- **Immediate attention:** No

## SEO areas that passed

| Check | Result |
|---|---|
| Titles | Present and unique on all 25 pages, 24 to 65 characters |
| Descriptions | Present and unique on all 25 pages |
| Canonicals | Correct on all 25 pages |
| JSON-LD syntax | All blocks parse as valid JSON |
| Image alt text | Present on all rendered images |
| Server-rendered content | Main content is in the HTML, 435 to 1,873 words per page |
| Sitemap | 25 valid URLs |
| AI-readable content | Definitions, specs, standards and FAQs are present as plain HTML |

---

# 7. Code Quality Findings

TypeScript has no errors. The code is readable, and server-side logic is separated into `src/services`.

### CODE-01: ESLint fails with 17 errors and is not enforced
- **Category:** Code quality
- **Severity:** Medium
- **Location:** See `npx eslint src` in Section 11
- **Status:** Confirmed. 43 problems: 17 errors and 26 warnings.
- **Evidence:** 13 unescaped entities, 3 `any` types, 1 `setState` in an effect at `QuickEnquiry.tsx:50`, 23 unused variables, 2 `<img>` warnings and 1 hook dependency warning.
- **Why it matters:** `next build` no longer runs lint, so these errors never block a release.
- **Potential impact:** New problems go unnoticed amid existing noise.
- **Recommended solution:** Clear the errors, then make lint a required check.
- **Immediate attention:** No

### CODE-02: 22 near-duplicate product templates
- **Category:** Duplicate code, scalability
- **Severity:** Medium
- **Location:** `src/app/products/[slug]/*.tsx` and `*.module.css`
- **Status:** Confirmed. There are about 5,400 lines of TSX across 22 components and 266 KB of CSS. 75% of CSS rules across product modules are repeated in another module, and there are 140 inline `style` attributes.
- **Why it matters:** Each product is a hand-maintained copy. This is how QA-01, QA-02 and QA-08 appeared on only some pages.
- **Potential impact:** Every change is multiplied by 22, and consistency worsens as products are added. This is the largest obstacle to growing the catalogue.
- **Recommended solution:** Build one data-driven product template, and migrate products gradually without changing the design.
- **Immediate attention:** No

### CODE-03: Adding a product requires edits in at least four places
- **Category:** Architecture
- **Severity:** Medium
- **Location:** `src/app/products/[slug]/page.tsx:33-58,224-270`; `src/data/productsData.ts`; `src/data/seoData.ts`
- **Status:** Confirmed
- **Why it matters:** The slug list, the 22-branch `if` chain, the catalogue and the SEO data must all agree, and nothing checks that they do.
- **Potential impact:** A forgotten entry produces the "under construction" page with a 200 status.
- **Recommended solution:** Derive routes and rendering from one product registry.
- **Immediate attention:** No

### CODE-04: No automated tests or CI checks
- **Category:** Maintainability
- **Severity:** Medium
- **Location:** `package.json:5-10`; repository root
- **Status:** Confirmed. Commit messages such as `asdfewf` also make history hard to use.
- **Why it matters:** The enquiry route is the most important code on the site and has no tests.
- **Potential impact:** Faults like QA-05 reach customers before anyone notices.
- **Recommended solution:** Add route tests with mocked services, plus CI running typecheck, lint and build.
- **Immediate attention:** No

### CODE-05: Unused code and dependencies
- **Category:** Dead code
- **Severity:** Low
- **Location:** `package.json:17`; `src/_archive/`; `archive/dev-scripts/`; `synthetic-cable-drum.module.css`; `README.md`; `public/next.svg`, `vercel.svg`, `file.svg`, `globe.svg`, `window.svg`
- **Status:** Confirmed. `sharp` is not imported by this project's source. 22 product components import `Footer` without using it. `product.module.css` serves only the fallback page.
- **Why it matters:** Unused dependencies add security alerts, and the README still describes a default Vercel project.
- **Potential impact:** Confusion and maintenance cost.
- **Recommended solution:** Remove them, after confirming `sharp` is not relied upon by the deployment.
- **Immediate attention:** No

### CODE-06: `ErrorSilencer` hides whole categories of browser errors
- **Category:** Error handling
- **Severity:** Low
- **Location:** `src/components/ErrorSilencer.tsx:7-11,19-22`
- **Status:** Confirmed in code
- **Why it matters:** It suppresses every `AbortError` and `InvalidStateError`, not only view-transition noise.
- **Potential impact:** Real faults become invisible during debugging.
- **Recommended solution:** Narrow it to the specific transition message.
- **Immediate attention:** No

### CODE-07: The `priority` image prop is deprecated in this Next.js version
- **Category:** Deprecation
- **Severity:** Low
- **Location:** Hero images on all page templates, and `src/components/Header.tsx:23`
- **Status:** Confirmed in `node_modules/next/dist/docs/01-app/03-api-reference/02-components/image.md:293`
- **Why it matters:** Next.js 16 deprecates `priority` in favour of `preload`, and generally recommends `loading="eager"` or `fetchPriority="high"`.
- **Potential impact:** A future upgrade could require changes across every product page.
- **Recommended solution:** Update it as part of the template work.
- **Immediate attention:** No

### CODE-08: Contact details are repeated despite a constants file
- **Category:** Maintainability
- **Severity:** Low
- **Location:** `src/components/Header.tsx:99`; `Footer.tsx:214,217,227`; `src/app/page.tsx:117,133-138`; `layout.tsx:98,106`
- **Status:** Confirmed. `constants.ts` exists for this purpose.
- **Why it matters:** A changed phone number needs several edits.
- **Potential impact:** Conflicting contact details, which also weakens local SEO.
- **Recommended solution:** Use the constants everywhere, and move the analytics ID to configuration.
- **Immediate attention:** No

---

# 8. Cloudflare and Deployment Findings

**Is the setup appropriate?** Static Next.js with OpenNext on Workers is a reasonable fit for this site. The production site is responding, images are converted to WebP, and no static file exceeds the 25 MiB Workers asset limit (the largest is 12 MB). `output: "standalone"` is not treated as a fault here, because OpenNext builds on standalone output.

### DEP-01: `www.electrikainc.in` is not working
- **Category:** Domain configuration
- **Severity:** High
- **Location:** Cloudflare DNS and Workers routes, outside the repository
- **Status:** Confirmed. Three requests all failed: one returned a Cloudflare plain-text error whose status was not captured, one returned `523` and one returned `522`, with bodies of the form `error code: 52x`.
- **Why it matters:** Many people type `www`, and other sites may link to it. The hostname is proxied but has no working origin.
- **Potential impact:** Visitors get an error page, and links to that hostname are wasted.
- **Recommended solution:** Add a proper record and a Cloudflare 301 redirect from `www` to the root domain.
- **Immediate attention:** Yes

### DEP-02: The deployment setup is not recorded in the repository
- **Category:** Build settings, reproducibility
- **Severity:** High
- **Location:** Repository root; `package.json`
- **Status:** Confirmed. Production sends `x-opennext: 1`, but no `wrangler` config, `open-next.config.ts`, `@opennextjs/cloudflare` dependency, or deploy script exists in the repository or its history.
- **Why it matters:** How the site is built, which Worker settings apply and what bindings exist live only in a dashboard or an automated setup.
- **Potential impact:** The site cannot be reliably rebuilt after an account problem, and the deployed build can differ from a local one without warning. An OpenNext build could not be tested for this audit.
- **Recommended solution:** Add the Wrangler and OpenNext configuration and deploy scripts to the repository, and document the environment variable names.
- **Immediate attention:** No

### DEP-03: Intermittent production errors were observed and need investigation
- **Category:** Runtime limitations
- **Severity:** Medium
- **Location:** Cloudflare Workers runtime
- **Status:** Potential. The cause is not established.
- **Evidence:** During a small number of requests, `/price-list` once returned a Cloudflare-style `text/plain` no-store response, before the 22:27 commit. `/products/does-not-exist` once returned `503` with a 17-byte plain-text body that was not captured. That length would fit `error code: 1102`, but this is unconfirmed. Later requests to those URLs succeeded. Some requests failed to connect at all, which may have been a local or network issue. A previous commit was titled "cloudflare error 1102 correction", and it only moved a constant between files.
- **Why it matters:** Error 1102 means a Worker exceeded its resource limits. If this is still happening, some visitors see error pages.
- **Potential impact:** Occasional outages, potentially during enquiry submission.
- **Recommended solution:** Review Workers Observability for 1101 and 1102 errors over the past 30 days. Check CPU usage per route and your plan limits. PERF-01 and SEO-02 would reduce the load.
- **Immediate attention:** No, but check the logs soon

### DEP-04: Public assets are heavily duplicated and mostly unused
- **Category:** Large static assets
- **Severity:** Medium
- **Location:** `public/`
- **Status:** Confirmed by file hashing and a literal path search of `src`. The unused figure is approximate because dynamically built paths would not be found, although none were noticed.
- **Evidence:** `public/` holds 1,001 files and 502 MB. 843 files (290 MB) are not referenced by the source. 152 groups of byte-identical files waste 304 MB. Folders include `temp_assets`, `temp_figma_assets` and more than 40 `figma_assets_*` variants. Source PNGs reach 10 MB. `.git` is 180 MB.
- **Why it matters:** All of this is uploaded on every deployment, is publicly reachable and is permanently in git history.
- **Potential impact:** Slow deployments and clones, and pressure toward the Workers per-version file limit.
- **Recommended solution:** Remove unused files after checking them, consolidate to one image folder and compress source images. Rewriting git history is a separate decision.
- **Immediate attention:** No

### DEP-05: Production email settings cannot be confirmed, and the fallback sender is unsuitable
- **Category:** Environment variables
- **Severity:** Medium
- **Location:** `src/services/email.ts:4-6`
- **Status:** Needs owner check. Confirmed in code that the sender falls back to `onboarding@resend.dev`, and that `SENDER_EMAIL` and `RESEND_API_KEY` are not in `.env.local`.
- **Why it matters:** Resend's shared test sender is restricted and not meant for sending to customers.
- **Potential impact:** Customer auto-replies may fail, and because of QA-05 that failure would be invisible.
- **Recommended solution:** Verify `electrikainc.in` in Resend with SPF and DKIM, set `SENDER_EMAIL` in Cloudflare, and remove the fallback.
- **Immediate attention:** Yes, for the check

### DEP-06: Pushing to `main` appears to deploy straight to production
- **Category:** Build pipeline
- **Severity:** Medium
- **Location:** Cloudflare build settings, outside the repository
- **Status:** Potential. `/price-list` went from 404 to 200 shortly after the push of `0de0739`, and `main` currently fails lint.
- **Why it matters:** There is no preview or quality gate between a commit and customers.
- **Potential impact:** A faulty commit goes live immediately.
- **Recommended solution:** Use a preview deployment for changes, and require CI to pass before production.
- **Immediate attention:** No

### DEP-07: `npm start` does not match the build output
- **Category:** Build settings
- **Severity:** Low
- **Location:** `package.json:8`; `next.config.ts:4`
- **Status:** Confirmed. Next.js warns that `next start` does not work with standalone output. It did serve the audit copy.
- **Why it matters:** It misleads anyone running the production build locally.
- **Potential impact:** Minor confusion.
- **Recommended solution:** Point the script at `node .next/standalone/server.js`, or document the Cloudflare preview command.
- **Immediate attention:** No

## Deployment areas that could not be checked

Cloudflare plan and limits, WAF and bot rules, Worker bindings, production secrets, build logs, SSL mode and TLS certificate details.

---

# 9. Business and UX Recommendations

These suggestions fit the current design and do not require a redesign.

| Buyer question | Assessment |
|---|---|
| Can a purchase manager easily find products? | Partly. There are 22 products on one long page in 4 groups, with no search or filter |
| Are specifications clear and consistent? | The tables are clear, but values conflict in places (QA-11) |
| Are enquiries easy to submit? | On desktop, usually. Several buttons fail, and mobile lacks tap-to-call |
| Is contact information accessible? | Visible in the footer, but not clickable |
| Does the site communicate credibility? | The brand and client lists are strong; proof documents are missing |
| Are technical documents easy to find? | Catalogues and price lists are, as of the new page. Per-product datasheets are not available |
| Is navigation logical? | Yes, although "Contact" only scrolls to the form |

### BIZ-01: Marketing claims need supporting evidence
- **Category:** Credibility, legal
- **Severity:** Medium
- **Location:** `src/app/page.tsx:66-102,574-592`; `src/app/about-us/page.tsx:46-58`; `src/data/seoData.ts:73`
- **Status:** Needs owner check. This audit cannot judge whether any claim is true.
- **Evidence:** Named testimonials, 98% client satisfaction, "1000+ Projects", "India's leading" supplier, and "authorized" status for many brands. Logos and names of major companies are used as clients.
- **Why it matters:** Corporate buyers verify such statements. Misleading claims carry risk under consumer protection rules, and third-party logos may need permission.
- **Potential impact:** Reputational or legal exposure if any claim cannot be supported.
- **Recommended solution:** Keep written evidence for each claim, remove anything unsupported, and add authorization letters where you can.
- **Immediate attention:** No

### BIZ-02: Hazardous-area certification claims have no documents behind them
- **Category:** Technical documents, safety
- **Severity:** Medium
- **Location:** `src/data/seoData.ts` (for example `flp-led-light` and `flp-junction-box`); `FlpLedLight.tsx`; `LedHighBay.tsx`
- **Status:** Confirmed that no certificates are offered. The claims' accuracy **needs an owner check**.
- **Evidence:** Pages state claims such as "Certified Ex d IIC T6 Gb" and Zone 1 suitability, without a certificate number or download.
- **Why it matters:** These products are used in explosive atmospheres, and buyers need certificates for approvals and tenders.
- **Potential impact:** Lost tenders, more manual back-and-forth, and serious liability if a claim is wrong.
- **Recommended solution:** Publish the certificate number, issuing body and PDF for each certified model.
- **Immediate attention:** No

### BIZ-03: There is no way to search or filter products
- **Category:** Lead generation
- **Severity:** Medium
- **Location:** `src/app/page.tsx:421-475`
- **Status:** Confirmed
- **Why it matters:** Buyers often know a requirement such as "IP66" or "125A".
- **Potential impact:** Buyers leave without finding a product you stock.
- **Recommended solution:** Add a client-side search box and filters over the existing product data. No backend is needed.
- **Immediate attention:** No

### BIZ-04: Product pages have no datasheet download
- **Category:** Technical documents
- **Severity:** Medium
- **Location:** Product templates
- **Status:** Confirmed. Downloads exist only by brand or for the whole company.
- **Why it matters:** Engineers attach datasheets to approvals.
- **Potential impact:** Buyers must request a basic document before they can shortlist you.
- **Recommended solution:** Add a datasheet link to each product page.
- **Immediate attention:** No

### BIZ-05: An enquiry covers only one product, with no attachment
- **Category:** Lead generation
- **Severity:** Medium
- **Location:** `src/components/QuickEnquiry.tsx`
- **Status:** Confirmed
- **Why it matters:** Contractors usually buy several items against a bill of quantities. A file upload would need its own security design.
- **Potential impact:** Multi-item orders move to other channels or are under-described.
- **Recommended solution:** Allow multiple product selection first. Add BOQ upload later if demand justifies it.
- **Immediate attention:** No

### BIZ-06: Leads and button clicks are not tracked
- **Category:** Analytics
- **Severity:** Medium
- **Location:** `src/app/layout.tsx:101-110`; `src/components/QuickEnquiry.tsx:127-129`
- **Status:** Confirmed. The only `gtag` calls are the page setup. Page-view tracking across client-side navigation depends on a GA setting that could not be checked.
- **Why it matters:** You cannot see which pages generate enquiries, or notice when enquiries stop.
- **Potential impact:** Broken flows like QA-01 can persist unnoticed.
- **Recommended solution:** Fire GA4 events for form success, WhatsApp clicks, phone clicks and PDF downloads.
- **Immediate attention:** No

### BIZ-07: Basic trust details are thin
- **Category:** Credibility
- **Severity:** Low
- **Location:** `src/components/Footer.tsx:217,227,240`
- **Status:** Confirmed
- **Evidence:** The business email is a Gmail address, a "GST REGISTERED" badge shows no GSTIN, and the footer address omits Gurugram although the structured data includes it.
- **Why it matters:** Procurement teams check these details during vendor assessment.
- **Potential impact:** Reduced confidence and inconsistent local listings.
- **Recommended solution:** Use an `@electrikainc.in` address, publish the GSTIN, and use one consistent full address.
- **Immediate attention:** No

### BIZ-08: There is no dedicated Contact page
- **Category:** Navigation
- **Severity:** Low
- **Location:** `src/components/Header.tsx:63`
- **Status:** Confirmed
- **Why it matters:** "Contact" only scrolls down the current page, and people and search engines expect a contact URL.
- **Potential impact:** A weaker destination for local search and for sharing.
- **Recommended solution:** Add `/contact` with the map, hours, numbers and form.
- **Immediate attention:** No

### BIZ-09: Confirm third-party price lists are approved for public release
- **Category:** Commercial risk
- **Severity:** Low
- **Location:** `src/data/priceListData.ts:11-15`; `public/downloads/`
- **Status:** Needs owner check. The code comment itself says lists should be published only once approved, and all 12 PDFs are now publicly downloadable.
- **Why it matters:** Manufacturer price lists and catalogues may be restricted or become out of date.
- **Potential impact:** Friction with brand partners, or quotes disputed against an old list.
- **Recommended solution:** Confirm permission for each file and show an effective date.
- **Immediate attention:** No

---

# 10. Missing Features and Potential Risks

| Missing feature | Effect | Related finding |
|---|---|---|
| Privacy policy and consent | Compliance and procurement trust | SEC-09 |
| Bot protection on the form | Spam and email abuse | SEC-02 |
| Reliable lead storage and failure alerts | Leads can vanish silently | QA-05, QA-06 |
| Real CRM integration | Zoho is only a stub | SEC-08 |
| Product search and filters | Harder product discovery | BIZ-03 |
| Per-product datasheets and certificates | More sales friction | BIZ-02, BIZ-04 |
| Multi-product enquiry | Weak fit for bulk orders | BIZ-05 |
| Conversion tracking | Lead performance is invisible | BIZ-06 |
| Custom 404 and error pages | Lost visitors | QA-09 |
| Automated tests and CI | Regressions reach customers | CODE-04 |
| Uptime and error monitoring | Failures found by customers | DEP-03 |

| Future risk | Trigger | Mitigation |
|---|---|---|
| Maintenance grows with each product | Catalogue expansion | CODE-02, CODE-03 |
| Security exposure changes with new features | Using Server Actions, remote images or `next/og`, or moving hosts | SEC-03 |
| Worker limits or costs | More traffic with uncached images | PERF-01, DEP-03 |
| Deployment cannot be reproduced | Account or setting loss | DEP-02 |
| Sensitive data enters the public repository | One accidental commit | SEC-13 |

---

# 11. Testing Results

## Completed successfully

| Test | Exact command | Result |
|---|---|---|
| TypeScript | `npx tsc --noEmit --incremental false` | Exit 0, no errors |
| Production build (on copy) | `npx next build` | Exit 0. Compiled in 5.7 s, 32 static pages generated |
| Outdated packages | `npm outdated` | Completed. `next` 16.2.9 against latest 16.4.5; `resend` 6.17.1 against 6.37.0 |
| Internal link and asset crawl | Custom read-only Node script, local copy | 37 links and 120 image URLs, no failures |
| Secret scan | `git log --all -p -G<pattern>` and `grep` over the working tree | No matches; values never printed |
| Metadata crawl | Same script, 25 pages | Results in Section 6 |
| API validation | Same script, 23 cases in mock mode | Results in SEC-02 and SEC-06 |
| Browser checks | Built-in Chromium, local copy, 1280px and 375px | Results in Sections 4 and 5 |
| Production passive checks | `curl` GET and HEAD, public URLs only | Results throughout, labelled |

## Completed, with failures reported

| Test | Exact command | Result |
|---|---|---|
| ESLint | `npx eslint src` | Exit 1. `43 problems (17 errors, 26 warnings)` |
| Dependency audit | `npm audit --json` | Exit 1. `{"info":0,"low":0,"moderate":9,"high":8,"critical":1,"total":18}` |

## Could not be performed

| Test | Reason |
|---|---|
| Existing automated tests | None exist; no `test` script |
| Lighthouse | Not installed, and installing packages needs your approval |
| OpenNext or Wrangler build | Tooling is not in the repository (DEP-02) |
| Colour contrast measurement | No tool available; screenshots were unavailable in the hidden browser pane |
| Cross-browser and real-device tests | Only Chromium with mobile emulation was available |

## Requiring production or external access

| Test | What is needed |
|---|---|
| Real enquiry, email and Sheet delivery | Your own test submission |
| Production environment variables | Cloudflare dashboard |
| Worker errors, CPU use and limits | Workers Observability |
| WAF, bot, SSL and DNS settings | Cloudflare dashboard |
| Apps Script review | Google account access |
| Search Console status and field Core Web Vitals | Search Console |
| External link checks | Approval to crawl third-party sites |

---

# 12. Recommended Action Plan

## P0: Fix Immediately

| # | Action | Finding | Complexity |
|---|---|---|---|
| 1 | Submit one real test enquiry and confirm the Sheet row, business email and customer auto-reply | QA-06, DEP-05 | Small |
| 2 | Check the Resend `error` result and validate the Sheet response, so failures are never reported as success | QA-05 | Small |
| 3 | Fix the five broken quote links and four dead "Get Quote" buttons | QA-01, QA-02 | Small |
| 4 | Escape all values in email templates and validate product and source URL | SEC-01 | Small |
| 5 | Add Turnstile and a Cloudflare rate-limiting rule; stop trusting `x-forwarded-for` | SEC-02 | Medium |
| 6 | Upgrade Next.js and sharp, then retest on a preview | SEC-03 | Medium |
| 7 | Fix `www` with a 301 redirect | DEP-01 | Small |
| 8 | Enable Always Use HTTPS, then HSTS | SEC-04 | Small |

## P1: Fix Before Further Growth

| # | Action | Finding | Complexity |
|---|---|---|---|
| 1 | Add Call and WhatsApp to mobile, and make footer contacts clickable | QA-03 | Small |
| 2 | Remove `/_next/` from `robots.txt` | SEO-01 | Small |
| 3 | Return real 404s for unknown products | SEO-02 | Small |
| 4 | Remove the ₹0 offer data | SEO-03 | Small |
| 5 | Replace the product dropdown with an accessible control | QA-04 | Small |
| 6 | Accept `+91` and landline numbers | QA-07 | Small |
| 7 | Add schema validation and length limits to the API | SEC-06 | Small |
| 8 | Sanitize Sheet values and stop logging personal data | SEC-07, SEC-08 | Small |
| 9 | Publish a privacy policy and take advice on consent | SEC-09 | Medium |
| 10 | Add security headers | SEC-05 | Medium |
| 11 | Configure caching for images and HTML | PERF-01 | Medium |
| 12 | Review Worker logs for 1101 and 1102 errors | DEP-03 | Small |
| 13 | Commit the Cloudflare configuration and deploy scripts | DEP-02 | Medium |
| 14 | Fix the High Bay mobile overflow | QA-08 | Small |
| 15 | Correct specification conflicts and the 2002 versus 25+ years wording | QA-11 | Medium |
| 16 | Verify marketing claims and publish hazardous-area certificates | BIZ-01, BIZ-02 | Medium |
| 17 | Remove the unused font and add image `sizes` | PERF-03, PERF-04 | Small |
| 18 | Render real statistics in the HTML | SEO-04 | Small |
| 19 | Add a custom 404 and error page | QA-09 | Small |
| 20 | Add conversion tracking | BIZ-06 | Small |

## P2: Improvements

| # | Action | Finding | Complexity |
|---|---|---|---|
| 1 | Move to one data-driven product template and registry | CODE-02, CODE-03, PERF-02 | Large |
| 2 | Add product search and filters | BIZ-03 | Medium |
| 3 | Add per-product datasheets | BIZ-04 | Medium |
| 4 | Allow multi-product enquiries | BIZ-05 | Medium |
| 5 | Clean up `public/` | DEP-04 | Medium |
| 6 | Add tests and CI, clear lint, and add a preview step | CODE-01, CODE-04, DEP-06 | Medium |
| 7 | Replace the marquee | PERF-05 | Small |
| 8 | Improve form accessibility and tap targets | QA-10, QA-12 | Small |
| 9 | Decide the AI crawler policy | SEO-05 | Small |
| 10 | Create proper social images and square icons | SEO-06, SEO-10 | Small |
| 11 | Fix remaining structured data, headings, sitemap dates and verification | SEO-07, SEO-08, SEO-09, SEO-11, SEO-12 | Small |
| 12 | Add a Contact page and fuller trust details | BIZ-07, BIZ-08 | Small |
| 13 | Confirm price list permissions and add dates | BIZ-09 | Small |
| 14 | Secure the Sheet webhook, remove `debug` and `X-Powered-By` | SEC-10, SEC-11, SEC-12 | Small |
| 15 | Decide whether the repository should be private | SEC-13 | Small |
| 16 | Remove dead code; narrow `ErrorSilencer`; centralize contacts; update deprecated props and the start script | CODE-05, CODE-06, CODE-07, CODE-08, DEP-07, QA-13 | Small |
| 17 | Reduce font weights and animation work | PERF-06, PERF-07 | Small |
