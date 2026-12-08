# HELIOS — Integration Contract (Stage 5)

**Status: PRE-INTEGRATION.** No backend, AI model, or drone hardware exists yet.
Everything the app displays today is simulated (`src/mocks.ts`, `MockDroneService`,
`MockDetectionService`) with demo mode locked on. This document tells each teammate
exactly what the mobile app needs from them — and what it already guarantees.

Nothing below invents API endpoints, and nothing here claims any system exists.

---

## 1. Source of truth in the app

| Concern | File | Role |
|---|---|---|
| Data shapes + units | `src/types.ts` | Frozen field names/units the app renders. Backend/model payloads must map onto these. |
| Drone boundary | `src/services/DroneService.ts` | `DroneService` interface. Only `MockDroneService` exists. |
| Detection boundary | `src/services/DetectionService.ts` | `DetectionService` interface. Only `MockDetectionService` exists. |
| Mode + backend URL | `src/state/AppContext.tsx` | `demoMode: true` (locked), `connectionStatus: 'demo'`, in-memory `backendUrl`. |
| URL capture | `app/(tabs)/settings.tsx` | Validated `http(s)://` base-URL input. Saving changes nothing about connectivity. |

Swap-in rule (for later): implement `RealDroneService` / `RealDetectionService`
against the existing interfaces, change the one singleton export line, and flip
`realIntegrationAvailable` **only after** end-to-end verification. No screen code
changes should be required.

---

## 2. Drone telemetry — expected structure

Real telemetry must map 1:1 onto `DroneTelemetry` (`src/types.ts`):

| Field | Unit / format | Validation the app will apply |
|---|---|---|
| `droneId` | string, stable per airframe | non-empty |
| `timestamp` | ISO-8601 UTC | parseable date, not older than 30 s for "live" display |
| `batteryPct` | percent, 0–100 | clamped; `< 20` shows low-battery warning (UI rule, TBD Stage 6) |
| `altitudeM` | metres above take-off point | finite number |
| `speedMs` | metres per second | finite, ≥ 0 |
| `latitude` / `longitude` | decimal degrees, WGS84 | −90…90 / −180…180 |
| `linkQualityPct` | percent, 0–100 | clamped |
| `mode` | `STANDBY \| MANUAL \| AUTO_MISSION \| RTL \| UNKNOWN` | unknown strings → `UNKNOWN`, never crash |
| `armed` | boolean | — |

Streaming: the app consumes snapshots via `getSnapshot()` plus a `subscribe()`
push feed. Target rate and transport (e.g. WebSocket frames) are the drone +
backend teams' decision — the app only requires each sample to carry the fields
above. **No automatic reconnect loops in v1**: link loss surfaces as
`link-lost` with a manual-retry affordance (to be built at integration time).

---

## 3. Flight commands — expected response semantics

Commands use `FlightCommand` (`type` + optional `latitude`/`longitude`/`altitudeM`).
Every command resolves to `FlightCommandResult`:

- `ok: true, reason: 'ACCEPTED'` — **only** from a verified real integration.
- `ok: false` with `reason: 'NOT_CONNECTED' | 'TRANSPORT_MISSING'` — real layer
  failures the backend/drone teams' protocol must distinguish.
- Today: always `ok: false, reason: 'DEMO_MODE'` — the mock owns no transport.

Safety rules the app enforces (non-negotiable, already coded):

1. Commands fire only from explicit user taps — never automatically.
2. Demo mode refuses everything; there is no override path in the UI.
3. No invented protocols: the command wire format is 100% the drone team's spec.

---

## 4. AI detection results — expected structure

Model output must map onto `PotholeDetection` (`src/types.ts`):

| Field | Format | Validation |
|---|---|---|
| `id` | string, unique per detection | non-empty, deduplicated by `id` |
| `missionId` | string, links to `Mission.id` | must reference a known mission |
| `timestamp` | ISO-8601 UTC of inference | parseable date |
| `latitude` / `longitude` | decimal degrees, WGS84 | −90…90 / −180…180 |
| `confidence` | 0–1 | clamped; displayed as % |
| `severity` | `LOW \| MEDIUM \| HIGH \| CRITICAL` | unknown strings rejected, never guessed |

Severity thresholds (confidence → severity mapping) are the **AI team's**
calibration decision. The app renders whatever severity it receives; it does not
re-derive severity from confidence. History comes from `listDetections()`; live
hits arrive via `subscribe()`. No camera code and no on-device inference exist
in the app — the model runs on the AI team's side and results arrive over the
backend transport.

---

## 5. Units, error handling, connection states

- **Units are fixed**: metres, m/s, percent, ISO-8601 UTC, decimal degrees.
  Any backend payload using other units must be converted at the service layer,
  never in screens.
- **Validation**: service layer validates every inbound sample/event, drops
  malformed items, keeps the last-good value, and surfaces "unavailable" in the
  UI. Screens never parse raw payloads.
- **Errors**: transport errors surface as honest status (`link-lost`,
  `NOT_CONNECTED`), never as fabricated data. No silent retries.
- **Connection states** (`ConnectionStatus`): `demo` (today, locked) →
  `connecting` → `connected-real` → `link-lost`. `connected-real` is unreachable
  until a verified integration exists.

---

## 6. What we still need from each teammate

### Backend team (FastAPI)
- [ ] Deployed base URL (paste-ready into Settings; app validates `http(s)://`).
- [ ] REST resource list + JSON schemas for missions and detection history —
      must map onto `Mission` / `PotholeDetection` (field names or a documented mapping).
- [ ] WebSocket design: telemetry channel message = `DroneTelemetry` JSON;
      detection-event message = `PotholeDetection` JSON; heartbeat/timeout rules.
- [ ] Error envelope format (machine-readable `reason` + human message).
- [ ] Auth story (if any): scheme, token lifetime, refresh flow.
- [ ] API versioning strategy so the app can pin a version.

### AI model team
- [ ] Confidence calibration: what 0–1 means, and the severity thresholds used.
- [ ] Result schema confirmation against §4 (or a field mapping to approve).
- [ ] Expected inference latency + result rate (drives loading/timeout UI).
- [ ] Coordinate frame: confirmation that detection lat/lon are WGS84 decimal degrees.
- [ ] `missionId` assignment rule so detections link to the correct mission.

### Drone hardware team
- [ ] Telemetry stream spec: transport, rate, and field mapping onto §2.
- [ ] Command protocol + acknowledgement semantics mapping onto §3
      (`ACCEPTED` vs each failure mode).
- [ ] Safety interlocks the app must respect (e.g. geofence, low-battery RTL,
      arm preconditions) and how they are reported.
- [ ] Coordinate frame + altitude datum confirmation (WGS84, metres above take-off).
- [ ] Link-quality definition (what 0–100 measures).

---

## 7. Explicitly out of scope for this stage

- No endpoints defined or called. No `fetch`/`WebSocket` code added.
- No storage dependency (backend URL stays in-memory, resets on restart).
- No camera, no footage, no predictions — all simulated content stays labelled.
- Demo mode locked on; real commands impossible by construction.
