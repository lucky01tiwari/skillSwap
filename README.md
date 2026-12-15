# SkillSwap — Peer Skill Exchange & Time-Credit Platform

SkillSwap is a client-side Peer Skill Exchange & Time-Credit Platform built with plain HTML, CSS, and vanilla JavaScript (no build step, persisted in `localStorage`).

## Features
- **Roll Number Banner**: Displays `YOUR_ROLL_NUMBER` prominently on first load across mobile and desktop.
- **Pure-Function Core (`store.js`)**: All business rules (`bookSlot`, `cancelBooking`, `rateBooking`, `completeBooking`, `createOffer`) operate as pure functions on a single state object and always write to an immutable transaction ledger.
- **Derived Wallet Balances**: Every member's balance is strictly derived as `startingCredits (10) + sum(ledger)`, with a visible reconciliation formula in the Wallet view.
- **Skill Marketplace**: Live search by skill title or mentor name, category and level filters, sorting by credit cost or rating, slot picker modal, and "Fully Booked" / "Your Offer" guards.
- **Session Booking Rules**: Enforces insufficient credits, unavailable/past slots, maximum 3 active bookings, overlapping time clashes, and own-offer blocking.
- **My Sessions**: Status badges (`Booked`, `Completed`, `Cancelled`), time-based cancellation refunds (`>= 2 hours` = 100% refund, `< 2 hours` = 50% rounded down via `Math.floor`), and one-time 1–5 star ratings.
- **Mentor Desk**: Validated offer creation with multiple future slots, mentor booking list sorted by start time, and `Mark Completed` credit payouts (`now >= startTime`).
- **Member Switcher & Reset Demo**: Instant switching between 6 demo members with persisted state and a one-click Reset Demo option.

## Project Structure
- `index.html` — Semantic markup, navigation, views, and modals
- `styles.css` — Responsive mobile-first styles with dark mode support
- `store.js` — Pure business logic, seed data generator, and `localStorage` persistence
- `app.js` — UI rendering and event handling

## Running Locally
Serve the folder with any static HTTP server (or open `index.html` directly):

```bash
python3 -m http.server 8080
```
