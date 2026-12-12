# Ebba Tickets: product brief

## What it is
Event ticketing for Uganda. Buyers pay with MTN Mobile Money or Airtel Money and need no account. Each ticket's QR code refreshes every 30 seconds, so a screenshot or forwarded ticket stops working at the gate.

Category: two-sided ticketing (a public marketing site plus an organizer dashboard).

## Users
- **Ticket buyers**: attendees in Kampala and other towns. Mostly on mid-range or low-end Android phones, often on mobile data. They pay by mobile money (USSD PIN prompt), not cards.
  - Core tasks: find the event, pay quickly, show a ticket that works at the gate.
- **Event organizers**: promoters, venues, clubs and conference teams. They use a laptop to set up events and a phone at the gate.
  - Core tasks: create an event and ticket tiers, track sales and payouts, check people in at the gate without fraud.

## Personality
- Is: **dependable, direct, local** (plain words, prices in UGX, mobile money first).
- Is not: **flashy, corporate, crypto/fintech-hype**.

## Pages in scope
| Route | Surface | Playbook type |
| --- | --- | --- |
| `/` | Marketing | Landing page (includes pricing and FAQ) |
| `/sign-in`, `/sign-up` | Product | Auth |
| `/dashboard` | Product | Dashboard / overview (new-account empty state) |
| `/events` | Product | List / table (Supabase `events` + `ticket_types`) |
| `/events/new` | Product | Form |
| `/events/[id]` | Product | Detail page |
| `/payouts` | Product | Balance and payout history |
| `/settings` | Product | Settings (Clerk account profile) |
| `/tickets` | Buyer | My tickets: email code sign-in, then every paid order for that email |

## Pricing
- Ebba Tickets keeps 5% of each paid ticket; free tickets cost nothing. No subscription plans. Guests pay only the ticket price.
- Organizers withdraw to MTN or Airtel mobile money; an event's money is available 24 hours after it starts.

## Constraints
- Next.js 16 App Router, React 19, Tailwind CSS 4, shadcn/ui (new-york), Clerk (auth), Flutterwave (mobile money payments), Supabase (Postgres; Clerk session tokens via third-party auth, RLS per organizer; schema in `supabase/migrations/`).
- Performance budget: low-end Android on a 3G-class connection. Keep client JS small; no 3D or heavy motion libraries.
- Currency: UGX, formatted `UGX 50,000`. Dates: `Fri 14 Mar, 8:00 pm` (en-UG).

## Content rules
- Only claims we can prove. The previous "Trusted by 1000+ event organizers" and the placeholder partner logos were removed until real numbers and real organizer logos (with permission) exist.
- The landing ticket is labelled **Sample ticket**; it is not a real event.

## Things users rely on that must not break
- Clerk sign-in, `UserButton`, protected dashboard routes (`proxy.ts`).
