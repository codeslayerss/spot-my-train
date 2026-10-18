# Spot My Train

*Know where your train is. Know where to walk.*

A real-time rail application built for **Smart India Hackathon 2026**
(theme: *Smart Automation, Software & Citizen-Centric Services*).

Seven-view single-page application: sub-second train telemetry on a national map,
routed walking directions inside the station, multi-agency geofenced SOS dispatch,
ETA-synchronised eCatering, BLE luggage geofencing, a metro planner and a railway
operations command dashboard.

The home page opens on a scroll-controlled film: page scroll drives the video
timeline directly in both directions rather than playing it. See
`src/components/hero/CinematicHero.jsx`.

---

## Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite 5 |
| Styling | Tailwind CSS 3 |
| Motion | Framer Motion, GSAP ScrollTrigger |
| Map | MapLibre GL 4 with Esri and CARTO basemaps (keyless) |
| Backend | Node.js + Express 5 |
| Database | SQLite (better-sqlite3) |
| Validation | zod, server-side on every write |
| Auth | Signed JWT sessions, bcrypt-hashed operator passwords |
| Icons | Lucide React |
| Deploy | Frontend: static build. API + database: any Node host. |

## Running locally

```bash
npm install
npm run dev        # API on :4000 and the site on :5173, together
npm run test:api   # 47 end-to-end API checks against a running server
npm run build      # -> dist/
```

`npm run dev` starts both processes. The Vite dev server proxies `/api` to the
API, so the frontend calls a same-origin `/api` in development exactly as it
would behind a single host in production.

On first boot the API creates `server/data/yatra.db`, seeds the reference tables
from `src/lib/data.js`, and seeds one operator account. Both the database file
and the generated signing secret are gitignored.

### Operator sign-in

The Ops Command page has an **Operator sign-in** control on the incident desk.
The seeded demo account is `control@yatra.local` / `yatra-control-2026`; set
`OPERATOR_EMAIL` and `OPERATOR_PASSWORD` in `.env` to change it. Listing and
updating incidents require this account: a passenger session gets a `403` from
the server, not a hidden button.

## Architecture

```
Passenger browser
   |
   +- React 18 SPA . 8 views . Tailwind . Framer Motion
   |     . telemetry engine (in-browser physics + Kalman + snap-match, 10 Hz)
   |     . metro engine (graph + Dijkstra + fares)
   |
   v  fetch /api/*   (same origin; Vite proxies it in development)
Express API  (server/index.js)
   |   zod validation . JWT session check . role check . rate limit
   v
SQLite  (server/data/yatra.db)
   |   users . stations . trains . train_routes . response_nodes
   |   vendors . vendor_items . bookings . passengers
   |   sos_incidents . sos_dispatch . sos_responders . orders . order_items
   v
Express response -> React state -> UI
```

### What goes through the backend

| Flow | Route | What is stored |
|---|---|---|
| Boot | `GET /api/reference` | Stations, trains with routes, vendors with menus, help points, read from the database and hydrated into the app before the telemetry engine seeds |
| Session | `POST /api/auth/session` | An anonymous `users` row; the device gets a signed token so it only ever sees its own records |
| Operator | `POST /api/auth/login` | bcrypt compare against `users.password_hash`, then a signed operator token |
| PNR | `GET /api/bookings/:pnr` | A `bookings` row plus its `passengers`; the same PNR returns the same stored record |
| Cancel | `DELETE /api/bookings/:pnr` | One transaction: the booking and every linked order are cancelled together |
| Order | `POST /api/orders` | An `orders` row plus `order_items`; **prices come from the database**, never from the request body |
| Order state | `PATCH /api/orders/:id` | Each kitchen and delivery transition is written, so a refresh restores the real state |
| SOS | `POST /api/sos` | An `sos_incidents` row, the six nearest help points ranked by Haversine against `response_nodes`, and the dispatch plan as `sos_dispatch` rows |
| SOS read | `GET /api/sos/:id` | The passenger page polls its own incident; the trace shown is read back from the database |
| Control desk | `GET /api/sos`, `PATCH /api/sos/:id` | Operator only: list every incident, mark it acknowledged or resolved |

### If the API is unreachable

Every call has a timeout and returns a result object rather than throwing. On a
failed boot the app hydrates from the bundled copy of the same reference data,
the footer reads **"Offline - bundled data"**, and the site stays fully usable;
only the flows that need to persist something report that they could not.
Verified by blocking every `/api/` request: all eight pages still render.

### Security

- No secret is in the frontend bundle. The signing secret, operator password and
  database path are server-side environment variables (`.env.example`).
- Every write is validated with zod before it reaches SQL, and every query is a
  prepared statement, so no SQL string is ever built from user input.
- Passenger records are scoped by user id; another device gets `404` or `403`.
- Operator-only routes check the role server-side.
- CORS is restricted to the app's own origins; rate limits are applied per IP.
- A 500 never returns its underlying message or stack to the browser.

### Telemetry engine — `src/lib/telemetry.js`

A single store models the production ingest pipeline end to end:

1. **Physics integration** at display refresh (≈60 fps). Each rake runs a real
   longitudinal model — service acceleration 0.55 m/s², comfort braking 0.45 m/s²,
   braking distance `v²/2a` computed against the next station so the rake decelerates
   to rest exactly at the platform.
2. **Measurement noise** is injected on every published fix (≈40 m under GNSS lock,
   ≈350 m on cell-tower triangulation fallback).
3. **Kalman filtering** (`Kalman1D` in `src/lib/geo.js`) removes the jitter. Filter gain
   and raw-vs-truth residual are surfaced in the UI rather than hidden.
4. **Snap-matching** projects the filtered fix back onto the route polyline via a
   cumulative-distance table (`buildPolyline` / `positionAt`, O(log n)).
5. **Halt detection** — a zero-velocity persistence check between station nodes raises a
   `SIGNAL_HALT` with the exact kilometre marker, trackside landmark, signalling cause
   code and a live clearance countdown. **This is the failure mode legacy station-ping
   trackers silently collapse into "not departed from previous station."**
6. **React publish** is throttled to 10 Hz (`FLUSH_INTERVAL_MS = 100`), holding the
   published `< 1.0 s` telemetry SLA while the WebGL scene reads the store directly at
   display refresh — no React reconciliation inside the render loop.

### Geospatial primitives — `src/lib/geo.js`

Haversine great-circle distance (R = 6371 km), initial bearing, polyline interpolation,
equirectangular projection centred on the Indian landmass, and the scalar Kalman filter.

### SOS dispatch — `src/lib/store.jsx` + `src/pages/SOS.jsx`

A 2-second hold seals the incident payload (PNR, coach, berth, GPS fix, km marker). A
Haversine proximity query ranks every response node — RPF posts, municipal police control
rooms, 108 ambulance hubs, divisional control desks — and the dispatch choreography fans
out in parallel: WebSocket push → priority SMS → VoIP text-to-speech dial-out → WebRTC
audio capsule → family notification, with per-unit acknowledgement tracked live.

### eCatering ETA sync — `src/lib/store.jsx`

Each order subscribes to its rake's telemetry. The kitchen timer fires exactly one prep
window before the *live* ETA, re-derived every second. If accumulated delay exceeds the
threshold, the order transfers to an equivalent FSSAI-certified vendor at the next viable
station. Cancelling the PNR cascades: every linked order is voided and refunded in the
same transaction.

## The seven views

| # | View | What it demonstrates |
|---|---|---|
| 1 | Home | Scroll-controlled cinematic hero (scroll position drives `video.currentTime`), five timed content states, search that routes PNRs, train numbers and train names |
| 2 | Live telemetry map | MapLibre national network, per-frame vector motion, mid-track halt resolution, per-coach crowd density, predicted platforms |
| 3 | PNR & booking | Clipboard auto-paste, deterministic PNR resolution, waitlist confirmation probability, cascading cancellation |
| 4 | eCatering | Order windows against live ETA, FSSAI vendors, kitchen state machine, vendor transfer, seat-side OTP |
| 5 | Emergency SOS | Hold-to-arm trigger, geofenced multi-agency dispatch, encrypted payload, live dispatch trace |
| 6 | Station map | Walking navigation inside the station: Dijkstra over a per-station layout graph, drawn route with distance and walking time, BLE luggage geofence, last-mile transit |
| 7 | Ops command | Rake register, signalling incident triage, terminal congestion forecast, live event stream, platform health |

## Honest notes

- **Bookings, food orders and SOS incidents are real records.** They are created
  by the API, stored in SQLite, and survive a page refresh and a server restart.
- **Train movement is still simulated in the browser.** Real train numbers,
  names, routes, speeds and running days come from the database; the motion
  between stations is a physics model, not a live Indian Railways feed. No
  official railway system is contacted.
- **The SOS dispatch is an internal workflow.** The incident is genuinely
  recorded and a signed-in operator genuinely sees and updates it. No message is
  sent to Railway Protection Force, the police, or any ambulance service; that
  needs an agreement with those bodies.
- **PNRs are demonstration data.** Any ten digits resolve deterministically to a
  ticket, which is then stored. There is no reservation system behind it, and
  the page says so on screen.
- The simulation clock runs at **x6** (`TIME_SCALE` in `src/lib/telemetry.js`) so
  rake motion is visible during a demo. Speeds, accelerations and braking curves
  are real railway values; only the clock is compressed.
- Station coordinates are approximate WGS-84 positions of the real stations.
- **Station plans are simplified drawings, not survey data.** Platform count,
  island grouping, entrance sides and foot-over-bridge positions are faithful;
  the metre grid behind them is a schematic. Every figure the interface prints
  is therefore written "about". The distance, the walking time and the drawn
  line all come from one shortest-path result, so they cannot disagree with
  each other. Adding a station is a data file — see `src/lib/stations/layouts.js`.
- Luggage tags and the ride-booking panel are demonstration data. No Bluetooth
  device is read.

## Deployment

The frontend is a static build and the API is a Node process; they can be
deployed together behind one host, or separately.

```bash
npm run build                 # -> dist/  (static frontend)
node server/index.js          # API + SQLite
```

- **Single host** - serve `dist/` and reverse-proxy `/api` to the Node process.
  No frontend configuration is needed; it already calls a same-origin `/api`.
- **Split** - deploy `dist/` as a static site and the API to any Node host with a
  persistent disk (SQLite is a file). Set `VITE_API_URL` at build time and add
  the site's origin to `CORS_ORIGINS` on the API.

`vercel.json` pins the Vite framework preset, rewrites all routes to
`index.html` for the SPA and sets immutable caching on hashed assets.

Before any public deployment, set `JWT_SECRET` and `OPERATOR_PASSWORD`; see
`.env.example`.
