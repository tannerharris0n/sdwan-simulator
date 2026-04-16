# Contributing

Thanks for considering a contribution. This tool was built for the Fortinet SE community, and the best updates come from SEs who've used it in real customer meetings.

## Good first issues

- **Additional scenarios.** Add a new scenario in `backend/src/scenarios.js`. Each is a named script of time-based impairment changes. Ideas: transcontinental link (high baseline latency), BGP flap (active path oscillation), DDoS saturation (ramping bandwidth cap), DNS outage (loss on specific ports).
- **Tighter FGT log formatting.** The synthetic log lines in `backend/src/logs.js` are close to real FortiGate syslog but not pixel-perfect. PRs welcome to match actual FGT output character-for-character.
- **Custom baselines.** The "healthy" baseline (`latency=20, jitter=2, loss=0, bandwidth=1000`) is hardcoded. Making it configurable per deployment would be useful.

## Bigger ideas

- **Phase 2 netem backend.** Replace `backend/src/state.js` with a driver that SSHes to an Ubuntu VM and runs `tc qdisc change ... netem delay Xms loss Y%`. Same module interface, real implementation.
- **Phase 3 FortiGate integration.** Syslog tailer module that binds UDP 514, parses incoming FGT logs, and forwards to the WebSocket stream as `log` messages. Plus a FortiGate REST API client for real session counts and rule state.
- **Replay mode.** Record a demo session (timestamp + telemetry + log events) to a JSON file, then play it back later for deterministic demos at venues with bad Wi-Fi.
- **Reference Docker Compose** for the Phase 2 lab — Ubuntu VM with netem plus two FortiGate VMs ready to go.
- **E-model accuracy.** Current MOS calculation is a simplified approximation. A full ITU-T G.107 implementation would give more accurate numbers for technical audiences.
- **Dark mode.** Theme system is already pluggable in `src/theme.js`.
- **Export timeline as PNG.** Useful for proposal decks and "here's what happened during the demo" emails.

## How to contribute

1. Fork the repo
2. Create a feature branch: `git checkout -b feat/my-improvement`
3. Make changes, test locally with `npm run dev`
4. If you added a backend feature, verify the protocol still works end-to-end
5. If you changed the protocol, update `PROTOCOL.md`
6. Commit with a clear message
7. Open a PR against `main`

## Code style

- Match existing patterns. Frontend uses inline style objects with theme variables; backend uses plain Node.js with ES modules. Consistency matters more than personal preference.
- No new frontend dependencies without discussion. The tool is intentionally minimal (React + Vite only for the frontend).
- Backend is allowed to grow as Phase 2/3 plumbing lands — `ssh2`, `node-ssh`, or similar for VM command execution is expected.
- Keep protocol changes backwards-compatible when possible. If breaking the protocol is necessary, bump the version in `connection` messages and document in `PROTOCOL.md`.

## Protocol changes

Any change to the WebSocket protocol requires:

1. Update `PROTOCOL.md` first (the contract)
2. Update backend implementation
3. Update frontend consumer (`src/lib/connection.js`)
4. Test end-to-end with `npm run dev`

## Issues

Bug reports and feature requests welcome. Please include:

- What you expected vs. what happened
- Browser and OS for rendering issues
- Backend mode (mock / real) and relevant env vars
- A suggested fix if you have one (no obligation)

## Questions

Open a discussion on GitHub or reach out on LinkedIn.
