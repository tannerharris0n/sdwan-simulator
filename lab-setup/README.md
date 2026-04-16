# Lab setup — Phase 2 and beyond

This folder is the roadmap for wiring the mock backend up to real infrastructure. Phase 1 ships as a working demo on its own — this guide is for when you want to take it to the real thing.

## Topology you're building

```
                           Your browser
                                │
                                │ WSS
                                │
                       ┌────────▼────────┐
                       │   Backend VM    │   Ubuntu 24.04, 2GB RAM
                       │   Node + ws     │   Exposed via FortiGate VIP
                       │   SSH keys for  │   or Cloudflare Tunnel
                       │   netem control │
                       └────────┬────────┘
                                │ SSH
                                │
                   ┌────────────▼─────────────┐
                   │      netem VM            │   Ubuntu 24.04, 1GB RAM
                   │   2x vNIC (wan1 / wan2)  │   Runs tc qdisc commands
                   │   Linux bridge fwd       │   Forwards between NICs
                   └────┬────────────────┬────┘
                        │                │
                   ┌────▼────┐      ┌────▼────┐
                   │ FGT-1   │◄────►│ FGT-2   │  FortiGate VMs as
                   │ branch  │      │ hq      │  SD-WAN pair
                   └─────────┘      └─────────┘
```

The **backend VM** runs the WebSocket server from this repo (`/backend`). It receives UI commands, translates them into `tc netem` commands, SSHes to the **netem VM** to execute them, and tails FortiGate syslog.

The **netem VM** is just two NICs and a Linux bridge. Every packet between the two FortiGates traverses it, picking up whatever impairment you've applied.

The **FortiGate VMs** are the actual SD-WAN pair. They see two paths (wan1 through one NIC of netem, wan2 through the other) and make real SD-WAN decisions based on real health checks and SLA rules.

## Hardware requirements on TanLab

- **Backend VM**: 2 vCPU, 2 GB RAM, 10 GB disk, 1 vNIC
- **netem VM**: 2 vCPU, 1 GB RAM, 8 GB disk, 2 vNICs
- **FGT-1 and FGT-2**: 2 vCPU, 4 GB RAM each, 10 GB disk, 3+ vNICs each (LAN, wan1, wan2)
- Total: ~11 GB RAM, 4 small VMs

Your existing TanLab Hyper-V host has plenty of headroom for this.

## Phase 2A — Stand up the netem VM

Goal: A Linux bridge that forwards traffic between two NICs, with `tc qdisc` applied to each direction so you can impair wan1 and wan2 independently.

```bash
# On the netem VM (Ubuntu 24.04)
sudo apt update
sudo apt install -y iproute2 bridge-utils

# Bring up both NICs without IPs (bridge mode)
sudo ip link set ens33 up
sudo ip link set ens34 up
sudo brctl addbr wanbr
sudo brctl addif wanbr ens33
sudo brctl addif wanbr ens34
sudo ip link set wanbr up

# Apply initial impairment on the wan1 side (ens33)
sudo tc qdisc add dev ens33 root netem delay 20ms 2ms loss 0%

# Apply on wan2 side (ens34)
sudo tc qdisc add dev ens34 root netem delay 20ms 2ms loss 0%

# Verify
tc qdisc show dev ens33
tc qdisc show dev ens34
```

To change impairment at runtime, use `tc qdisc change`:

```bash
sudo tc qdisc change dev ens33 root netem delay 320ms 50ms loss 12%
```

## Phase 2B — Wire the backend VM to control netem

Replace `backend/src/state.js` with a real driver that SSHes to the netem VM. You need:

1. SSH keys set up from backend VM to netem VM (passwordless, key-based auth only)
2. A sudoers entry on netem VM allowing the SSH user to run `tc` without password:
   ```
   netem-driver ALL=(ALL) NOPASSWD: /sbin/tc
   ```
3. `node-ssh` or `ssh2` installed in the backend

Reference implementation outline:

```js
// backend/src/state-real.js (replaces state.js in Phase 2)
import { NodeSSH } from 'node-ssh';
const ssh = new NodeSSH();
await ssh.connect({ host: 'netem-vm.tanlab.lan', username: 'netem-driver', privateKey: '...' });

export async function setLink(link, { latency, jitter, loss, bandwidth }) {
  const iface = link === 'wan1' ? 'ens33' : 'ens34';
  const cmd = `sudo tc qdisc change dev ${iface} root netem ` +
              `delay ${latency}ms ${jitter}ms loss ${loss}% rate ${bandwidth}mbit`;
  await ssh.execCommand(cmd);
}
```

Keep the exported interface identical to `state.js` (same function names, same argument shapes). The rest of the codebase is unchanged.

## Phase 3A — FortiGate SD-WAN configuration

Configure both FortiGates with SD-WAN between them using the netem VM as the WAN path. Minimum config on FGT-1:

```
config system interface
  edit "wan1"
    set ip 10.0.1.1/30
    set allowaccess ping
  next
  edit "wan2"
    set ip 10.0.2.1/30
    set allowaccess ping
  next
end

config system sdwan
  set status enable
  config zone
    edit "underlay"
    next
  end
  config members
    edit 1
      set interface "wan1"
      set zone "underlay"
      set gateway 10.0.1.2
    next
    edit 2
      set interface "wan2"
      set zone "underlay"
      set gateway 10.0.2.2
    next
  end
  config health-check
    edit "hq-probe"
      set server "10.0.1.2" "10.0.2.2"
      set interval 500
      set recoverytime 3
      set failtime 3
      set members 1 2
      config sla
        edit 1
          set latency-threshold 150
          set jitter-threshold 30
          set packetloss-threshold 2
        next
      end
    next
  end
  config service
    edit 1
      set name "voice-priority"
      set mode sla
      set dst "all"
      set src "all"
      config sla
        edit "hq-probe"
          set id 1
        next
      end
      set priority-members 1 2
    next
  end
end
```

Mirror this on FGT-2 with IPs reversed.

## Phase 3B — Syslog into the decision log

Configure both FortiGates to forward syslog to the backend VM:

```
config log syslogd setting
  set status enable
  set server "backend-vm.tanlab.lan"
  set port 514
  set format default
end
```

Then replace `backend/src/logs.js` with a syslog tailer that binds UDP 514, parses incoming FGT messages, and emits them as WebSocket `log` messages matching the existing shape.

## Exposing the backend

Two options:

**Option A: FortiGate VIP + DynDNS** (your preference per earlier conversation)

1. Configure a VIP on your FortiGate pointing to `backend-vm.tanlab.lan:8080`
2. Point `sdwan-sim.tanlab.net` at your DynDNS record
3. Get a Let's Encrypt cert via Cloudflare (for the WSS upgrade)
4. Firewall rule allowing 443/tcp inbound to the VIP

**Option B: Cloudflare Tunnel**

1. Install `cloudflared` on the backend VM
2. Create tunnel: `cloudflared tunnel create sdwan-sim`
3. Map hostname: `cloudflared tunnel route dns sdwan-sim sdwan-sim.example.com`
4. Configure tunnel to forward to `http://localhost:8080`
5. Cloudflare handles TLS automatically; WebSocket upgrade is supported natively

Either way, set the frontend to point at that hostname:

```bash
echo "VITE_WS_URL=wss://sdwan-sim.tanlab.net/ws" > frontend/.env.local
npm run build --prefix frontend
# Deploy frontend/dist to Cloudflare Pages, Vercel, Netlify, or GitHub Pages
```

## Security considerations

- Backend SSH key to netem VM should have a restricted command set (sudoers NOPASSWD only for `tc`, nothing else)
- Add auth to the WebSocket endpoint before exposing publicly. A simple shared bearer token passed as a subprotocol or URL param is fine for v1
- Consider a rate limit on `set_impairment` if you ever open this to strangers — otherwise someone could pin your netem VM CPU

## FAQ

**Can I run this on a single Hyper-V host?** Yes — all four VMs fit comfortably on a modest host.

**Can I skip FortiGates and just use netem for demos?** Yes — that's Phase 2 without Phase 3. You'll lose the "real SD-WAN deciding" story but keep the "real packets degrading" story. Valid trade-off if you don't have FortiGate licenses handy.

**What FortiOS versions are supported?** Any version with SD-WAN zones and SLA-based service rules — roughly 6.4+. Tested against 7.2 and 7.4.

**Can the netem VM and backend VM be the same VM?** Technically yes, but separating them lets you restart one without the other. Worth the extra 1 GB RAM.
