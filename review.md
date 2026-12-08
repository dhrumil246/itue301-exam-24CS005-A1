# review.md — SwiftParcel technical and viva guide

Everything below describes code that exists in this repo and was run unless marked **not tested**.

## 1. Project overview

SwiftParcel is a courier web app. Customers register, book parcels and see their status; delivery agents have a separate panel; hub data is cached; a booking triggers a background "SMS". Stack: React 19 + Vite, Express 5, MongoDB via Mongoose 9, `jsonwebtoken`, `bcrypt`, `node-cache`, Node `EventEmitter`.

### Requirement checklist (from the question paper)

| # | Requirement | Where | Status |
|---|---|---|---|
| **Task 1** | Pages: Login, BookParcel, MyParcels, AgentPanel; ParcelCard, NavBar, ProtectedRoute in `/components` and `/pages` | `frontend/src/pages/*`, `frontend/src/components/*` | Done |
| | ParcelCard props (6 + `onCancel`), status pill from colour-map object, EXPRESS tag only if express, Cancel only if booked, calls `onCancel(trackingId)` | `components/ParcelCard.jsx` | Done, UI-tested |
| | Routes `/`, `/book`, `/my-parcels`, `/agent`; NavBar uses `Link` | `App.jsx`, `components/NavBar.jsx` | Done |
| | AuthContext `{customer, token, role}` + `login()`/`logout()`; ProtectedRoute redirects tokenless users to `/` | `context/AuthContext.jsx`, `components/ProtectedRoute.jsx` | Done, UI-tested |
| | BookParcel controlled form; live "Estimated charge" derived during render (no extra state) | `pages/BookParcelPage.jsx` (`const estimate = ...`) | Done, UI-tested (2.5 kg express → ₹150) |
| **Task 2** | MyParcels: `GET /parcels/my` in `useEffect`, Bearer token, states `parcels/loading/error`, loading indicator, exact error text, ParcelCard per parcel, 401 → `logout()` + redirect `/` | `pages/MyParcelsPage.jsx` | Done, UI-tested (401 via corrupted token) |
| | Status filter without re-fetch | `MyParcelsPage.jsx` (`parcels.filter` at render) | Done; 0 extra API calls observed |
| | Cancel → `PATCH /parcels/:id/cancel`, update state from response | `MyParcelsPage.jsx` `handleCancel` | Done, UI-tested |
| | Book → `POST /parcels`, show returned trackingId | `BookParcelPage.jsx` | Done, UI-tested |
| | AgentPanel via `React.lazy` + `Suspense` fallback "Loading agent tools…"; non-agent → `/my-parcels` | `App.jsx`, `ProtectedRoute role="agent"` | Done, UI-tested |
| | Bundle before/after table | `README.md` | Done (measured) |
| | Screenshots of build chunk + Network tab on Slow 3G | — | Taken by the student for the PDF report (not stored in the repo) |
| **Task 3** | 8 endpoints under `/api/v1/` | `backend/routes/*`, `controllers/*` | Done, 44 smoke checks |
| | `requestLogger`, `authGuard`, `authorize`, `validateParcel`, each in its own file | `backend/middleware/*` | Done |
| | 404 handler + global error handler (JSON, no stack) registered last | `middleware/errorHandler.js`, `server.js` | Done |
| | Never return password hash | `authController.publicCustomer`, `select: false` | Done, tested |
| | Richardson level in README | `README.md` | Done |
| **Task 4** | 3 schemas with `timestamps`, validation (required/unique/enum/min/max/match) | `backend/models/*` | Done |
| | Compound index `{customerId:1, createdAt:-1}` | `models/Parcel.js` | Declared in schema (Mongoose builds it on startup) |
| | Seed ≥3 hubs, one non-operational | `backend/seed.js` | Done (3 hubs) |
| | POST parcel: hub check, server-side charge, unique trackingId, 201 | `controllers/parcelController.js` `bookParcel` | Done, tested |
| | Cancel only when `booked`; status forward-only via `FLOW` array | `cancelParcel`, `updateStatus` | Done, tested |
| | `/my`: filter by user, newest first, `populate` | `myParcels` | Done, tested |
| | ValidationError → 400 list, 11000 → 409, CastError → 400 | `middleware/errorHandler.js` | Done, tested (samples in §9) |
| **Task 5** | node-cache 60 s on `GET /hubs`, `X-Cache` MISS/HIT, invalidate on PATCH | `config/cache.js`, `controllers/hubController.js` | Done, tested |
| | 3 MISS + 3 HIT timings + sentence | `README.md` | Done (Postman collection run with newman against Atlas) |
| | `events/parcelEvents.js` shared EventEmitter, `listeners/notificationListener.js` 2 s simulated SMS, errors caught | files as named | Done |
| | 201 does not wait; log shows POST before `[NOTIFY] done` | `README.md` log excerpt | Done |
| | Scaling analysis 3–5 lines | `README.md` | Done |
| **Submission** | Public repo, commit SHA, PDF report with 7 screenshots, Google Form | GitHub repo `dhrumil246/itue301-exam-24CS005-A1` | Repo is public and pushed; the PDF and the Google Form are submitted by the student |

## 2. Folder structure

```
Set-1/
├── README.md  review.md  .gitignore
├── backend/
│   ├── server.js                 app setup, middleware order, DB connect, listen
│   ├── seed.js                   hubs + agent account (idempotent)
│   ├── smoke-test.js             44 end-to-end API checks
│   ├── .env.example              PORT, MONGO_URI, JWT_SECRET, SEED_AGENT_*
│   ├── config/db.js              mongoose.connect(MONGO_URI)
│   ├── config/cache.js           shared NodeCache instance (TTL 60 s)
│   ├── models/{Customer,Hub,Parcel}.js
│   ├── routes/{auth,hubs,parcels}.js
│   ├── controllers/{authController,hubController,parcelController}.js
│   ├── middleware/{requestLogger,authGuard,authorize,validateParcel,errorHandler}.js
│   ├── events/parcelEvents.js    shared EventEmitter instance
│   └── listeners/notificationListener.js
└── frontend/
    ├── index.html  vite.config.js  .env.example
    └── src/
        ├── main.jsx              BrowserRouter + AuthProvider
        ├── App.jsx               routes, lazy AgentPanel + Suspense
        ├── tokens.css            Dose theme tokens (colours, fonts, radii, spacing)
        ├── base.css              base rules (reset, focus ring, headings)
        ├── index.css             component styles + status colour tokens
        ├── services/api.js       fetch wrapper
        ├── context/AuthContext.jsx
        ├── components/{NavBar,ProtectedRoute,ParcelCard}.jsx
        └── pages/{LoginPage,BookParcelPage,MyParcelsPage,AgentPanel}.jsx
```

Note: the paper requires `/frontend` and `/backend`, so those names are used instead of `client`/`server`.

## 3. Architecture

```mermaid
flowchart LR
  U[Browser: React + Vite] -- "fetch + Bearer JWT" --> E[Express API /api/v1]
  E --> M1[requestLogger] --> M2[cors] --> M3[express.json] --> R[Routers]
  R --> G[authGuard / authorize / validateParcel]
  G --> C[Controllers]
  C --> D[(MongoDB via Mongoose)]
  C -- "hubs:all" --> K[(node-cache 60s)]
  C -- "emit parcel-booked" --> EV[parcelEvents]
  EV --> L[notificationListener: 2s fake SMS]
  R --> NF[404 handler] --> EH[error handler]
```

Backend pattern: **Routes → Controllers → Models → MongoDB** (middleware in between).

### Booking flow (sequence)

```mermaid
sequenceDiagram
  participant B as BookParcelPage
  participant A as Express
  participant DB as MongoDB
  participant L as notificationListener
  B->>A: POST /parcels (Bearer token, body)
  A->>A: requestLogger starts timer
  A->>A: authGuard, authorize('customer'), validateParcel
  A->>DB: Hub.findById (operational?)
  A->>DB: Customer.findById (email)
  A->>DB: Parcel.create (server computes charge + trackingId)
  A-->>L: emit parcel-booked (not awaited)
  A-->>B: 201 {parcel}
  A->>A: res 'finish' -> log [POST] [201] [ms]
  L->>L: [NOTIFY] start, wait 2 s, [NOTIFY] done
```

### React component tree

```mermaid
flowchart TD
  M[main.jsx: BrowserRouter > AuthProvider] --> App
  App --> NavBar
  App --> Routes
  Routes --> LoginPage
  Routes --> P1[ProtectedRoute] --> BookParcelPage
  Routes --> P2[ProtectedRoute] --> MyParcelsPage --> ParcelCard
  Routes --> P3["ProtectedRoute role=agent"] --> S[Suspense] --> AgentPanel["AgentPanel (lazy chunk)"]
```

| Component | Props | Hooks / state |
|---|---|---|
| `AuthProvider` | `children` | `useState(auth)` initialised from `localStorage`; exposes `{customer, token, role, login, logout}` |
| `NavBar` | none | `useAuth`, `useLocation`, `useNavigate`; links depend on role |
| `ProtectedRoute` | `role?`, `children` | `useAuth`; `<Navigate>` when no token / wrong role |
| `LoginPage` | none | `useState` mode, form, error, submitting; register then auto-login |
| `BookParcelPage` | none | `useState` hubs, hubsLoading, form, error, submitting, trackingId; `useEffect` loads hubs; `estimate` derived in render |
| `MyParcelsPage` | none | `useState` parcels, loading, error, actionError, filter; `useEffect` loads parcels |
| `ParcelCard` | `trackingId, destinationCity, weightKg, serviceType, status, charge, onCancel` | none (presentational) |
| `AgentPanel` | none | none (heading + placeholder, as the paper asks) |

## 4. API endpoints (`/api/v1`)

| Method | Path | Guards | Controller | Model | Success | Errors |
|---|---|---|---|---|---|---|
| POST | `/auth/register` | none | `authController.register` | Customer | 201 | 400, 409 |
| POST | `/auth/login` | none | `authController.login` | Customer | 200 + JWT (1 h) | 400, 401 |
| GET | `/hubs` | none | `hubController.listHubs` | Hub (+cache) | 200, `X-Cache` | — |
| PATCH | `/hubs/:id` | authGuard, authorize('agent') | `hubController.toggleHub` | Hub | 200 | 400, 401, 403, 404 |
| POST | `/parcels` | authGuard, authorize('customer'), validateParcel | `parcelController.bookParcel` | Parcel, Hub, Customer | 201 | 400, 401, 403 |
| GET | `/parcels/my` | authGuard, authorize('customer') | `parcelController.myParcels` | Parcel (+Hub populate) | 200 | 401, 403 |
| PATCH | `/parcels/:id/cancel` | authGuard (owner check in controller) | `parcelController.cancelParcel` | Parcel | 200 | 400, 401, 403, 404 |
| PATCH | `/parcels/:id/status` | authGuard, authorize('agent') | `parcelController.updateStatus` | Parcel | 200 | 400, 401, 403, 404 |

Request body for status: `{ "status": "in-transit" }` (the new status; must be exactly the next one).

## 5. Database

```mermaid
erDiagram
  Customer ||--o{ Parcel : "customerId"
  Hub ||--o{ Parcel : "originHubId"
  Customer { string name string email UK string password "select:false, bcrypt" string phone string role "customer|agent|admin" }
  Hub { string name string city string pincode "6 digits" bool isOperational }
  Parcel { string trackingId UK string destinationCity number weightKg "0.1-30" string serviceType "standard|express" number charge string status }
```

All three use `{ timestamps: true }`. Parcel has index `{ customerId: 1, createdAt: -1 }`. Mongoose model names are exactly `Customer`, `Hub`, `Parcel`; MongoDB stores them in its default pluralised collections (`customers`, `hubs`, `parcels`).

## 6. Important code explained

- **Charge rule** — `parcelController.calcCharge`: `Math.round((50 + 20 * weightKg) * (express ? 1.5 : 1))`. 2 kg express → 135. The client's `charge` is never read; the frontend estimate (`BookParcelPage`) is only a preview.
- **Tracking id** — `makeTrackingId`: `"SP" + Date.now() + 3 random digits`; the `unique` index is the final guard.
- **Password hashing** — `Customer.pre('save')` hashes with `bcrypt.hash(pw, 10)` only when the password changed. Validation (`minlength 6`) runs before this hook, so the hash length never trips it.
- **JWT** — `authController.login` signs `{id, role}` with `JWT_SECRET`, `expiresIn: '1h'`; `authGuard` verifies it and sets `req.user = {id, role}`.
- **Role safety** — `register` never reads `role` from the body; the agent is created only by `seed.js` (or Compass).
- **Forward-only status** — `FLOW = ['booked','in-transit','out-for-delivery','delivered']`; allowed only if `indexOf(new) === indexOf(current) + 1`. `cancelled` is not in `FLOW` (index −1), so a cancelled parcel can't be revived (without the explicit `current === -1` check, `booked` would wrongly pass because −1 + 1 = 0).
- **Owner check** — `cancelParcel` compares `String(parcel.customerId)` with `req.user.id` → 403 otherwise.
- **Cache** — `hubController`: key `hubs:all`; `get` → HIT, else query + `set` → MISS; `toggleHub` calls `cache.del(KEY)`.
- **Events** — `parcelController` emits `parcel-booked` after saving; `notificationListener` is `async`, `await`s a 2 s `setTimeout` promise inside `try/catch`, so the response and the logger are not delayed.
- **requestLogger** — records `process.hrtime` at request start and prints on `res.on('finish')` because only then is the final status code known.
- **Error handler** — maps `ValidationError`→400 (list), `code 11000`→409, `CastError`→400, bad JSON→400, else 500 with a generic message; the stack goes to the server console only.
- **Express 5** forwards rejected promises from `async` handlers to the error handler, so controllers have no `try/catch`.
- **Frontend `api()`** (`services/api.js`) wraps `fetch`, adds the Bearer header, throws an `Error` with `.status`; pages branch on `err.status === 401`.
- **`finally`** in `MyParcelsPage` resets `loading` on success and failure.

## 7. Architecture decisions

| Decision | Why | Alternative considered |
|---|---|---|
| Plain `fetch` wrapper | No extra dependency; prompt forbids Axios | Axios interceptors |
| `useState` + Context for auth | Simple and explainable; paper allows it | Zustand |
| Token in `localStorage` | Login survives refresh | In-memory only (lost on refresh); httpOnly cookie is safer against XSS but needs CSRF handling and more backend work |
| `pre('save')` hashing hook | One place for every code path (register, seed) | Hash in each controller |
| Plain CSS files, no UI library | Native CSS only; the theme lives in `tokens.css`, so recolouring is one file | CSS modules, Tailwind |
| Status pill colours are green, ink and grey (theme "Dose"); the colour-map object in `ParcelCard.jsx` holds CSS variables defined in `index.css` | The paper's blue/orange/purple/green/grey are only an "example"; one green accent keeps the UI consistent, and cancelled stays grey | Literal hex colours inside the map |
| Google Fonts link in `index.html` (Schibsted Grotesk, Instrument Sans, DM Mono) | These are the theme's faces; the page falls back to system fonts if offline | Self-hosting the font files |
| Agent/admin cannot use `/book` and `/my-parcels` (API returns 403) | Paper restricts these to customers | Allow all roles |
| Port 5001 | macOS AirPlay occupies 5000 | Disable AirPlay Receiver |

## 8. Install and run

See `README.md`. Environment variables: backend `PORT`, `MONGO_URI`, `JWT_SECRET`, `SEED_AGENT_EMAIL`, `SEED_AGENT_PASSWORD`; frontend `VITE_API_URL`.
Dependencies — backend: express, mongoose, dotenv, cors, jsonwebtoken, bcrypt, node-cache. Frontend: react, react-dom, react-router-dom (dev: vite, @vitejs/plugin-react).

## 9. Testing results

Environment: the first round of tests ran against a temporary in-memory MongoDB (`mongodb-memory-server`, installed outside the project) because no local MongoDB was installed. The suite, the browser flow and the Postman collection were then re-run against **MongoDB Atlas** (database `swiftparcel`) and passed. Not tested against a local `mongod` install.

**Automated** — `node smoke-test.js`: **44/44 checks passed**, covering register (role forced to customer, no password in response, 409 duplicate, 400 list), login 401/200, hub cache HIT/MISS and invalidation, 403/401 guards, booking 201 with server charge (135 and 52), non-operational/missing hub 400, validation 400s, weight max 400, my-parcels order + populate + isolation, cancel 403/404/200/400, status flow (skip, backward, cancelled, delivered), unknown route 404, malformed JSON 400.

**Manual, in the browser pane (Vite dev + production build):** login, booking with live estimate, tracking id shown, My Parcels cards and pills, cancel without reload, filter with zero extra API calls and its empty state, customer visiting `/agent` redirected to `/my-parcels`, corrupted token → 401 → logged out to `/`, agent login → Agent panel, lazy chunk loaded only on opening `/agent` (production build). Browser console: only the expected 401 network errors from the deliberate bad-token test.

Sample error bodies (real output):
```
409  {"success":false,"message":"email already exists"}
400  {"success":false,"message":"Name is required, Email is not valid, Password must be at least 6 characters","errors":[...]}
400  {"success":false,"message":"Invalid _id: abc"}        (CastError)
401  {"success":false,"message":"Authentication token missing"}
```

### Known limitations / not done
- **Outside the repo:** the report screenshots, the PDF `24CS005_SetA_Report.pdf` and the Google Form submission are the student's own. I could not drive the Postman desktop app myself, so the README's cache timings come from the same collection run with newman (Postman's command-line runner); the student took the Postman screenshots in the app.
- The repo name `itue301-exam-24CS005-A1` differs in case and batch suffix from the paper's example (`itue301-exam-24it045-A`); confirm the expected name with faculty.
- Main bundle grew by ~1.6 kB with lazy loading (placeholder panel is tiny) — reported as measured.
- AgentPanel is a placeholder as the paper specifies; agent actions (toggle hub, move status) are API-only (use Postman).
- Responsive layout (narrow screens), keyboard/focus behaviour and the empty-DB first-run state were not checked.
- Logging out from another tab or expiry while idle is only detected on the next API call.
- JWT in `localStorage` is readable by injected scripts (XSS); acceptable for the exam, not for production.
- Single-instance cache and event emitter (see scaling analysis).

## 10. Viva questions and answers

1. **Why does `register` ignore `role`?** Otherwise anyone could register as an agent. Role is hard-coded to `customer`; agents are seeded in the DB.
2. **Where is the password hashed and why not stored in plain text?** In `Customer.pre('save')` with bcrypt (10 salt rounds); a DB leak then doesn't expose passwords. bcrypt is slow and salted on purpose.
3. **Why `select: false` on password?** Queries don't return it by default; login explicitly asks with `.select('+password')`.
4. **What is in the JWT and how long is it valid?** `{id, role}`, signed with `JWT_SECRET`, expires in 1 hour.
5. **Difference between `authGuard` and `authorize`?** authGuard answers "who are you?" (401 if missing/invalid/expired); authorize answers "are you allowed?" (403).
6. **Why 401 vs 403?** 401 = not authenticated; 403 = authenticated but not permitted (e.g. customer toggling a hub, or cancelling someone else's parcel).
7. **Why compute the charge on the server?** The client can be tampered with; the server ignores any `charge` in the body. The frontend estimate is only a preview.
8. **How is the estimated charge derived without extra state?** `const estimate = ...` in the component body is recomputed on every render from `weightKg` and `serviceType`; a separate state would need syncing and could go stale.
9. **Why is `ParcelCard` presentational?** It only receives props and calls `onCancel(trackingId)`; the page owns the API call, so the card is reusable and easy to test.
10. **Why does `onCancel` get `trackingId` but the API needs `:id`?** The card's contract uses `trackingId`; `MyParcelsPage.handleCancel` finds the parcel and uses its `_id` in the URL.
11. **How does the status filter avoid a new request?** `parcels` stays in state; `visible = parcels.filter(...)` runs at render time. I observed zero extra API calls.
12. **Why `finally` for `setLoading(false)`?** It runs on both success and failure, so the spinner never gets stuck.
13. **How does `React.lazy` create a separate chunk?** `import()` is a dynamic import; Vite/Rollup splits it into `AgentPanel-*.js`, fetched when the route first renders. `Suspense` shows the fallback while it loads.
14. **Did lazy loading reduce the main bundle?** No: 267.87 → 269.48 kB, because the panel is a tiny placeholder and Suspense adds a little code. The gain appears when the panel grows.
15. **How does `ProtectedRoute` work?** Reads the token from context; no token → `<Navigate to="/">`; role mismatch → `/my-parcels`.
16. **What does `requestLogger` do and why `res.on('finish')`?** Prints method, path, status, time. The status code is only final after the response is sent, which `finish` signals.
17. **Why does middleware order matter?** `requestLogger` first so every request is timed, `express.json()` before routers so `req.body` exists, 404 after routers, error handler last so it catches everything.
18. **How do you map Mongoose errors?** In `errorHandler.js`: `ValidationError`→400 with message list, code `11000`→409, `CastError`→400, otherwise 500 with a generic message (no stack).
19. **How do you enforce forward-only status?** `FLOW` array; accept only if `newIndex === currentIndex + 1`; a cancelled parcel has index −1 and is rejected explicitly.
20. **What does the compound index `{customerId:1, createdAt:-1}` give you?** `GET /parcels/my` filters by customer and sorts newest first, so MongoDB can answer from the index without a separate sort.
21. **Explain HIT and MISS.** First request (or after invalidation) reads MongoDB and stores `hubs:all` for 60 s → `X-Cache: MISS`; later requests are served from memory → `HIT`. `PATCH /hubs/:id` deletes the key so the next read is a MISS with fresh data.
22. **Why doesn't the 201 wait for the notification?** The controller emits an event and returns; the listener runs its own 2 s delay afterwards, so the POST log line appears before `[NOTIFY] done`.
23. **What if the listener throws?** It's wrapped in `try/catch` and logs `[NOTIFY] failed`; an uncaught error in a listener would otherwise crash the process.
24. **What breaks with 3 instances?** `node-cache` is per-process (stale hubs on other instances) and the `EventEmitter` is per-process (events/queued work are lost on restart). Use Redis and a message queue; keep services stateless.
25. **Which Richardson level and why?** Level 2: resources + HTTP verbs + status codes, no hypermedia links.
26. **Why does Express 5 let controllers skip `try/catch`?** Express 5 passes rejected promises from async handlers to the error middleware.
27. **Why port 5001?** macOS AirPlay Receiver already listens on 5000 and answers requests with 403 before they reach Express.
28. **Why store the token in `localStorage`, and what is the downside?** So login survives a refresh; any injected script could read it (XSS). httpOnly cookies avoid that but need CSRF protection.
