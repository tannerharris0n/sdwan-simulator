# SD-WAN Simulator

Real-WAN-emulated Fortinet SD-WAN demo tool for Sales Engineers. Open-source, self-hostable, protocol-first design.

Built for the demo moments that network architects actually care about: click "cable cut" and watch SD-WAN failover happen in real time. Drag a latency slider and see the MOS score drop and the decision log fire real SLA violations. No animated storytelling — by Phase 2 it's driving `tc netem` on a real Linux VM with real FortiGate SD-WAN rules deciding where traffic goes.

## Status

This repo is shipping in three phases.

**Phase 1 (✅ complete):** Full dashboard UI with a mock Node.js backend implementing the real WebSocket protocol. Everything works end-to-end: scenario buttons, sliders, failover detection, timeline chart, decision log. The backend emits synthesized but realistic FortiGate-style telemetry.

**Phase 2 (planned):** Replace the mock backend's state module with a real `tc netem` driver running on an Ubuntu VM. Same WebSocket protocol, same frontend code.

**Phase 3 (planned):** Add two FortiGate VMs as the real SD-WAN pair. Feed actual FGT syslog into the decision log. Use FGT API for session counts.

The architecture is deliberately designed so each phase swaps a module without touching anything else.

## Quick start

```bash
git clone https://github.com/tannerharris0n/sdwan-simulator.git
cd sdwan-simulator
npm run install:all
npm run dev
```

Opens `http://localhost:5173` with the dashboard. Backend runs on port 8080 behind Vite's proxy.

## Architecture

```
┌──────────────────────────────────────────────────────────┐
│  FRONTEND  (React + Vite, static SPA)                    │
│  Subscribes to telemetry stream, sends commands,         │
│  renders dashboard. No business logic lives here.        │
└──────────────────────────┬───────────────────────────────┘
                           │ WebSocket (see PROTOCOL.md)
                           │
┌──────────────────────────▼───────────────────────────────┐
│  BACKEND  (Node.js + ws)                                 │
│                                                          │
│  Phase 1 (now): in-memory state, synthesized telemetry  │
│  Phase 2: tc netem driver on dedicated Ubuntu VM         │
│  Phase 3: + syslog tailer reading real FGT logs          │
└──────────────────────────────────────────────────────────┘
```

The critical insight: the frontend doesn't know or care which backend phase it's talking to. The WebSocket protocol is the contract. Phase 2 is the backend changing what `setLink()` does (from mutating memory to running `tc qdisc change`). Phase 3 is the backend forwarding real events from real hardware. The UI is unchanged.

## Repo layout

```
sdwan-simulator/
├── frontend/              # React + Vite dashboard
│   ├── src/
│   │   ├── App.jsx
│   │   ├── theme.js
│   │   ├── lib/
│   │   │   ├── connection.js   # WebSocket hook, auto-reconnect
│   │   │   └── persist.js      # localStorage wrapper
│   │   └── components/
│   │       ├── TopologyDiagram.jsx
│   │       ├── TimelineChart.jsx
│   │       ├── UserExperiencePanel.jsx
│   │       ├── ActiveRulesPanel.jsx
│   │       ├── DecisionLogPanel.jsx
│   │       ├── WanControls.jsx
│   │       └── ScenarioButtons.jsx
│   ├── package.json
│   └── vite.config.js
│
├── backend/               # WebSocket server (Phase 1 mock)
│   ├── src/
│   │   ├── server.js      # Main server, routes WS messages
│   │   ├── state.js       # Link state + MOS calc + path selection
│   │   ├── scenarios.js   # Time-based impairment scripts
│   │   └── logs.js        # FGT-style log line generator
│   └── package.json
│
├── lab-setup/             # Phase 2+ TanLab setup docs
│   └── README.md          # netem VM provisioning, FortiGate config
│
├── PROTOCOL.md            # WebSocket contract (source of truth)
├── README.md
├── CONTRIBUTING.md
├── LICENSE
└── package.json           # Root: concurrently orchestration
```

## Features (Phase 1)

- **Four preset scenarios** — ISP brownout, cable cut, congested uplink, link flap
- **Manual sliders** — latency, jitter, packet loss, bandwidth on both WAN links
- **Reset buttons** — individual or global reset to healthy baseline
- **Live topology diagram** — animated packet flow dots on the active path
- **120-second timeline** — wan1 latency, wan2 latency, MOS score, with failover markers
- **MOS score calculation** — simplified E-model, responds believably to conditions
- **Video quality indicator** — 1080p/720p/480p/degraded/down based on bandwidth/loss
- **Decision log** — realistic FortiGate-style log lines generated from state transitions
- **Five log tabs** — decision log, raw syslog, iperf output, SLA rules, session table
- **Auto-reconnect** — exponential backoff, manual retry button on give-up
- **Protocol-first** — complete WebSocket contract in `PROTOCOL.md`

## Connecting to a real lab

See `lab-setup/README.md` for Phase 2 plumbing. Short version:

```bash
# Point the frontend at your lab backend
echo "VITE_WS_URL=wss://sdwan-sim.example.com/ws" > frontend/.env.local
npm run build --prefix frontend
# Serve frontend/dist from any static host
```

The backend runs on your lab. See `lab-setup/` for the netem VM setup.

## Deploy (frontend only, no real backend)

If you just want to show the Phase 1 demo without a lab:

```bash
npm run build --prefix frontend
# Deploy frontend/dist to Vercel, Netlify, Cloudflare Pages, etc.
# Deploy backend (the mock) to a small Node host (Railway, Fly.io, etc.)
# Point the frontend at the backend via VITE_WS_URL
```

## Contributing

Great first contributions:

- Additional scenarios (transcontinental link, BGP flap, DNS failure, DDoS saturation)
- Better MOS model (full E-model implementation)
- Tighter FortiGate log line formatting (match real syslog output character-for-character)
- Dark mode
- Export timeline as PNG for proposal decks
- Reference Docker Compose for the Phase 2 netem VM
- Replay mode — save a session, play it back later for deterministic demos

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT. See [LICENSE](LICENSE).

## Disclaimer

This is an independent open-source project. Not affiliated with or endorsed by Fortinet, Inc. "FortiGate", "FortiCare", "FortiManager", "FortiAnalyzer", and related marks are trademarks of Fortinet, Inc.

## Author

Built by [Tanner Harrison](https://tannerharrison.com) — Enterprise SE, Pacific Northwest.

Companion tools:
- [SD-WAN ROI Calculator](https://github.com/tannerharris0n/sdwan-roi-calculator) — 3-year MPLS vs. Fortinet SD-WAN TCO
- [Fabric Visualizer](https://github.com/tannerharris0n/fabric-visualizer) — before/after topology with AI-powered discovery parsing
