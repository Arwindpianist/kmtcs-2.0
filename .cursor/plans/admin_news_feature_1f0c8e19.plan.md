---
name: Admin News Feature
overview: Add a footer-linked public News section and an admin News manager with guided block-based posting, cover/inline images via upload or public URL, using existing Neon + Vercel Blob patterns.
todos:
  - id: news-schema-repo
    content: Add news Neon table + newsRepository with ensureNewsSchema and CRUD helpers
    status: completed
  - id: news-apis
    content: Add /api/news and /api/upload-news-image routes
    status: completed
  - id: admin-news-page
    content: Build admin News page with DataTable + guided block form (upload or URL images)
    status: completed
  - id: admin-sidebar
    content: Register News in admin layout sidebar and skip-check list
    status: completed
  - id: public-news-pages
    content: Create branded /news list and /news/[slug] detail pages
    status: completed
  - id: footer-link
    content: Add footer-only News link; leave Header unchanged
    status: completed
isProject: false
---

# Admin News Posting (Footer-Only Public Page)

## Approach

Ship a full News feature that matches existing admin CRUD patterns (consultants/services), stores structured content blocks instead of one text blob, and exposes News only via the footer.

**Locked decisions:**
- Content model: guided blocks (`heading` | `paragraph` | `image`) stored as JSON — not a freeform WYSIWYG blob
- Images: cover + optional block images via **file upload (Vercel Blob)** or **paste public URL**
- Public routes: `/news` (list) + `/news/[slug]` (article)
- Navigation: add link in [`app/components/Footer.tsx`](app/components/Footer.tsx) only; do **not** touch [`app/components/Header.tsx`](app/components/Header.tsx)

```mermaid
flowchart LR
adminForm[AdminNewsForm] --> uploadApi[upload-news-image]
adminForm --> newsApi["/api/news"]
newsApi --> neon[(news table)]
uploadApi --> blob[VercelBlob news-images]
publicList["/news"] --> newsApi
publicDetail["/news/slug"] --> newsApi
footer[Footer link] --> publicList
```

## Data layer

Add [`app/lib/db/newsRepository.ts`](app/lib/db/newsRepository.ts) with `ensureNewsSchema()` (same pattern as [`paymentLinkRepository.ts`](app/lib/db/paymentLinkRepository.ts)):

```sql
CREATE TABLE IF NOT EXISTS news (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  slug text NOT NULL UNIQUE,
  summary text NOT NULL,
  cover_image_url text,
  content_blocks jsonb NOT NULL DEFAULT '[]',
  status boolean NOT NULL DEFAULT true,
  published_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
```

`content_blocks` shape:
- `{ type: "heading", text: string }`
- `{ type: "paragraph", text: string }`
- `{ type: "image", url: string, caption?: string }`

Repository methods: list (filter by status for public), get by id/slug, create, update, delete. Auto-generate slug from title on create; allow edit on update with uniqueness check.

## APIs

1. [`app/api/news/route.ts`](app/api/news/route.ts) — GET/POST/PUT/DELETE mirroring consultants/catalog CRUD (`?id=`, `?slug=`, `?status=`).
2. [`app/api/upload-news-image/route.ts`](app/api/upload-news-image/route.ts) — clone of [`upload-consultant-image`](app/api/upload-consultant-image/route.ts), prefix `news-images/`, image-only, ≤5MB, via [`uploadPublicFile`](app/lib/storage/object-storage.ts).

Public GET returns only `status=true` by default; admin list can request all.

## Admin UX (easy posting)

Add [`app/admin/news/page.tsx`](app/admin/news/page.tsx) following consultants pattern:

- Summary metrics + `DataTable` (title, published date, status, cover thumb)
- Inline create/edit form with clear steps:
  1. **Basics** — title, summary (short), published date, active toggle
  2. **Cover image** — tab/toggle: Upload file **or** paste public URL; live preview
  3. **Article sections** — add/reorder/remove blocks (Heading / Paragraph / Image). Image blocks reuse the same upload-or-URL control
- Save/Cancel; no separate `/new` or `/edit` routes

Sidebar: add News link in [`app/admin/layout.tsx`](app/admin/layout.tsx) near Consultants/Services; include `/admin/news` in `shouldSkipAdminCheck` like other content pages.

## Public pages (branded, not a text blob)

1. [`app/news/page.tsx`](app/news/page.tsx) — listing with metadata; muted hero + card grid (cover, title, summary, date) using existing tokens (`bg-muted/30`, `container`, `Card`, primary accents) like About/Services.
2. [`app/news/[slug]/page.tsx`](app/news/[slug]/page.tsx) — article layout:
   - Cover image hero (when present)
   - Title + date + short summary
   - Render blocks as spaced sections (headings, readable paragraphs, captioned images) — never one continuous wall of text
   - End with existing `ContactCTA`

Footer-only discovery: add `News` link beside Privacy/Terms in [`app/components/Footer.tsx`](app/components/Footer.tsx).

Optional light SEO: `export const metadata` on list page; per-article title from post on detail page. Add `/news` to sitemap files if they are maintained manually.

## Preservation constraints

- No Header/nav changes
- No API contract changes to existing resources
- Reuse `DataTable`, Blob upload helper, Neon `ensure*Schema` style
- Remove any debug `console.log` introduced; match existing admin styling (not a redesign)