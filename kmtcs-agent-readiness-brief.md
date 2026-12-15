# One-shot: make kmtcs.com.my agent-ready (Is Agentic 71 -> 90+)

You're working on the KMTCS website (https://www.kmtcs.com.my), a Next.js App Router site deployed on Vercel. It appears to use `next-sitemap` (the site serves `sitemap.xml` as an index plus `sitemap-0.xml`). Work on a new branch and open a PR. Don't push to `main` or merge. Don't change visual design, copy meaning, the admin area, the APIs or auth. Keep every page's HTML response exactly as it is for browsers.

Current audit, Dec 15 2026: https://is-agentic.com/scan/www.kmtcs.com.my. The score is 71/100. Essential checks pass 3 of 6 and recommended checks pass 9 of 10.

## 1. robots.txt and sitemap (do first)
- `robots.txt` has `Disallow: /*.xml$` and `Disallow: /*.json$` under `User-agent: *`. AI crawlers such as GPTBot, ClaudeBot and PerplexityBot fall under `*`, so they're blocked from the sitemap. Remove `/*.xml$`. Keep `/api/`, `/admin/`, `/login`, `/signup` and the other private paths disallowed. Remove `/_next/` from the disallow list too, since blocking it stops crawlers that render pages from loading the JS and CSS.
- Optionally add explicit `User-agent` groups that allow GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-User, PerplexityBot and Google-Extended, with the same private-path disallows.
- `sitemap.xml` is a sitemap index that lists itself (`<loc>https://www.kmtcs.com.my/sitemap.xml</loc>`). Make the index list only the real child sitemaps. In `next-sitemap`, this usually means removing `sitemap.xml` from `robotsTxtOptions.additionalSitemaps`.
- Make sure every public course, training, consulting service, consultant and news page is in the sitemap, with a real `lastmod` from the content's updated date rather than build time for every URL. Remove the `Host:` line from `robots.txt`; it's non-standard and Yandex-only.
- If `robots.txt` comes from both `public/robots.txt` and `app/robots.ts` or `next-sitemap`, keep only one source.

## 2. Content in the raw HTML (biggest real-world win)
These pages return about 52 characters of text without JavaScript, so most AI crawlers see them as empty:
- `/consultants`
- `/services/consulting`
- `/success`

Check every other public route the same way, including course and training detail pages and news.
- Render each page's main content on the server: make the page a Server Component that fetches data on the server, and pass it to client components only for interactivity. Don't fetch the main content in `useEffect` or render it only behind `"use client"`, `ssr: false` dynamic imports, or tabs and accordions that mount on click. Content inside tabs and accordions should be in the HTML, even if visually collapsed.
- Use ISR or `revalidate` where the data comes from a CMS or database, so pages stay fast.
- Homepage: keep a single H1. Fix the jump from H1 to H3 so headings go H1, H2, H3 in order. Raise the ratio of visible text to markup above 5% by trimming excessive wrapper and inline SVG markup, and by moving large inline JSON or style blobs out where possible.
- Every page needs a unique `<title>`, meta description, canonical URL and Open Graph tags. Add JSON-LD: `Organization` (with SSM number SA0571127-K, founded 1994, accreditations) site-wide, `Course` on training pages, `Service` on consulting pages, `Person` on consultant profiles, and `NewsArticle` on news.

## 3. Markdown content negotiation
When a request has `Accept: text/markdown` (and not text/html first), return a Markdown version of the same page with `Content-Type: text/markdown; charset=utf-8` and `Vary: Accept`. Every other request keeps getting the same HTML, with `Vary: Accept` added.
- Implement it in `middleware.ts`: when the `Accept` header prefers `text/markdown`, rewrite to an internal route such as `/md/[...path]`. That route builds Markdown from the same server data the page uses: title, summary, key facts, body sections and links. Do it at least for the homepage, about, contact, the services, training and course listing and detail pages, consultants, success stories and news.
- Make sure Vercel's CDN doesn't serve cached HTML to Markdown requests, or Markdown to browsers. Set `Vary: Accept` on both responses and check cache hits with both headers.
- 404s: unknown paths must keep returning HTTP 404. With `Accept: text/markdown`, the 404 body should be Markdown (at least 20 characters) explaining the page wasn't found, with links to `/`, `/sitemap.xml` and `/llms.txt`.

## 4. llms.txt: add "when to use"
`/llms.txt` already exists and is generated from the live catalogue. Keep it, and add a `## When to use KMTCS` section near the top with specific jobs. For example:
- Finding HRDCorp-claimable technical or management training in Malaysia.
- In-house corporate training for a team.
- ISO, quality or management consulting.
- Checking a course's dates, duration, fee or venue, and how to request a quote or register.

Say how an agent should act: which page to link, how to request a quote (contact form URL, email, phone), and what to include in an enquiry. Also add `/llms-full.txt` with the full Markdown of the catalogue if it's cheap to generate.

## 5. Verification (put the output in the PR)
Run these against the Vercel preview, then again on production after merge:
```sh
curl -s https://<host>/robots.txt
curl -s https://<host>/sitemap.xml          # no self-reference
curl -s -A GPTBot https://<host>/consultants | sed 's/<[^>]*>//g' | wc -c   # well over 500
curl -sS -i -H 'Accept: text/markdown' https://<host>/            # 200, text/markdown, Vary: Accept
curl -sS -i -H 'Accept: text/html' https://<host>/                # 200, text/html, Vary: Accept
curl -sS -i -H 'Accept: text/markdown' https://<host>/nope-xyz    # 404, text/markdown body
curl -s https://<host>/llms.txt | head -40
```
Validate the JSON-LD with the Schema.org validator, and check that Lighthouse SEO and Accessibility didn't drop. After deploying, rescan at https://is-agentic.com/scan/www.kmtcs.com.my using the Rescan button, since reports cache for 6 hours. The target is 90 or above, with every essential check passing.

## 6. PR description
List what changed per section, the before and after output of the curl checks, the routes switched to server rendering, anything skipped and why, and the new Is Agentic score.
