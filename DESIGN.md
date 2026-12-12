# Ebba Tickets: design direction

This file is the design contract. Any colour, font, size, radius or shadow that is not here is a defect. Tokens live in `app/globals.css`.

## References (principles taken, not copied)
| Reference | Take | Leave |
| --- | --- | --- |
| Vibra (K&Z Design, Dribbble) | Night surfaces, warm orange accent, condensed poster type, real crowd photography | Hooded-figure smoke hero, slogan copy ("pulse with energy") |
| RetailWerk organiser dashboard (Dribbble) | Black KPI tile beside light tiles, poster numerals for headline numbers | Rainbow stacked bars |
| Gridiron (Shakuro, Dribbble) | Editorial black/white sections with one hot accent, condensed caps headlines | Sports-score density |
| Kosi / Eventix (Dribbble) | Event cards that lead with a photo, then name, date, venue | Dark-only dashboard |
| DICE | The ticket as the hero object; anti-touting story told plainly | All-caps body text |
| Luma | Calm light surfaces for the working parts of the page | Pastel gradients |

## Signature move
**The live ticket.** The "At the gate" section shows a sample ticket whose QR code really regenerates every 30 seconds, with a draining progress bar, on an always-night panel. Beside it are the two gate scanner results it produces: an orange "Valid / Let them in" band (signal, black text) and an inverted ink band "Not valid / Ask for the live ticket" (white in dark, black in light). No red or green: the icon and word carry the meaning, each with a header band and detail rows (holder, ticket, reason, next step). It proves the core claim instead of describing it. The hero stays text plus crowd photo. The ticket is the only place that uses the stub shape (perforation notches), the larger radius and the raised shadow.

Supporting it: **poster typography**. Section and hero headlines are set in Big Shoulders, uppercase, very large. This is the deliberate exception to the "no all-caps headings" rule, chosen because gig posters are the category's visual language (Vibra, Gridiron, DICE). It is used only for headlines and big numbers, never for labels, buttons or paragraphs.

Everything else stays restrained: one hue (orange), flat surfaces, hairline borders, no gradients except photo scrims.

## Palette
Two surface modes on the marketing site: **night** (hero, event types incl. football and basketball, gate, closing CTA, footer) and **day** (guests, organizers, pricing, FAQ). The dashboard is day only. Day neutrals are true greys on pure white paper: no cream, no beige. Black ink does the heavy lifting; orange is a fill, never thin text on white.

| Token | Hex | Use |
| --- | --- | --- |
| `--n-0` | `#FFFFFF` | Cards, inputs |
| `--n-25` | `#FAFAFA` | Day page background (alternate bands) |
| `--n-50` | `#F2F2F2` | Muted fills, hover |
| `--n-100` | `#E5E5E5` | Borders |
| `--n-200` | `#D4D4D4` | Strong borders, input borders |
| `--n-400` | `#8F8F8F` | Disabled icons only (not text) |
| `--n-500` | `#5E5E5E` | Secondary text (6.4:1 on white) |
| `--n-700` | `#333333` | Body text on marketing |
| `--n-900` | `#0A0A0A` | Headings, primary text, sold-out bars |
| `--ink-950` | `#1A1C22` | Night background (deep slate, lifted from near-black so photos and cards keep depth) |
| `--ink-900` | `#24272F` | Night raised surface |
| `--ink-800` | `#323640` | Night borders, hover |
| `--ink-700` | `#4A4F5C` | Night strong borders |
| `--ink-300` | `#B8BCC6` | Night secondary text (8.9:1 on ink-950) |
| `--ink-50` | `#F5F6F8` | Night primary text |
| `--brand` | `#0A0A0A` | Primary actions and active nav on day surfaces (black fill, white text) |
| `--brand-hover` | `#2B2B2B` | Hover/pressed |
| `--brand-tint` | `#FFE8DC` | "On sale" badge background |
| `--signal` | `#FF6B2C` | The one accent, in both themes: signal buttons, progress bars, ticket code progress bar, eyebrow markers, focus ring. Always a fill or mark; text on it is `--on-signal` |
| `--on-signal` | `#0A0A0A` | Text and icons on signal fills (7.2:1) |
| `--success` | `#17803A` | "Valid" scan state, positive deltas |
| `--warning` | `#8F5E00` | Pending payments |
| `--danger` | `#B42318` | Errors, destructive actions |

**Light theme**: visitors switch with the sun/moon toggle in the marketing nav (`components/theme-toggle.jsx`); `?theme=light|dark` also works. Dark is the default; the choice is remembered in `localStorage` as `ebba-theme` and applied before paint by an inline script in `app/layout.js`. `<html data-theme="light">` remaps the ink tokens to white paper and black ink (ink-950 → #FFFFFF, ink-900 → #F2F2F2, ink-800 → #E5E5E5, ink-700 → #D4D4D4, ink-300 → #5E5E5E, ink-50 → #0A0A0A). Signal stays the same hot orange in both themes. The light theme was reworked to avoid the generic AI look of cream paper, a terracotta accent and a neutral grotesk; reference: Gridiron and the RetailWerk sales dashboard (white, black, one loud fill). The hero photo moves from full-bleed into a rounded panel beside the headline (`light:` variant). The closing call to action keeps night values in both concepts (`.night` class). Photo tile captions are always white on a dark scrim.

Rules: orange only on actions, live states and markers. Section eyebrows are black text with a 10px orange square, never orange text. Never as a page background. Meaning is never conveyed by colour alone (always paired with an icon or word).

## Typography
- **Big Shoulders** (display, weight 800, uppercase via the `poster` utility). A condensed gothic in the tradition of gig and sports posters: very large sizes stay readable and fit long event names. Tracking 0.
- **Archivo** (body and UI). A grotesk from sports and editorial media with sturdy, slightly squared shapes. It pairs with the poster face without the neutral SaaS feel of Inter or Plex Sans, and stays legible at 15px on low-DPI Android screens.
- **IBM Plex Mono** (ticket codes, countdowns, amounts in tables). Tabular figures, reads as "a code you can check".

Scale: `13 / 15 / 17 / 20 / 28` for text and UI, plus two poster sizes for marketing headlines: `display clamp(44px, 6.5vw, 76px)` (section heads) and `poster clamp(60px, 10.5vw, 136px)` (hero and closing CTA only). Poster-face fixed sizes for tiles and figures: 30, 36, 40, 44px. Dashboard page titles use the poster face at 36px.
Body 17px on marketing, 15px in the dashboard. Line-height 1.55 body, 0.88–0.95 poster. Headings use `text-wrap: balance`, paragraphs `text-wrap: pretty`. Sentence case everywhere.

## Spacing & layout
- 4px base: 4, 8, 12, 16, 24, 32, 48, 64, 96.
- Marketing max width 1120px; reading width 62ch. Sections separated by 96px desktop / 64px mobile, with varied rhythm (hero is not the same height as other sections).
- Dashboard: 240px sidebar ≥1024px; below that a top bar and bottom tab bar (4 items, 56px tall plus safe-area inset). Content max width 1040px, 24px gutters.

## Shape & depth
- Radius: `--r-sm 6px` (inputs, buttons), `--r-md 10px` (cards, panels, photo tiles), `--r-lg 16px` (ticket, product illustrations).
- Border: 1px `--n-100`. Inputs use `--n-200`.
- Shadows: `--sh-1` (cards that float over content: menus, popovers), `--sh-2` (the ticket only). Cards on the page are flat with a border, no shadow.

## Icons
Lucide only (`lucide-react`), `strokeWidth={1.75}`, 18px in UI and 20px in navigation, `currentColor`. `react-icons` is not used. Icons sit beside a text label; icon-only buttons need `aria-label`.

## Imagery
- **Photography**: real crowd and venue photos from Unsplash (free licence), self-hosted in `public/images/` as WebP. Warm, low-key light only (amber, red, white); no purple, blue or neon-green grades. Always under an ink scrim so text keeps AA contrast. Replace with Ugandan event photos (with permission) as soon as organizers supply them.
- **Product UI**: the live ticket, the mobile money prompt, the gate scan results and the organizer sales panel are drawn as real UI, labelled "Sample ticket" / "Sample data".
- **Logo**: the backpack bear on a transparent background (traced from the supplied stencil), no container. It takes the text colour: white on night surfaces, ink on day surfaces. Files: `public/brand/logo.svg` (ink) and `logo-white.svg`, 512px PNGs of both, `app/icon.svg` (switches to white in dark browser tabs), `app/favicon.ico` (16/32/48/64px) and `app/apple-icon.png` (ink bear on white, because iOS fills transparent icons with black). In the UI it sits at 36px beside the wordmark, drawn with the `bear-mark` utility.

## Motion
Personality: quick and precise. Durations `--dur-fast 150ms`, `--dur-base 220ms`; easing `--ease-out cubic-bezier(.2,.8,.2,1)`.
Only moving things: the ticket code progress bar (scaleX) and the QR swap (a 220ms cross-fade), button press states, the mobile menu, and a 3% photo zoom on event-type tiles on hover (300ms). No scroll reveals. Everything respects `prefers-reduced-motion` (countdown still updates, without transitions).

## Voice & copy
- Plain, concrete, local. "Pay with MTN or Airtel" not "seamless payments".
- Amounts: `UGX 50,000`. Dates: `Fri 14 Mar · 8:00 pm`.
- Banned: seamless, elevate, unlock, supercharge, revolutionize, effortless, cutting-edge, world-class, next-generation, game-changer, "the future of", "trusted by N+" without a source.
- UI labels in sentence case. Buttons say what happens: "Create event", "Save changes", "Buy tickets".

## Component rules
- Buttons: `primary` (black fill, white text), `secondary` (white, n-200 border), `ghost`, `destructive`; on night surfaces `signal` (signal fill, on-signal text, in both themes) and `outline-night`. Height 44px on marketing and mobile, 36px in dashboard desktop. Visible focus ring: 2px signal, 2px offset.
- Every data view has empty, loading (skeleton), error and populated states.
- Destructive actions are separated from save and need confirmation.

## Public event page (`/e/[slug]`)
- Guest-facing, follows the visitor's theme (dark by default), same tokens as the marketing site.
- Order on mobile: status line, poster-face event name, date and venue, Add to calendar / Share, **tickets**, then About and Good to know. On desktop the tickets card is a sticky right column.
- Ticket rows: name, price in mono ("Free" at 0), stock hint "Only N left" (orange square marker) when 10% or fewer remain, or 5 or fewer for small ticket types, "Sold out" with no stepper. Steppers are 44px, capped at 10 per type and at what is left.
- States: tickets on sale, sold out, event ended (prices only), not available (unknown or unpublished link), load error with retry.
- Links never change after creation: slugs are generated from the name plus 5 random characters.

## Tickets and the gate scanner

- **Guest ticket (`/t/[token]`)**: private link (noindex, no referrer). The QR code and the 7-character code change every 30 seconds, so a screenshot or forwarded photo stops working. The phone's clock is corrected against `server_now`. Once checked in, a banner says when.
- **Guest list** (event page in the dashboard): add a name and pick a ticket type to make a free ticket, then share the link by copying it or through WhatsApp.
- **Gate scanner (`/scan/[id]`)**: full screen, always dark, organizer only.
  - **Colours**: orange (signal) means *let them in*. Every other result is a light ink screen. No red or green.
  - **Results**: valid dismisses itself after 2.5 s. Already in, expired, wrong event, not recognised and couldn't check all stay on screen until "Scan next" is tapped, and each says what to do next.
  - **Repeat scans**: a ticket held under the camera is only checked once. It is ignored until it has been out of view for 6 s.
  - **Typed codes**: work when there is no camera, it is blocked, or a QR code won't scan. The header shows "N / M checked in".

## Check-in view (event page)

- Headline count "131 / 248 checked in", with how many are still to arrive and the time of the last check-in. Orange progress bar.
- **Arrivals chart**: one series, orange bars, rounded 4px tops and 2px gaps.
  - Slot size is the smallest of 5, 10, 15, 30, 60 or 120 minutes that keeps it under 24 bars. It always shows at least 12 slots.
  - Only the busiest bar has a number on it. Hovering a bar shows its time range and count.
  - Orange is 2.84:1 against white, under the 3:1 target. The busiest-bar label, the tooltip and "View arrivals as a table" make up for it, so keep all three.
  - Phones show only the first and last time labels.
- **By ticket type**: thin ink bars, shown only when more than one type has tickets.
- **Live refresh**: from 3 h before the start to 12 h after, the page refreshes every 20 s while the tab is visible. It says so in a caption; there is no pulsing dot.
- **Guest list**: All / Checked in / Not yet filter with counts. A name search appears once there are more than 6 guests.

## Gate staff links (`/g/[token]`)

- One scanner link per helper, labelled with who it's for ("Main gate – Moses"). It uses the same full-screen scanner as the organizer, but with no close button, and the helper's label shows under the event name.
- A link only checks in tickets for its own event and can't see the guest list. It stops working when switched off, or 2 days after the event starts. A link that no longer works shows a plain dark page asking the helper to get a new link.
- Every check-in records who let the guest in. The "Already in" screen says who, guest rows end in "· by Main gate – Moses" (or "by you"), and the check-in panel adds a "By gate" breakdown once more than one person has scanned.
- Switching a link off needs a confirmation that replaces the row's buttons. A switched-off link can't be switched back on; make a new one instead.
- The header count refreshes every 20 s, so it includes the other gates.

## Checkout and orders (`/e/[slug]/checkout`, `/o/[token]`)

- Checkout asks only for a name (printed on the tickets) and a Ugandan mobile number (MTN or Airtel, `+2567XXXXXXXX`). The order summary stays visible beside the form on desktop and below it on mobile. Errors appear next to the form, keep what was typed, and move focus to the field to fix.
- Choosing tickets holds them for 15 minutes. A pending order shows a countdown; when it reaches zero the tickets go back on sale and the page says "Your hold ran out". Nothing is charged for an expired or cancelled order.
- Free tickets are issued straight away, up to 10 per phone number per event.
- **Test mode.** Until mobile money is connected, paid tickets can only be ordered by the event's own organizer, who sees a "Pay UGX X (test)" button and a test-mode banner. Everyone else sees "Paid tickets on sale soon". Test orders say "Test order: no money was charged".
- The order page is the buyer's receipt and the way back to their tickets: "Keep this page", one row per ticket with **Open ticket** and **Send** (WhatsApp), Add to calendar, and the phone number masked.
- A free ticket's badge reads "Free", not "Paid".

## Sales view (event page)

- Three tiles: **Tickets sold** (sold / capacity), **Revenue** (money actually paid) and **Waiting for payment** (tickets held for buyers who are paying now, with how many buyers).
- Test-mode orders take seats, so they count as sold, but never as revenue. When there are any, a note under the tiles says how many test tickets and their value.
- Ticket types show Sold, Held, Remaining and Revenue per type. "Sold out" only when every seat is sold; held seats can still come back. On phones each type is a row with a four-figure strip instead of a wide table.
- **Orders** lists every order, newest first: buyer name, phone (tap to call), what they bought, when, the total and the status. Filters: All, Paid, Waiting, Closed; search by name or phone once there are more than 6. 25 rows at a time.
- Status is an icon plus a word: Paid, Confirmed (free), Test payment, Waiting for payment (with the time the hold ends, in warning colour, the only state that needs attention), Hold ran out, Cancelled.
- Paid orders have **Copy order link**, so the organizer can resend a buyer their tickets.

## Mobile money payments (Flutterwave)

- The buyer's order page offers one action: **Pay UGX X with mobile money** (MTN or Airtel). It opens Flutterwave's hosted checkout, limited to Uganda mobile money, with the buyer's number prefilled and the session capped at the time left on the hold.
- Flutterwave sends the buyer back to `/o/[token]/paid`, which verifies the transaction with Flutterwave before marking the order paid. The webhook at `/api/flutterwave/webhook` records the same payment if the buyer never comes back. Each payment is recorded once, whichever arrives first.
- Coming back without paying shows a short note on the order page: "left before paying" or "didn't go through". "Waiting for your provider to confirm" re-checks the page every 4 seconds for 2 minutes.
- A payment that lands after the hold ran out still gets tickets if seats are free. If the event has sold out, or the order was already paid, the buyer sees "Your payment came too late" or "You paid twice", and the organizer's order list shows **Refund UGX X** in the warning colour. Refunds are made by hand in the Flutterwave dashboard.
- Payments made with test keys (`FLWSECK_TEST…`) are recorded as test payments: they take seats but never count as revenue.
- Paid checkout stays organizer-only until `private.settings.payments_open` is `everyone`. Switch it on only with live keys.

## Overview (`/dashboard`)

- New accounts see only **Get ready to sell**: create an event, add ticket types, publish. Steps tick off as they're done; only the next step has a button. The checklist disappears once all three are done.
- With events: four tiles across all events: **Tickets sold**, **Revenue** (paid money only, "UGX" set small so the figure stays on one line), **Checked in** (with % of tickets sold) and **On sale** (with how many upcoming drafts).
- **Needs your attention** appears only when something does: refunds owed (warning colour, the only coloured item) and upcoming events still in draft. At most 5 rows.
- **Coming up**: the next 5 upcoming events with date, venue, status, sold / capacity, revenue and a thin neutral progress bar (decorative; the figures carry the data). Events without ticket types say so instead of "0 / 0".
- If the check-in count or refunds can't load, the page still shows events and sales.

## Payouts (`/payouts`, `/admin/payouts`)

- Ebba Tickets keeps 5% of each paid ticket (rounded per ticket, stored on the order as `fee_ugx`). Organizers keep the rest.
- Money becomes available 24 hours after the event starts; until then it shows as "On hold". Only paid orders with an applied payment count, kept separate for test and live mode.
- One balance card: the available amount with a small "UGX", the payout number under it, and a single "Pay out" button for the whole balance (minimum UGX 1,000). Below it four figures: Ticket sales, Ebba Tickets fee (5%), On hold, Paid out.
- Payout number: name as registered with the network, a +256 MTN or Airtel number, and the network as two radio cards. Airtel is preselected for 070/074/075 numbers.
- A payout reserves the balance at once (one open payout at a time). History lines read "Requested", "Sending", "Sent" or "Didn't go through. The money is back in your balance."
- Sending is manual by default: admins (env `ADMIN_EMAILS`) see "To send" requests at `/admin/payouts` with copyable number and amount, send them from Flutterwave, then mark each as sent or return it to the balance. `PAYOUTS_MODE=api` sends through the Flutterwave transfers API instead, which needs whitelisted server IPs.

## Mobile money payment limit

- One mobile money payment has a ceiling: Flutterwave's sandbox refuses more than UGX 50,000, and the live limit is set with `MOBILE_MONEY_MAX_UGX` (default UGX 5,000,000).
- Orders above it are stopped before any tickets are held: the ticket picker disables its button ("Over the payment limit") and explains how to split the purchase; the checkout page and the server actions refuse it too.

## Payment screen (order page)

- Buyers pay on our own screen, not Flutterwave's hosted checkout: a "Pay with mobile money" card showing the number on the order ("Use another number" swaps in an MTN or Airtel field), one signal button "Pay UGX …", and the line "You'll get a request on your phone. Approve it with your mobile money PIN."
- The server starts a direct Flutterwave charge (network guessed from the number). If the network sends a prompt, the card turns into "Check your phone" and waits for the confirmation on its own (after 90 seconds it offers to send the request again). If Flutterwave needs a one-time code instead (the sandbox always does), the buyer goes to Flutterwave's code page and comes back to the order page.

## Offline tickets

- Ticket pages (`/t/…`) and paid order pages (`/o/…`) have a "Save to this phone" button (outline, under the ticket or the "Keep this page" note). Once saved it reads "Saved on this phone · This ticket opens even without data, and its code keeps changing", plus "Add to home screen" where the browser offers it (on iPhone: "tap Share, then Add to Home Screen").
- `public/sw.js` stores only pages the buyer saved, plus the build files and logo they need. Online, saved pages load from the network and refresh the copy; offline (or after 5 seconds of no answer) the saved copy opens with a line under the ticket: "Opened without data from this phone…".
- The QR code is computed on the phone, so it keeps changing offline. A saved copy's server time is old, so the clock correction from the last online visit is used instead.
- No downloadable QR image: a fixed picture is what the 30-second code exists to stop.

## Buyer email and My tickets (`/tickets`)

- Checkout asks for name, mobile number and email. Email hint: "We send your tickets here. Use it to find them again under My tickets."
- Buyers never make accounts. `/tickets` asks for the email, sends a 6-digit code (15 minutes, 5 tries, 5 codes an hour), then lists every paid order for it, upcoming first. A signed cookie keeps them in for 30 days; "Sign out" ends it. The answer after "Email me a code" is the same whether or not the email has orders.
- "My tickets" sits in the public header next to the theme toggle.
- The order confirmation email ("Your tickets for {event}", button "Open your tickets") is sent once, after the order is paid, without making the buyer wait. The order page then says "We emailed the link to a•••@gmail.com".
- "Download CSV" (secondary button, right of the order filters) saves the orders the list shows, with the filter and search applied; with a filter or search on it reads "Download CSV (12)". Columns: Ordered at, Buyer, Phone (0772 123 456), Email, Tickets, Items, Total (UGX), Status, Paid at, Refund due (UGX), Order link. Times are Kampala time as 2026-12-13 20:00. File name: {event}-orders[-paid|-waiting|-closed][-search].csv. Buyer-typed text that starts with = + - @ gets a leading apostrophe so spreadsheets don't run it.
- The guest list has the same "Download CSV" button. Columns: Guest, Ticket type, Added at, Checked in (Yes/No), Checked in at, Checked in by, Ticket link. File name: {event}-guest-list[-checked-in|-not-yet][-search].csv.
- Organizers see each buyer's email (a mailto link) after the phone number in an event's orders list, and the order search matches name, phone or email.
- Emails are plain: wordmark, heading, short lines, one dark button, the link written out. No images.
- Email goes through Resend once `RESEND_API_KEY` and `EMAIL_FROM` (e.g. `Ebba Tickets <tickets@remwa.tech>`) are set; `APP_URL` sets the link domain. Until then nothing is sent, and in production `/tickets` says signing in by email is coming soon.
