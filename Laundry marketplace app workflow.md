# Laundry marketplace: app workflow

Dec 12, 2026

## Overview

The app matches a customer who needs laundry done with a nearby, approved, independent laundry provider. That provider collects the clothes, washes and irons them, and returns them. The platform earns a configurable commission on each completed order. Launch city: Ogbomoso.

| Role | What they do | Main screens |
| --- | --- | --- |
| Customer | Browses providers, books, pays, tracks, reviews | Home, Find Laundry, My Orders, Addresses, Notifications, Profile |
| Provider | Gets requests, accepts, collects, processes, delivers back | Dashboard, Incoming Requests, Active Orders, Services, Availability, Earnings, Profile |
| Admin | Approves providers, sets fees, handles disputes, audits | Overview, Orders, Customers, Providers, Payments, Disputes, Reports, Settings |
| Support staff | Handles assigned complaints and disputes with limited access | Assigned tickets, messages |

The core loop, end to end:

1. Customer builds an order and sees a full price breakdown.
2. Backend validates the order and searches for eligible providers.
3. Providers receive the request; the first valid acceptance wins.
4. Provider collects, processes and delivers; each step updates the status timeline.
5. Payment is verified server-side, commission is calculated, and the order completes.
6. Customer reviews the provider; earnings and payouts are recorded separately.

## Customer workflow

A guest can browse freely; login is required only at the moment of placing an order.

1. **Land and browse.** Landing page explains how it works and shows verified providers only when real ones exist. If none are available, it says so plainly.
2. **Register or log in** with email or phone, when they tap Book.
3. **Set addresses.** Enter pickup and delivery addresses, or pick a saved one.
4. **Choose services.** Washing, ironing, dry cleaning, shoe cleaning and others, with quantity or weight and optional add-ons.
5. **Pick a time.** Immediate pickup or a scheduled slot.
6. **Review the price breakdown.** Services subtotal, add-ons, pickup and delivery fees, discounts, taxes, total. Totals are computed on the backend, never trusted from the browser.
7. **Pay or choose cash on delivery** where permitted. Online payment counts as paid only after server-side verification.
8. **Wait for a match.** The order shows "Searching for laundry provider" with a live status.
9. **Track.** Provider profile and contact appear after acceptance; the status timeline updates as each step happens.
10. **Receive and confirm delivery,** using an optional delivery PIN.
11. **Review and reorder.** Rate the provider, view the receipt, or reorder with one tap.

At any point the customer can contact support or report missing or damaged clothing, which opens a dispute.

## Provider workflow

A provider cannot receive any request until an admin approves them, and cannot be matched for a service or area they have not set up.

**Onboarding**

1. Register the business: name, logo, photos, address, contact details.
2. Upload identity and business verification documents.
3. Set services and prices (per item, per kg, per package or bundle), minimum order value, turnaround times and restrictions.
4. Set service radius or supported neighbourhoods, opening hours and pickup availability.
5. Submit for review. Status stays "pending" until an admin approves, rejects or asks for more documents.

**Daily operation**

1. Go **online**. Only online, approved, in-hours providers get requests.
2. A new request arrives with a real-time notification, a countdown (configurable, for example 60 seconds) and estimated earnings. The customer's full address stays hidden until acceptance.
3. **Accept or reject.** If another provider accepted first, the request closes with a clear message.
4. **Confirm pickup.** Contact the customer if needed, verify the address, count the items, record special instructions and visible damage, upload collection evidence, and mark "Clothes collected".
5. **Process.** Update status through received, washing, drying, ironing, quality inspection and ready for delivery.
6. **Return.** Agree a delivery window, mark "Out for delivery", hand over, and collect the customer's PIN or confirmation to mark "Delivered".
7. **Get paid.** Earnings show as pending until payment and payout are actually confirmed, never earlier.

The provider handles both pickup and return delivery; no separate rider exists in the first release.

## Matching workflow

```mermaid
flowchart TD
    A["1 Validate order<br/>pickup address and selected services are checked"] --> B["2 Filter providers<br/>approved, online, in hours, in area, offers the service"]
    B --> C["3 Rank and send<br/>distance, rating, availability, speed; offer to best match"]
    C --> D{"Provider accepts<br/>before expiry?"}
    D -- yes --> E["Order assigned<br/>first accept wins"]
    D -- "rejected or expired" --> F{"More eligible<br/>providers left?"}
    F -- yes --> G["Offer to next<br/>ranked provider"]
    G --> D
    F -- no --> H["Tell customer<br/>new time or refund if already paid"]
```

Requests go to one ranked provider at a time, each with a configurable response window (for example 60 seconds). Acceptance is a single backend transaction (a Postgres function/RPC or Edge Function using a database transaction) that confirms the order is still open, so two providers can never both win. A provider is never offered an order outside their area or for a service they do not offer. If no real provider is available, the app says so; it never invents availability.

## Order lifecycle

```mermaid
flowchart LR
    subgraph S1["1 Order and match"]
        direction TB
        A1["Pending payment (optional: online payment only)"] --> A2["Searching provider"] --> A3["Provider assigned"]
    end
    subgraph S2["2 Pickup"]
        direction TB
        B1["Pickup scheduled"] --> B2["Provider en route (optional: location tracking only)"] --> B3["Clothes collected"] --> B4["At the laundry"]
    end
    subgraph S3["3 Processing"]
        direction TB
        C1["Washing"] --> C2["Drying"] --> C3["Ironing or other"] --> C4["Quality inspection"] --> C5["Ready for delivery"]
    end
    subgraph S4["4 Return"]
        direction TB
        D1["Out for delivery"] --> D2["Delivered"] --> D3["Completed"]
    end
    A3 --> B1
    B4 --> C1
    C5 --> D1

    subgraph EX["Exceptions: reachable from the steps above where the rules allow"]
        direction LR
        X1["Cancelled"] --> X3["Refund pending"]
        X2["Disputed"] --> X3
        X3 --> X4["Refunded"]
    end
```

The backend rejects any status change that is not an allowed next step. Every change stores a server timestamp and who made it (customer, provider, admin or system) in the status history. The customer sees this as a simple progress timeline, and each change triggers its notification.

## Payment, commission and payout workflow

Money is tracked in separate records, and nothing is called "paid" until the gateway or a payout has confirmed it.

1. **Quote.** The backend computes subtotal, fees, discounts, taxes and commission from the provider's configured prices. Client-submitted totals are ignored.
2. **Payment intent.** For online payment, the backend creates a gateway transaction (Paystack, subject to account approval) with a unique idempotency key per order.
3. **Customer pays** on the gateway page. Returning to a success page changes nothing.
4. **Webhook.** A signature-verified webhook (handled by a Supabase Edge Function or secure backend endpoint), or a server-side verify call, marks the payment successful. A repeated webhook for the same reference is ignored.
5. **Order proceeds** to provider search only after payment is verified (cash on delivery skips to search and is settled at handover).
6. **Completion.** When the order completes, the backend writes the commission and the provider earning.
7. **Payout.** Admin or a scheduled job pays the provider; the payout record moves from pending to paid only on confirmation.
8. **Refund.** If no provider accepts, or a dispute is upheld, a refund record is created and the status moves to refund pending, then refunded.

| Record | Created when | Becomes final when |
| --- | --- | --- |
| Payment | Gateway transaction starts | Webhook or server verify confirms |
| Commission | Order completes | Order completes with no open dispute |
| Provider earning | Order completes | Payout confirmed |
| Refund | No match, cancellation or dispute outcome | Gateway confirms refund |
| Payout | Admin or job initiates | Transfer confirmed |

Example only, not a fixed price: a ₦5,000 commissionable subtotal at 20% gives ₦1,000 commission and ₦4,000 provider share. The rate is set in platform settings.

Without gateway credentials, the app runs in a clearly labelled test mode and never simulates real successful transactions.

## Admin and support workflow

Permissions are enforced by the backend and Postgres Row Level Security (RLS) policies; hiding a button is never the control. Every sensitive admin action writes an audit log entry.

| Workflow | Steps | Who |
| --- | --- | --- |
| Provider approval | Provider submits documents, then admin reviews them, then approves, rejects with reason, or requests more; later can suspend or reactivate | Admin |
| Platform settings | Set commission, fees, minimum order, cancellation rules, request expiry window, cities and service areas, categories, promotions | Admin |
| Monitoring | Watch live orders, provider response times, cancellations, revenue and refunds | Admin |
| Complaints and disputes | Customer or provider opens a ticket, then it is assigned to support staff, who message both sides, then resolve or escalate; refund or provider penalty needs admin approval | Support, then Admin |
| Damaged or missing clothing | Report with details and evidence from collection records, then dispute opens and the order status becomes Disputed, then outcome and refund if upheld | Support, Admin |
| Fraud control | Suspend an account; the backend blocks its logins and new requests immediately | Admin |
| Announcements | Send notifications to customers, providers or both | Admin |

Support staff see only tickets assigned to them and the orders linked to those tickets. They cannot change settings, commissions or payouts.

## Security controls

Security is enforced on the server and in Postgres RLS policies, never in the browser. Every row below is built in Phase 1, except the payment webhook checks, which arrive with Paystack in Phase 2.

| Control | Protects against | How it is built |
| --- | --- | --- |
| Secret keys stay server-side | Stolen payment or SMS keys | Paystack secret key, webhook secret and SMS or WhatsApp keys live in server-side secrets (Supabase Edge Function secrets or the backend host's secret store). They never appear in frontend code, VITE_ variables or Git. The browser holds only the Supabase project URL and anon key, and the Paystack public key. Use separate dev and production Supabase projects, rotate any key that leaks, and turn on secret scanning in the Git repository. |
| Restricted API keys and server-only access | Strangers calling your backend from their own sites or scripts | The Supabase anon key is public by design, so rely on RLS (not key secrecy) for data access. Restrict allowed web origins/CORS where applicable, protect sensitive operations behind Edge Functions or server endpoints that use the service_role key, and keep the service_role key server-side only. |
| Rate limiting | Password guessing, OTP and SMS abuse, order spam, scraping | Supabase Auth applies its own auth/OTP throttling. RLS cannot count requests, so limited actions go through Edge Functions or database RPCs with per-user, per-phone and per-IP counters. Example limits: 5 orders an hour per customer, 5 OTP sends an hour per phone, 10 failed logins then a temporary lock. Store the limits in platformSettings so they can change without a release, and add an edge firewall (Cloudflare or Vercel) for public pages. |
| Users cannot see each other's data | Leaks between customers and between providers | RLS is enabled on every table and denies by default. A customer reads only rows where customerId matches `auth.uid()`; a provider reads only orders assigned to them. No client can list all user/profile rows. Admin and support access comes from trusted role claims and assigned tickets only. |
| Addresses and phone numbers hidden until needed | Providers collecting customer contacts | The exact address and phone number sit in a private table or protected columns that the provider can read only after accepting the order (enforced by RLS/policy checks), and access can close again once the order completes or is cancelled. Incoming requests show an area and distance, not a full address. Contact goes through in-app messaging. |
| Roles cannot be self-assigned | A user making themselves admin | Roles (customer, provider, admin, support) are set only by a trusted server-side function using the service_role key (for example, stored in a `profiles`/`user_roles` table and/or in `auth.users` app metadata). RLS/policies block clients from writing role, status or suspension fields. |
| Only the server writes money and status | Tampered prices, fake "paid" status, skipped steps | Clients cannot write to payments, commissions, payouts, refunds, orderStatusHistory or adminAuditLogs. Edge Functions/database functions compute totals, validate every status change, and run provider acceptance as one transaction. |
| Payment webhook safety | Fake payment confirmations and double charges | Check Paystack's signature header (HMAC-SHA512 with the secret key) on every webhook, confirm the transaction with Paystack from the server, and store each payment reference once so repeats are ignored. Card details are never stored: payment happens on Paystack's hosted page. |
| Identity documents stay private | Leaked ID and business documents | The Supabase Storage bucket is private. Only the owning provider and admins can read a file, and admins open it through a short-lived signed URL. Limit file types and sizes, and delete files after the retention period you decide on. |
| Strong sign-in and instant suspension | Account takeover | Verify email or phone, enforce password rules, and require multi-factor sign-in for admin and support accounts. Suspending an account disables/blocks it and revokes its sessions straight away (server-side). |
| Browser hardening | Script injection, clickjacking, insecure connections | HTTPS only. Set security headers on Vercel (Content-Security-Policy, X-Frame-Options, Referrer-Policy). Edge Functions accept requests only from your own domains where applicable. User-entered text is shown as plain text, never as HTML. |
| Audit trail and alerts | Silent abuse by insiders or attackers | Every sensitive admin action writes an audit entry that clients cannot edit or delete. Use Supabase logs/monitoring (and external alerting where needed) for failed-login spikes, webhook failures and unusual order volume. Billing budget alerts stop abuse from running up a surprise bill. |
| Backups and least privilege | Data loss, over-powerful service accounts | Turn on scheduled database backups and point-in-time recovery (as available on your Supabase plan). Give each Edge Function/service key only the permissions it needs; use the service_role key only on the server. |
| Privacy and consent | Legal exposure, misuse of personal data | Ask for location only with the user's consent, collect only the fields the app needs, publish a privacy policy and set retention periods. The Nigeria Data Protection Act 2023 covers personal data of people in Nigeria, so have a lawyer check the obligations. |

Each row gets an RLS/policy test in a local test environment before launch, for example: customer B cannot read customer A's order, and a client write to payments is refused.

## Notifications by event

Every notification is created by a backend event (a database trigger/function or Edge Function reacting to a status change), stored in the notifications table, and shown in-app. Email, SMS, WhatsApp or push are added only where configured. The UI never claims a notification was sent unless it was.

| Event | Customer | Provider |
| --- | --- | --- |
| Order placed | Confirmation | New request (to each eligible provider in turn) |
| Request expires or is rejected | Still searching update | Request expired notice |
| Provider accepts | Provider assigned, pickup scheduled | Order added to Active Orders |
| Pickup day | Reminder | Upcoming pickup reminder |
| Clothes collected | Collected | None |
| Processing steps | Washing, drying, ironing, inspection updates | None |
| Ready and out for delivery | Return window and PIN | None |
| Delivered and completed | Delivered, review prompt | Earnings update |
| Payment or refund change | Payment or refund update | Payout update |
| Cancellation or dispute | Cancelled or disputed notice | Same |
| New review | None | New review |

## Build workflow

Build the MVP in this order, so each step has something real to sit on. Stack: React, TypeScript, Vite, Tailwind, Supabase (Auth, Postgres, Realtime, Storage, Edge Functions), Leaflet with OpenStreetMap, Vercel for the frontend.

**Phase 1: working MVP**

1. **Foundation.** Vite and Tailwind project, Supabase setup, environment variables, folder structure, role-based routing.
2. **Auth and roles.** Supabase Auth with email or phone; a role set by a trusted server-side function for customer, provider, admin and support.
3. **Data model and rules.** Tables from the spec, Postgres indexes, strict RLS policies. Write policy tests early.
4. **Provider side.** Registration, document upload (Supabase Storage), services and prices, service areas, availability, online toggle.
5. **Admin approval.** Provider review queue, approve, reject, suspend, plus audit logging.
6. **Customer booking.** Provider discovery (PostGIS/geohash or server-side search), address book, service selection, server-calculated price breakdown, order creation.
7. **Matching.** Edge Function/database function dispatches requests, transactional acceptance, expiry and fallback.
8. **Order lifecycle.** State machine with validated transitions and status history, provider status updates, customer timeline.
9. **Commission and notifications.** Commission calculation on completion, in-app notifications from backend events.
10. **Admin controls.** Orders, customers, providers, settings, reports.

**Phase 2:** Paystack payments with verified webhooks, reviews, refunds and disputes, promotions and referrals, better matching, loyalty.

**Phase 3:** Optional rider network, live GPS tracking, provider subscriptions, analytics, more cities, Android app.

Anything needing outside credentials (payment gateway, SMS, WhatsApp) is labelled as prototype or test mode until configured.

## Test scenarios

Each workflow above should pass these before launch.

- [ ] Two providers accept the same request at once: exactly one wins, the other sees it closed.
- [ ] No providers available: customer is told clearly and offered another time or a refund if already paid.
- [ ] Provider outside the customer's service area, or without the requested service, is never sent the request.
- [ ] Payment failure: order stays in pending payment and no provider search starts.
- [ ] Duplicate payment webhook: processed once, no duplicate order or charge.
- [ ] Return to success page without a verified payment: order is not marked paid.
- [ ] Cancellation after acceptance: cancellation rules and refund apply, provider is notified.
- [ ] Unauthorized order access: another customer or provider cannot read the order.
- [ ] Failed pickup or failed delivery: status, reason and next step are recorded.
- [ ] Invalid status jump (for example Pending to Delivered) is rejected by the backend.
- [ ] Tampered price or commission sent from the browser is ignored.
- [ ] Refund workflow: refund pending, then refunded, with a matching record.
- [ ] Dispute workflow: opened, assigned to support, resolved, and logged.
- [ ] Suspended provider or customer cannot log in or receive requests.
- [ ] Support staff cannot reach admin-only settings or payouts.
