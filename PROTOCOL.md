# WebSocket protocol

The contract between the `sdwan-simulator` frontend and any backend that drives it. Both the Phase 1 mock backend and the Phase 2 TanLab backend implement this same protocol — the frontend cannot tell them apart.

## Transport

- WebSocket endpoint: `ws://host:port/ws` (no subprotocols, no auth for v1 — add bearer token in v2)
- JSON-encoded messages, one message per WS frame
- Heartbeat: server sends `{ type: "ping" }` every 15s, client replies with `{ type: "pong" }`

## Message envelope

Every message has a `type` field. Additional fields depend on type.

```json
{ "type": "telemetry", "ts": 1713300000000, ... }
```

`ts` is Unix epoch milliseconds, always set by the sender.

---

## Server → Client messages

### `telemetry` (2–5 Hz)

Real-time state of both WAN links, aggregate metrics, and active path. Emitted continuously.

```json
{
  "type": "telemetry",
  "ts": 1713300000000,
  "wan1": {
    "latency": 320,        // ms, rounded to 1 decimal
    "jitter": 50,          // ms
    "loss": 12.0,          // percent (0-100)
    "bandwidth": 50,       // Mbps (cap, not utilization)
    "up": true,            // false = interface down
    "slaMet": false        // whether SLA thresholds are currently met
  },
  "wan2": { "...": "same shape" },
  "mos": 4.2,              // MOS score 1.0-5.0, computed from active path
  "activeSessions": 247,   // count of sessions currently steered
  "activePath": "wan2",    // "wan1" | "wan2" | "both" | "none"
  "videoQuality": "1080p"  // "1080p" | "720p" | "480p" | "degraded" | "down"
}
```

### `log` (event-driven)

A new entry in the decision log. One message per log line.

```json
{
  "type": "log",
  "ts": 1713300000000,
  "level": "info",         // "info" | "warn" | "error" | "debug"
  "source": "wan1",        // "wan1" | "wan2" | "sd-wan" | "system"
  "category": "sla",       // "sla" | "failover" | "health-check" | "rule" | "session"
  "message": "sla violation · latency 320ms exceeds 150ms threshold"
}
```

### `rule_state` (on change)

State of SD-WAN rules. Emitted whenever rules change path.

```json
{
  "type": "rule_state",
  "ts": 1713300000000,
  "rules": [
    {
      "id": "voice-priority",
      "name": "voice-priority",
      "match": "rtp traffic",
      "activePath": "wan2",
      "status": "active"   // "active" | "standby" | "disabled"
    }
  ]
}
```

### `scenario_ack` (response to client command)

Backend acknowledges a scenario was applied or rejected.

```json
{
  "type": "scenario_ack",
  "ts": 1713300000000,
  "scenario": "cable_cut",
  "applied": true,
  "error": null            // error string if applied=false
}
```

### `connection`

Meta-message about backend state.

```json
{ "type": "connection", "ts": 1713300000000, "status": "ready", "backend": "mock" }
{ "type": "connection", "ts": 1713300000000, "status": "degraded", "backend": "real", "reason": "netem-vm unreachable" }
```

`backend` is `"mock"` or `"real"` — the frontend displays this so the SE knows what mode they're in.

### `ping`

Heartbeat.

```json
{ "type": "ping", "ts": 1713300000000 }
```

---

## Client → Server messages

### `set_impairment` (on slider change)

Set specific impairment values on one link. Frontend debounces to 200ms to avoid flooding.

```json
{
  "type": "set_impairment",
  "ts": 1713300000000,
  "link": "wan1",          // "wan1" | "wan2"
  "latency": 200,          // omit a field to leave it unchanged
  "jitter": 30,
  "loss": 5.0,
  "bandwidth": 100
}
```

### `scenario` (on scenario button click)

Run a named scenario. Backend applies impairments over time according to the scenario script.

```json
{
  "type": "scenario",
  "ts": 1713300000000,
  "name": "cable_cut"      // cable_cut | isp_brownout | congested_uplink | link_flap
}
```

Scenario scripts are defined server-side. The frontend just names them.

### `reset` (on reset button click)

Reset one or both links to healthy baseline.

```json
{
  "type": "reset",
  "ts": 1713300000000,
  "target": "wan1"         // "wan1" | "wan2" | "all"
}
```

Healthy baseline for both links: `latency=20ms, jitter=2ms, loss=0%, bandwidth=1000Mbps`.

### `pong`

Heartbeat response.

```json
{ "type": "pong", "ts": 1713300000000 }
```

---

## State machine

```
disconnected → connecting → connected → ready
                                ↓
                            degraded → connected (auto-reconnect)
                                ↓
                            disconnected (after 3 failed reconnects)
```

Frontend auto-reconnects with exponential backoff: 1s, 2s, 4s, 8s, then gives up and shows a disconnected banner with a manual retry button.

---

## Versioning

Protocol version is implicit in v1. If we ever break it, add `{ "version": 2 }` to the first `connection` message and negotiate down.

---

## Why this protocol shape

- **Telemetry is pushed, not pulled.** The UI subscribes and renders whatever arrives. No polling logic, no stale data.
- **Every message is self-contained.** No correlation IDs, no request/response pairs. Commands are fire-and-forget; backend confirms via telemetry updates.
- **Minimal surface area.** Four client message types, six server message types. Easy to implement, easy to test, easy for another SE to audit.
