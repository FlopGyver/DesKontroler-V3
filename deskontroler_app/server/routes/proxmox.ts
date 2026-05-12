import { Router } from 'express'
import https       from 'node:https'
import dgram       from 'node:dgram'
import { readConfig } from './config'

const router = Router()

// ── Config ────────────────────────────────────────────────────
function getCfg() {
  const s = readConfig().settings ?? {}
  return {
    url:       ((s.proxmox_url       as string) || 'https://192.168.1.250:8006').replace(/\/$/, ''),
    node:      ((s.proxmox_node      as string) || 'proxmox-home'),
    tokenId:   ((s.proxmox_token_id  as string) || 'root@pam!DesKontroler'),
    tokenSec:  ((s.proxmox_token_sec as string) || 'PROXMOX_TOKEN_REMOVED'),
    wolMac:    ((s.proxmox_wol_mac   as string) || 'XX:XX:XX:XX:XX:XX'),
    broadcast: ((s.proxmox_broadcast as string) || '192.168.1.255'),
  }
}

// ── HTTPS helper ──────────────────────────────────────────────
function pveRequest(method: string, path: string, body?: Record<string, string>): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const cfg     = getCfg()
    const base    = new URL(cfg.url)
    const bodyStr = body ? new URLSearchParams(body).toString() : ''

    const opts: https.RequestOptions = {
      hostname: base.hostname,
      port:     Number(base.port) || 8006,
      path:     `/api2/json${path}`,
      method,
      headers:  {
        Authorization: `PVEAPIToken=${cfg.tokenId}=${cfg.tokenSec}`,
        ...(bodyStr ? {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': Buffer.byteLength(bodyStr),
        } : {}),
      },
      rejectUnauthorized: false,
    }

    const req = https.request(opts, (res) => {
      let buf = ''
      res.on('data', (c: string) => { buf += c })
      res.on('end', () => {
        try { resolve(JSON.parse(buf) as Record<string, unknown>) }
        catch { reject(new Error('Invalid JSON from Proxmox')) }
      })
    })
    req.on('error', reject)
    if (bodyStr) req.write(bodyStr)
    req.end()
  })
}

// ── Fetch IP for a running LXC ────────────────────────────────
// Proxmox LXC interfaces: { name, inet: "192.168.x.x/24" }
async function getLxcIp(node: string, vmid: number): Promise<string | null> {
  try {
    const r = await pveRequest('GET', `/nodes/${node}/lxc/${vmid}/interfaces`)
    const ifaces = (r.data ?? r) as { name: string; inet?: string }[]
    for (const iface of ifaces) {
      if (iface.name === 'lo') continue
      if (iface.inet) {
        const ip = iface.inet.split('/')[0]
        if (!ip.startsWith('127.') && !ip.startsWith('169.254.')) return ip
      }
    }
    return null
  } catch { return null }
}

// ── Fetch IP for a running QEMU VM (requires guest agent) ─────
async function getVmIp(node: string, vmid: number): Promise<string | null> {
  try {
    const r = await pveRequest('GET', `/nodes/${node}/qemu/${vmid}/agent/network-get-interfaces`)
    const result = ((r.data as Record<string, unknown>)?.result ?? []) as {
      name: string
      'ip-addresses'?: { 'ip-address': string; 'ip-address-type': string }[]
    }[]
    for (const iface of result) {
      if (iface.name === 'lo' || iface.name === 'loopback') continue
      const v4 = iface['ip-addresses']?.find(a =>
        a['ip-address-type'] === 'ipv4' &&
        !a['ip-address'].startsWith('127.') &&
        !a['ip-address'].startsWith('169.254.')
      )
      if (v4) return v4['ip-address']
    }
    return null
  } catch { return null }
}

// ── Fetch disk usage for a running QEMU VM (requires guest agent) ──
async function getVmFsInfo(node: string, vmid: number): Promise<{ used: number; total: number } | null> {
  try {
    const r = await pveRequest('GET', `/nodes/${node}/qemu/${vmid}/agent/get-fsinfo`)
    const fsList = ((r.data as Record<string, unknown>)?.result ?? []) as {
      mountpoint: string; 'total-bytes': number; 'used-bytes': number
    }[]
    const root = fsList.find(f => f.mountpoint === '/')
    if (root) return { used: root['used-bytes'], total: root['total-bytes'] }
    return null
  } catch { return null }
}

// ── Per-VM network rate tracking ──────────────────────────────
const _vmNetPrev = new Map<number, { ts: number; netin: number; netout: number }>()

// ── Node-level network rate tracking ─────────────────────────
let _prevNet: { ts: number; netin: number; netout: number } | null = null

// ── Wake-on-LAN ───────────────────────────────────────────────
function sendWoL(mac: string, broadcast: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const bytes = mac.split(':').map(h => parseInt(h, 16))
    if (bytes.length !== 6) { reject(new Error('MAC invalide')); return }
    const buf = Buffer.alloc(102)
    buf.fill(0xff, 0, 6)
    for (let i = 0; i < 16; i++) {
      for (let j = 0; j < 6; j++) buf[6 + i * 6 + j] = bytes[j]
    }
    const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true })
    sock.once('error', reject)
    sock.bind(() => {
      sock.setBroadcast(true)
      sock.send(buf, 0, buf.length, 9, broadcast, (err) => {
        sock.close()
        err ? reject(err) : resolve()
      })
    })
  })
}

// ── GET /api/proxmox/status ───────────────────────────────────
router.get('/status', async (_req, res) => {
  try {
    const { node } = getCfg()

    const [nodeRes, vmsRes, lxcRes, netRes] = await Promise.all([
      pveRequest('GET', `/nodes/${node}/status`),
      pveRequest('GET', `/nodes/${node}/qemu`),
      pveRequest('GET', `/nodes/${node}/lxc`),
      pveRequest('GET', `/nodes/${node}/netstat`).catch(() => ({ data: [] })),
    ])

    const nodeData = (nodeRes.data ?? nodeRes) as Record<string, unknown>
    const vmsData  = ((vmsRes.data ?? vmsRes) as unknown[]) ?? []
    const lxcData  = ((lxcRes.data ?? lxcRes) as unknown[]) ?? []

    // Node network rates
    const netIfaces = ((netRes.data ?? netRes) as { dev: string; in: number; out: number }[]) ?? []
    const main = netIfaces.find(i => i.dev === 'vmbr0') ?? netIfaces.find(i => i.dev !== 'lo')
    let netInRate = 0, netOutRate = 0
    if (main) {
      const now = Date.now()
      if (_prevNet) {
        const dt = (now - _prevNet.ts) / 1000
        if (dt > 0) {
          netInRate  = Math.max(0, (main.in  - _prevNet.netin)  / dt)
          netOutRate = Math.max(0, (main.out - _prevNet.netout) / dt)
        }
      }
      _prevNet = { ts: now, netin: main.in, netout: main.out }
    }

    // Per-VM network rates (netin/netout are cumulative bytes from the list API)
    const nowMs = Date.now()
    const computeVmRates = (arr: Record<string, unknown>[]) => {
      for (const vm of arr) {
        const vmid   = vm.vmid as number
        const netin  = (vm.netin  as number) || 0
        const netout = (vm.netout as number) || 0
        const prev   = _vmNetPrev.get(vmid)
        if (prev) {
          const dt = (nowMs - prev.ts) / 1000
          vm.net_in_rate  = dt > 0 ? Math.max(0, (netin  - prev.netin)  / dt) : 0
          vm.net_out_rate = dt > 0 ? Math.max(0, (netout - prev.netout) / dt) : 0
        } else {
          vm.net_in_rate  = 0
          vm.net_out_rate = 0
        }
        _vmNetPrev.set(vmid, { ts: nowMs, netin, netout })
      }
    }
    computeVmRates(vmsData as Record<string, unknown>[])
    computeVmRates(lxcData as Record<string, unknown>[])

    // IPs + QEMU disk usage in parallel for running machines
    const runningVms = (vmsData as Record<string, unknown>[]).filter(v => v.status === 'running')
    const runningLxc = (lxcData as Record<string, unknown>[]).filter(v => v.status === 'running')

    const [vmIps, lxcIps, vmFsInfos] = await Promise.all([
      Promise.all(runningVms.map(v => getVmIp(node, v.vmid as number).then(ip => ({ vmid: v.vmid, ip })))),
      Promise.all(runningLxc.map(v => getLxcIp(node, v.vmid as number).then(ip => ({ vmid: v.vmid, ip })))),
      Promise.all(runningVms.map(v => getVmFsInfo(node, v.vmid as number).then(info => ({ vmid: v.vmid, info })))),
    ])

    const vmIpMap  = Object.fromEntries(vmIps.map(e  => [e.vmid, e.ip]))
    const lxcIpMap = Object.fromEntries(lxcIps.map(e => [e.vmid, e.ip]))
    const vmFsMap  = Object.fromEntries(vmFsInfos.map(e => [e.vmid, e.info]))

    const rootfs = nodeData.rootfs as Record<string, number> | undefined

    res.json({
      node: {
        ...nodeData,
        net_in_rate:  netInRate,
        net_out_rate: netOutRate,
        disk_used:    rootfs?.used  ?? 0,
        disk_total:   rootfs?.total ?? 0,
      },
      vms: (vmsData as Record<string, unknown>[]).map(v => ({
        ...v,
        ip:   vmIpMap[v.vmid as number]  ?? null,
        // Override disk with agent-reported used bytes (more accurate than cumulative I/O)
        disk: vmFsMap[v.vmid as number]?.used ?? 0,
      })),
      lxc: (lxcData as Record<string, unknown>[]).map(v => ({
        ...v,
        ip: lxcIpMap[v.vmid as number] ?? null,
        // disk field from LXC list API is already used bytes — keep it
      })),
    })
  } catch (err) {
    console.error('[Proxmox] status error:', err)
    res.status(502).json({ error: String(err) })
  }
})

// ── POST /api/proxmox/action — VMs & LXC ─────────────────────
router.post('/action', async (req, res) => {
  const { type, vmid, action } = req.body as { type?: string; vmid?: number; action?: string }

  if (!type || !vmid || !action) { res.status(400).json({ error: 'Paramètres manquants' }); return }
  if (!['qemu', 'lxc'].includes(type)) { res.status(400).json({ error: 'Type invalide' }); return }
  if (!['start', 'stop', 'reboot', 'shutdown'].includes(action)) { res.status(400).json({ error: 'Action invalide' }); return }

  try {
    const { node } = getCfg()
    const result = await pveRequest('POST', `/nodes/${node}/${type}/${vmid}/status/${action}`)
    res.json({ ok: true, result })
  } catch (err) {
    console.error('[Proxmox] action error:', err)
    res.status(502).json({ error: String(err) })
  }
})

// ── POST /api/proxmox/node-action — reboot/shutdown du node ──
router.post('/node-action', async (req, res) => {
  const { action } = req.body as { action?: string }
  if (!action || !['reboot', 'shutdown'].includes(action)) {
    res.status(400).json({ error: 'Action invalide (reboot | shutdown)' }); return
  }
  try {
    const { node } = getCfg()
    const result = await pveRequest('POST', `/nodes/${node}/status`, { command: action })
    res.json({ ok: true, result })
  } catch (err) {
    console.error('[Proxmox] node-action error:', err)
    res.status(502).json({ error: String(err) })
  }
})

// ── POST /api/proxmox/wol ─────────────────────────────────────
router.post('/wol', async (_req, res) => {
  try {
    const { wolMac, broadcast } = getCfg()
    await sendWoL(wolMac, broadcast)
    res.json({ ok: true })
  } catch (err) {
    console.error('[Proxmox] WoL error:', err)
    res.status(500).json({ error: String(err) })
  }
})

export { router as proxmoxRouter }
