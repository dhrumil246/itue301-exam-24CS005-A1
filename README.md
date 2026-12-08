# SwiftParcel — Courier Booking & Tracking (ITUE301 Set A)

Roll no: 24CS005 · React (Vite) + Express + MongoDB (Mongoose)

```
frontend/   React + Vite client      backend/   Express API + Mongoose
review.md   full technical + viva guide
```

## Run it

**1. MongoDB** — local `mongod` (default `mongodb://127.0.0.1:27017`) or a free MongoDB Atlas cluster (copy its connection string).

**2. Backend**
```bash
cd backend
npm install
cp .env.example .env      # then set MONGO_URI and a long random JWT_SECRET
npm run seed              # 3 hubs (1 not operational) + agent account from SEED_AGENT_* in .env
npm start                 # same as: node server.js  ->  http://localhost:5001
```
**3. Frontend**
```bash
cd frontend
npm install
cp .env.example .env      # VITE_API_URL=http://localhost:5001/api/v1
npm run dev               # http://localhost:5173
```
Optional API check (server must be running): `cd backend && node smoke-test.js` (44 checks).

> Port 5001, not 5000: on macOS, AirPlay Receiver owns port 5000.

`.env` holds `MONGO_URI`, `JWT_SECRET`, `PORT` and is git-ignored; `.env.example` is committed.

## Richardson Maturity Model: Level 2
Resources have their own URLs (`/hubs`, `/parcels/my`) and we use the right HTTP verbs (GET/POST/PATCH) with meaningful status codes (201, 400, 401, 403, 404, 409).
It is not Level 3 because responses carry no hypermedia links (HATEOAS) telling the client what it can do next.

## Lazy loading — bundle size (`npm run build`)

| Build | Main JS bundle | gzip | Separate chunk |
|---|---|---|---|
| Before (static `import AgentPanel`) | 267.87 kB | 84.94 kB | none |
| After (`React.lazy` + `Suspense`) | 269.48 kB | 85.60 kB | `AgentPanel-*.js` 0.26 kB |

The main bundle did **not** shrink: AgentPanel is only a heading and placeholder, so there is nothing to save, and the lazy/Suspense wiring adds ~1.6 kB. The benefit is structural: the panel is now its own chunk, fetched only when an agent opens `/agent` (confirmed in the browser: `AgentPanel-*.js` is absent after login/`/my-parcels` and appears only after navigating to `/agent`). It will pay off once the panel holds real tools.

## Cache timing — `GET /api/v1/hubs` (node-cache, TTL 60 s)

Recorded with the Postman collection in `backend/swiftparcel.postman_collection.json` (requests 10 to 13), run three times with newman, Postman's command-line runner, against MongoDB Atlas. Times are the response times Postman reports, and every `X-Cache` assertion passed. Each run toggles a hub first (cache cleared), so the next GET is a MISS and the one after it a HIT.

| Run | MISS (ms) | HIT (ms) |
|---|---|---|
| 1 | 148 | 4 |
| 2 | 59 | 2 |
| 3 | 61 | 2 |
| **Average** | **89.33** | **2.67** |

A HIT skips the MongoDB query and is served from memory, so it is about 30 times faster here; the gap is large because each MISS makes a network round trip to Atlas (run 1 also pays for a cold connection).

## Background work evidence (event-driven)
`POST /parcels` replies 201 immediately; the 2-second SMS simulation runs afterwards:
```
[NOTIFY] start 2026-12-08T07:55:16.387Z SP1796716516386645 -> Pune (demo@swiftparcel.test)
[POST] [/api/v1/parcels] [201] [2.6 ms]
[NOTIFY] done  2026-12-08T07:55:18.388Z SP1796716516386645
```

## Scaling analysis (3 instances behind a load balancer)
`node-cache` lives in each process's memory, so each instance has its own copy: an agent's `PATCH /hubs/:id` clears the cache on one instance only, and the other two keep serving stale hubs for up to 60 s. Replace it with a shared **Redis** cache. The in-process `EventEmitter` only reaches listeners in the same instance and loses queued work if that instance crashes or restarts; replace it with a durable message queue (**RabbitMQ**, or Redis-backed BullMQ) consumed by a worker. Both fixes move state out of the process, which is what stateless service design requires: any instance can handle any request, so instances can be added, removed or restarted freely behind the load balancer.
