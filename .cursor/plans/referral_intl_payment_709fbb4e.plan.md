---
name: "Referral Intl Payment"
overview: "Header dropdown hover already fixed pre-branch. Then implement on GitHub branch `production`: dual local/international training presentation, partner Local/International toggles (intl default on) with editable price/currency + duration, partner portal Training+Payment dual links, pax-aware `/payment` with Stripe Payment Element + PDF proforma, referral commission statuses, and admin HR email with customer CC."
todos:
  - id: "git-branch-production"
    content: "Create and checkout new GitHub branch named production before implementing"
    status: pending
  - id: "header-dropdown-hover"
    content: "DONE before plan/branch: Fix header navbar dropdowns closing on hover gap (navbar-menu bridge + leave delay)"
    status: completed
  - id: "schema-partner-contact"
    content: "Add partner intl fields + toggles; contact HR/country/nationality/locality/pax; referral lead commission_status; optional proforma table"
    status: pending
  - id: "admin-referral-edit"
    content: "Admin referrals edit: Local/International toggles (intl default on); when intl on, duration + price + currency; expose enabled link samples; show commission statuses on leads"
    status: pending
  - id: "partner-dual-links"
    content: "Referral partner page: per training, dual links = (1) mode-aware training site (2) /payment link; if both localities enabled, show a labeled pair per mode"
    status: pending
  - id: "intl-local-presentation"
    content: "Intl training view (no HRDCorp, partner duration/price/currency); local view fixed 3-day quote-only"
    status: pending
  - id: "db-trainings-3-days"
    content: "One-time DB update: catalogue trainings to 3 days; refresh calendar training_snapshot durations where linked"
    status: pending
  - id: "payment-page-stripe"
    content: "New /payment with pax, Payment Element Pay Now (amount = unit price x pax); use existing publishable key"
    status: pending
  - id: "proforma-hr-email"
    content: "Proforma PDF (no tax); HR fields required for proforma/quote; admin Email HR with CC customer"
    status: pending
  - id: "quote-custom-flow"
    content: "Request Quote / Custom Training via enquiry with ref + new fields; HR required"
    status: pending
  - id: "payment-attribution"
    content: "Stripe metadata + referral commission_status (pending vs ready); fix success currency label; webhook note for later"
    status: pending
isProject: true
---

# KMTCS Referral + International Payment Update

## Decisions locked

- **Local vs Intl:** Same catalogue, dual presentation. Local = 3 days, no price (quote only), HRDCorp shown. International (referral intl link) = partner duration + price/currency, no HRDCorp.
- **Partner pricing:** One `intl_duration_days` + one `intl_price` + editable `intl_currency` (default `usd`) on each referral partner, applied to every training on their international links.
- **Partner modes:** Admin referral edit has toggles for **Local** and **International** (independently). **International defaults ON**; Local defaults OFF. These control which locality presentation(s) the partner’s links use.
- **Partner portal dual links (per training):** (1) **Training site** — tracked link to the course page, presentation driven by locality (duration / price / HRDCorp). (2) **Payment link** — tracked `/payment?...` for that course + partner. Not “local link vs intl link” as the dual pair.
- **Payments:** On-site [`/payment`](app/payment) with Stripe **Payment Element** (Pay Now) in the partner’s configured currency; **adjustable pax** (total = unit price × pax); Proforma = **PDF** (no SST/VAT); Quote / Custom Training = enquiry flow with `ref`.
- **Locality:** Collect **country** (drives phone dial code) and **nationality** on payment/quote forms.
- **HR fields:** Required only for **Proforma Invoice** and **Request Quote / Custom Training** (not for Pay Now).
- **Referral commission status (no $ calc):** tag attributed activity — enquiry/quote/proforma without payment → `commission_pending`; completed payment via ref-tagged flow → `commission_ready`. Form submit or pay via ref link counts as a successful referral attribution; status distinguishes pending vs ready commission.
- **Stripe keys:** Publishable key already in env; use for Payment Element.
- **Webhook:** Note only for now — confirm Stripe webhook backend separately; v1 records payment on success-page retrieve. Add webhook when ready.
- **Tax:** Company has no SST/VAT — proforma and payment UIs omit tax lines.

## Current state (relevant)

- Referrals: [`app/lib/db/referralRepository.ts`](app/lib/db/referralRepository.ts), admin [`app/admin/referrals/page.tsx`](app/admin/referrals/page.tsx), partner portal [`app/referral/[company]/ReferralPartnerClient.tsx`](app/referral/[company]/ReferralPartnerClient.tsx) — one tracked link per training (`?ref=`), no price/duration.
- Pay today: redirect Checkout in [`app/api/create-checkout-session/route.ts`](app/api/create-checkout-session/route.ts) from training clients; `@stripe/stripe-js` unused; no `/payment`, no PDF, no email CC.
- Enquiries: name/email/phone/company/message only in [`contactRepository.ts`](app/lib/db/contactRepository.ts).

## Architecture

```mermaid
flowchart TD
  partnerPage["/referral/slug"] --> trainingLink["Training site link mode + ref"]
  partnerPage --> paymentLink["Payment link /payment + ref"]
  trainingLink --> trainingDetail["Course page locality overlay"]
  trainingDetail --> paymentPage["/payment"]
  paymentLink --> paymentPage
  paymentPage --> payNow["Pay Now Payment Element"]
  paymentPage --> proforma["Proforma PDF"]
  paymentPage --> quoteFlow["Quote / Custom enquiry"]
  adminPanel["Admin referrals / contacts"] --> hrEmail["Email HR + CC customer"]
```

## 1. Schema extensions (runtime `ensure*` + ALTERs)

**`referral_partners`** ([`referralRepository.ts`](app/lib/db/referralRepository.ts)):

- `enable_local_links BOOLEAN NOT NULL DEFAULT false` — opt-in for local (3-day / quote / HRDCorp) tracked links
- `enable_international_links BOOLEAN NOT NULL DEFAULT true` — default ON for new/existing partners after migration
- `intl_duration_days INTEGER NOT NULL DEFAULT 5` — only relevant when international is enabled
- `intl_price NUMERIC` (nullable until admin sets it; intl Pay Now requires it)
- `intl_currency TEXT NOT NULL DEFAULT 'usd'` — editable (at least `usd` | `myr`; normalize lowercase for Stripe)

**`contact_submissions`** ([`contactRepository.ts`](app/lib/db/contactRepository.ts)):

- `hr_name`, `hr_email`, `hr_phone` (or single `hr_contact`) — required in API validation for proforma/quote paths only
- `country`, `nationality`
- `locality_mode` (`local` | `international`)
- `pax INTEGER` (default 1)
- `commission_status TEXT` — `commission_pending` | `commission_ready` | null (non-referral)
- Keep existing `submission_type`s; add `proforma_request` / `payment` if useful for admin filters

**`payments` (extend on insert):** `referral_code`, `referral_partner_id`, `pax`, training refs when available; set linked lead/payment rows to `commission_ready` on paid.

**Optional `proforma_invoices` table** (recommended for admin “email HR”): id, contact_submission_id, training refs, partner id, amount, currency, pax, duration_days, pdf blob URL or regenerated payload, status, created_at. No tax fields.

Preserve existing columns/contracts; additive only.

## 2. Admin referral edit (highest priority UX)

Extend Partners tab edit panel in [`app/admin/referrals/page.tsx`](app/admin/referrals/page.tsx) + PATCH in [`app/api/admin/referral-partners/route.ts`](app/api/admin/referral-partners/route.ts):

- **Toggles:** Enable Local links (default off) / Enable International links (default on); at least one must stay on when saving
- When **International** is on: show duration dropdown (default 5; e.g. 3–10 days) + price amount + **currency select** (USD/MYR, default USD) — applies to **all** trainings on that partner’s intl links; hide those fields when intl is off
- When **Local** is on: no partner-level price (quote path); optional future local commission fields can hang off the same toggle later
- Show copyable **Training site** + **Payment** sample URLs for each enabled locality mode (once approved)
- Leads tab: show **commission status** badge (`commission_pending` / `commission_ready`); no commission amount math

No separate `/admin/referral/edit` route unless you later split the page; keep the existing consolidated admin page (matches current architecture).

## 3. Dual links on partner portal

Update [`ReferralPartnerClient.tsx`](app/referral/[company]/ReferralPartnerClient.tsx):

**Per training, always two link kinds** (for each enabled locality mode):

1. **Training site** — course page with `?ref=CODE` (+ `mode=intl` or `/i` when international). Page is dynamic: local → 3 days / quote / HRDCorp; intl → partner duration / price / currency / no HRDCorp.
2. **Payment link** — `/payment?training_table=…&training_id=…&ref=CODE&mode=…` straight into the payment chooser (Pay Now / Proforma / Quote / Custom).

- If only International is enabled (default): one Training + one Payment pair per course.
- If Local is also enabled later: labeled pairs per mode (Local Training / Local Payment / Intl Training / Intl Payment), or grouped by mode — still Training + Payment as the dual, not Local vs Intl as the dual.
- Bulk copy / markdown includes Training + Payment URLs for enabled modes.
- Intl deep links / payment links that hit a partner with international disabled → clear unavailable state (do not apply partner intl pricing).
- Local payment links: quote/proforma path only until an amount exists.

## 4. Training presentation modes

Shared helper (e.g. `app/lib/trainingPresentation.ts`):

| | Local | International |
|---|---|---|
| Duration | Always **3 days** | Partner `intl_duration_days` (default 5) |
| Price | Hidden / quote only | Partner `intl_price` in `intl_currency` |
| HRDCorp | Show if `hrdcorp_approval_no` | Never show |
| Primary CTA | Request Quote | Go to `/payment` |

- Local detail clients ([`TechnicalTrainingClient.tsx`](app/services/technical-trainings/[id]/TechnicalTrainingClient.tsx), non-tech twin): remove public Enroll/currency for local; quote-only. Keep catalog `price` in DB for admin/history but do not surface enroll on local public UI.
- Intl route/query: resolve `ref` → approved partner; 404/fallback if missing price when attempting Pay Now; strip HRDCorp UI and hero marketing claim blocks on that view only.
- Listing cards stay local-facing (3-day / quote); no HRDCorp requirement change on home/hero globals unless you later want a separate intl landing.

**Local catalogue DB update (required):** during implementation, run a one-time Neon SQL update on **both** catalogue tables so stored data matches local policy:

```sql
UPDATE technical_trainings
SET duration_days = 3, duration = '3 days';

UPDATE non_technical_trainings
SET duration_days = 3, duration = '3 days';
```

International display still overrides from the referral partner (`intl_duration_days`), so this DB change is the local/catalogue source of truth. Do not clear `price` columns unless separately requested — local UI simply hides enroll/price.

**Calendar snapshots:** after catalogue update, refresh linked `training_snapshot` / calendar duration fields for events tied to those trainings so admin calendar and public calendar don’t keep stale day counts.

## 5. New `/payment` page (Stripe backend + our frontend)

Route: [`app/payment/page.tsx`](app/payment/page.tsx) (+ client).

**Query context:** `training_table`, `training_id`, `ref` (optional), `mode=local|international`.

**Steps / options (intl):**

1. Form: Name, Email, Company, Country, Nationality, phone with country dial, **Pax** (adjustable, min 1)
2. Choose: **Pay now** | **Proforma Invoice** | **Request Quote** | **Custom Training**
3. If Proforma / Quote / Custom: require **HR Name** + **HR Contact** before submit

**Pay now**

- Total amount = `intl_price × pax` in `intl_currency`
- API creates Stripe **PaymentIntent**; metadata includes training ids, title, `referral_code`, partner id, duration, locality, currency, pax
- Client: `@stripe/react-stripe-js` + existing `@stripe/stripe-js` + `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (already in env)
- Success → existing [`/success`](app/success) (show session currency correctly, not hardcoded MYR); mark referral `commission_ready`
- Deprecate public redirect Checkout from training pages; keep or thin-wrap [`create-checkout-session`](app/api/create-checkout-session/route.ts) → PaymentIntent create endpoint

**Proforma**

- Generate PDF (add lightweight lib e.g. `pdfkit` or `@react-pdf/renderer`) — **no SST/VAT lines**
- Fields: company, participant, training, duration, unit price, pax, total + currency, partner/ref tag, date
- Store as `commission_pending` until paid
- Admin action: **Email to HR** with **CC customer** via extended [`emailService.ts`](app/lib/emailService.ts) (`cc` support)

**Request Quote / Custom Training**

- Enquiry pipeline with new fields + `referral_code` + locality + pax; HR required; `commission_pending`
- Custom messaging distinguishes modify-course intent

**Local path into `/payment`:** quote/custom only (or amount from future admin-issued link). Do not show Pay Now without a resolvable amount.

## 6. Forms + admin HR email

- Extend enquiry payload + contact schema + admin contacts/referrals leads for HR, country, nationality, locality, pax, commission_status.
- Admin: on proforma/lead row, button “Email HR (CC customer)” → Zoho SMTP with attachment or link to PDF.
- Do not put SMTP secrets in new code; reuse env-based Zoho config (and avoid logging secrets).

## 7. Referral attribution + commission status

- Persist `referral_code` / partner id / pax on PaymentIntent metadata and in `payments` insert ([`get-payment-details`](app/api/get-payment-details/route.ts)).
- **Status rules:**
  - Ref-tagged form / quote / proforma (no payment yet) → `commission_pending` (still counts as attributed / successful referral lead)
  - Completed payment via ref-tagged flow → `commission_ready`
- No commission amount calculation in v1.
- **Webhook note:** wire `payment_intent.succeeded` later after backend Stripe webhook check; document env `STRIPE_WEBHOOK_SECRET` placeholder in implementation notes. v1 uses success-page confirmation.

## Out of scope / preserve

- No routing restructure beyond new `/payment` and intl training view query/segment
- No rename of existing DB models beyond additive columns
- Admin Payment Links page can remain for legacy/shareable Stripe links; new happy path is `/payment`
- Consulting checkout left as-is unless it naturally shares the PaymentIntent helper
- No SST/VAT / tax engine
- No commission $ math or payout tooling

## 8. Header dropdown hover UX — done before plan

Fixed on current branch **before** creating `production` / running referral work.

- [`app/components/ui/navbar-menu.tsx`](app/components/ui/navbar-menu.tsx): panel at `top-full` with `pt-3` hover bridge; 180ms delayed close on nav leave; clear timer on re-enter
- Mobile drawer unchanged

## Git / branch

- Create and work on a new GitHub branch named **`production`** (from the current base branch before coding starts).
- All **remaining** plan implementation commits land on `production` only; do not commit to `main`/`master` unless later asked.
- Header dropdown fix was applied on the current branch ahead of that cut.

## Implementation order

1. ~~Header dropdown hover fix~~ (done pre-branch)
2. Create/checkout GitHub branch **`production`**
3. Schema + repository/API for partner intl fields, contact locality/HR/pax, commission_status  
4. **One-time DB update:** catalogue → 3 days; refresh linked calendar snapshots  
5. Admin referral edit UI + leads commission badges  
6. Partner portal dual links (Training site + Payment) + intl training presentation  
7. Local training CTA → quote-only (reads updated 3-day catalogue)  
8. `/payment` (pax + options) + PaymentIntent API + Payment Element  
9. Proforma PDF (no tax) + admin email HR + CC  
10. Attribution / commission_status on pay; success currency label; webhook note for follow-up
