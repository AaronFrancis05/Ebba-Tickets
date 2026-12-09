# Ebba Tickets: design direction

This file is the design contract. Any colour, font, size, radius or shadow that is not here is a defect. Tokens live in `app/globals.css`.

## References (principles taken, not copied)
| Reference | Take | Leave |
| --- | --- | --- |
| Luma (lu.ma) | Calm light UI, event-first layouts, generous whitespace on public pages | Gradient covers, pastel glow |
| DICE | The ticket as the product's hero object; "no touting" anti-fraud story told plainly | Dark-only, all-caps poster type |
| Quicket / Tix Africa | Local payment methods named up front, prices in local currency | Busy listing grids, banner ads |
| Stripe Dashboard | Quiet sidebar, dense tables, numbers in tabular figures | Multiple accent colours |
| Linear settings | Grouped sections, one primary action per page | Keyboard-only affordances |

## Signature move
**The live ticket.** The landing hero shows a sample ticket whose QR code really regenerates every 30 seconds, with a countdown. It proves the core claim instead of describing it. The ticket is the only place that uses the stub shape (perforation notches), the larger radius and the raised shadow.

Everything else stays restrained: one brand colour, flat surfaces, hairline borders, no gradients, no decorative imagery.

## Palette (light only for now)
Neutrals are a slightly green-tinted grey so the brand colour sits naturally on them.

| Token | Hex | Use |
| --- | --- | --- |
| `--n-0` | `#FFFFFF` | Cards, inputs |
| `--n-25` | `#F7F8F7` | Page background |
| `--n-50` | `#EFF1F0` | Muted fills, hover |
| `--n-100` | `#E3E7E5` | Borders |
| `--n-200` | `#CFD5D2` | Strong borders, input borders |
| `--n-400` | `#87918C` | Disabled icons only (not text) |
| `--n-500` | `#5F6964` | Secondary text (5.6:1 on n-25) |
| `--n-700` | `#353D39` | Body text on marketing |
| `--n-900` | `#151A18` | Headings, primary text |
| `--brand` | `#0B5E52` | Primary actions, active nav, links, live ticket accents (7.4:1 with white) |
| `--brand-hover` | `#084A41` | Hover/pressed |
| `--brand-tint` | `#E6F1EE` | Selected nav background, brand badges |
| `--success` | `#17803A` | "Valid" scan state, positive deltas |
| `--warning` | `#8F5E00` | Pending payments |
| `--danger` | `#B42318` | Errors, rejected scans, destructive actions |

Rules: brand colour only on actions, active states and the ticket. Never as a page background. Meaning is never conveyed by colour alone (always paired with an icon or word).

## Typography
- **Bricolage Grotesque** (display, headings h1–h2). A grotesque with poster character that suits events without looking like a tech startup. Weight 600–700, tracking `-0.02em` max.
- **IBM Plex Sans** (body and UI). Very legible at small sizes on low-DPI Android screens; neutral and businesslike.
- **IBM Plex Mono** (ticket codes, countdowns, amounts in tables). Tabular figures, reads as "a code you can check".

Scale (6 sizes): `13 / 15 / 17 / 20 / 28 / clamp(40px, 6vw, 60px)`.
Body 17px on marketing, 15px in the dashboard. Line-height 1.55 body, 1.1 display. Headings use `text-wrap: balance`, paragraphs `text-wrap: pretty`. Sentence case everywhere.

## Spacing & layout
- 4px base: 4, 8, 12, 16, 24, 32, 48, 64, 96.
- Marketing max width 1120px; reading width 62ch. Sections separated by 96px desktop / 64px mobile, with varied rhythm (hero is not the same height as other sections).
- Dashboard: 240px sidebar ≥1024px; below that a top bar and bottom tab bar (3 items, 56px tall plus safe-area inset). Content max width 1040px, 24px gutters.

## Shape & depth
- Radius: `--r-sm 6px` (inputs, buttons), `--r-md 10px` (cards, panels), `--r-lg 16px` (ticket only).
- Border: 1px `--n-100`. Inputs use `--n-200`.
- Shadows: `--sh-1` (cards that float over content: menus, popovers), `--sh-2` (the ticket only). Cards on the page are flat with a border, no shadow.

## Icons
Lucide only (`lucide-react`), `strokeWidth={1.75}`, 18px in UI and 20px in navigation, `currentColor`. `react-icons` is not used. Icons sit beside a text label; icon-only buttons need `aria-label`.

## Imagery
No stock photography. Show the product: the live ticket, the mobile money prompt and the gate scan result are drawn as real UI. Real event photos may be used on event pages once organizers upload them (fixed 16:9 ratio, `object-cover`).

## Motion
Personality: quick and precise. Durations `--dur-fast 150ms`, `--dur-base 220ms`; easing `--ease-out cubic-bezier(.2,.8,.2,1)`.
Only moving things: the ticket countdown ring and the QR swap (a 220ms cross-fade), button press states, the mobile menu. No scroll reveals. Everything respects `prefers-reduced-motion` (countdown still updates, without transitions).

## Voice & copy
- Plain, concrete, local. "Pay with MTN or Airtel" not "seamless payments".
- Amounts: `UGX 50,000`. Dates: `Fri 14 Mar · 8:00 pm`.
- Banned: seamless, elevate, unlock, supercharge, revolutionize, effortless, cutting-edge, world-class, next-generation, game-changer, "the future of", "trusted by N+" without a source.
- UI labels in sentence case. Buttons say what happens: "Create event", "Save changes", "Buy tickets".

## Component rules
- Buttons: `primary` (brand fill), `secondary` (white, n-200 border), `ghost`, `destructive`. Height 44px on marketing and mobile, 36px in dashboard desktop. Visible focus ring: 2px brand, 2px offset.
- Every data view has empty, loading (skeleton), error and populated states.
- Destructive actions are separated from save and need confirmation.
