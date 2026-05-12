<template>
  <div class="vm-card" :class="`vc-${vm.status}`">
    <div class="vc-head">
      <span class="vc-dot" :class="`vd-${vm.status}`" />
      <div class="vc-title">
        <span class="vc-name">{{ vm.name }}</span>
        <span class="vc-id-type">
          <span class="vc-id">#{{ vm.vmid }}</span>
          <span class="vc-type" :class="vm.type === 'lxc' ? 'vc-type-lxc' : ''">{{ vm.type.toUpperCase() }}</span>
        </span>
      </div>
      <div class="vc-actions">
        <button v-if="vm.status !== 'running'" class="va-btn va-start" @click="emit('action', 'start')" title="Démarrer"><Play :size="13" /></button>
        <template v-else>
          <button class="va-btn va-reboot" @click="emit('action', 'reboot')" title="Redémarrer"><RotateCcw :size="13" /></button>
          <button class="va-btn va-stop"   @click="emit('action', 'stop')"   title="Arrêter"><Square :size="13" /></button>
        </template>
      </div>
    </div>

    <!-- IP / état -->
    <div v-if="vm.ip" class="vc-ip">
      <span class="vc-ip-dot" />{{ vm.ip }}
    </div>
    <div v-else-if="vm.status === 'running'" class="vc-no-agent">Agent requis</div>
    <div v-else class="vc-stopped-lbl">Arrêtée</div>

    <template v-if="vm.status === 'running'">
      <div class="vc-stats">
        <!-- CPU -->
        <div class="vs-row">
          <Cpu :size="10" class="vs-ico vs-ico-c" />
          <div class="vs-track"><div class="vs-fill vs-fill-c" :style="{ width: cpuPct + '%' }" /></div>
          <span class="vs-val">{{ cpuPct }}% <span class="vs-cores">/ {{ vm.cpus }}c</span></span>
        </div>
        <!-- RAM -->
        <div class="vs-row">
          <MemoryStick :size="10" class="vs-ico vs-ico-m" />
          <div class="vs-track"><div class="vs-fill vs-fill-m" :style="{ width: ramPct + '%' }" /></div>
          <span class="vs-val">{{ fmtBytes(vm.mem) }} / {{ fmtBytes(vm.maxmem) }}</span>
        </div>
        <!-- Disque (LXC = used/total, QEMU avec agent = used/total, sinon taille allouée) -->
        <div v-if="diskPct !== null" class="vs-row">
          <HardDrive :size="10" class="vs-ico vs-ico-d" />
          <div class="vs-track"><div class="vs-fill vs-fill-d" :style="{ width: diskPct + '%' }" /></div>
          <span class="vs-val">{{ fmtBytes(vm.disk) }} / {{ fmtBytes(vm.maxdisk) }}</span>
        </div>
        <div v-else-if="vm.maxdisk > 0" class="vs-row">
          <HardDrive :size="10" class="vs-ico vs-ico-d" />
          <span class="vs-val vs-val-full">{{ fmtBytes(vm.maxdisk) }} alloués</span>
        </div>
        <!-- Réseau -->
        <div v-if="vm.netInRate > 0 || vm.netOutRate > 0" class="vs-row vs-net">
          <Network :size="10" class="vs-ico vs-ico-n" />
          <span class="vs-net-in">↓ {{ fmtRate(vm.netInRate) }}</span>
          <span class="vs-net-out">↑ {{ fmtRate(vm.netOutRate) }}</span>
        </div>
      </div>
      <div class="vc-uptime"><Clock :size="9" />{{ fmtUptime(vm.uptime) }}</div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Cpu, MemoryStick, Clock, Play, Square, RotateCcw, HardDrive, Network } from 'lucide-vue-next'
import type { PveVM } from '@/stores/proxmox'

const props = defineProps<{ vm: PveVM }>()
const emit = defineEmits<{ action: [act: string] }>()

function fmtBytes(b: number): string {
  if (b >= 1073741824) return `${(b / 1073741824).toFixed(1)} Go`
  if (b >= 1048576)    return `${(b / 1048576).toFixed(0)} Mo`
  return `${(b / 1024).toFixed(0)} Ko`
}
function fmtUptime(s: number): string {
  if (!s) return '—'
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60)
  if (d > 0) return `${d}j ${h}h`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}
function fmtRate(bps: number): string {
  if (bps >= 1048576) return `${(bps / 1048576).toFixed(1)} Mo/s`
  if (bps >= 1024)    return `${(bps / 1024).toFixed(0)} Ko/s`
  return `${bps.toFixed(0)} o/s`
}

const cpuPct  = computed(() => (props.vm.cpu * 100).toFixed(1))
const ramPct  = computed(() => props.vm.maxmem > 0 ? ((props.vm.mem / props.vm.maxmem) * 100).toFixed(0) : '0')
const diskPct = computed(() => {
  if (props.vm.maxdisk <= 0 || props.vm.disk <= 0) return null
  return ((props.vm.disk / props.vm.maxdisk) * 100).toFixed(0)
})
</script>

<style scoped>
.vm-card {
  border-radius: 14px; padding: .75rem .9rem;
  background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.07);
  display: flex; flex-direction: column; gap: .42rem;
  transition: border-color .2s;
}
.vc-running { border-color: rgba(15,212,107,.2); background: rgba(15,212,107,.03); }
.vc-paused  { border-color: rgba(var(--amber-rgb),.2); }

.vc-head { display: flex; align-items: center; gap: .42rem; }
.vc-dot  { width: 9px; height: 9px; border-radius: 50%; flex-shrink: 0; }
.vd-running { background: var(--emerald); box-shadow: 0 0 7px rgba(15,212,107,.6); }
.vd-stopped { background: rgba(255,255,255,.18); }
.vd-paused  { background: rgb(var(--amber-rgb)); }

.vc-title { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: .06rem; }
.vc-name  { font-size: .88rem; font-weight: 700; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.vc-id-type { display: flex; align-items: center; gap: .3rem; }
.vc-id   { font-size: .6rem; color: var(--faint); font-variant-numeric: tabular-nums; }
.vc-type {
  font-size: .5rem; font-weight: 800; letter-spacing: .06em;
  padding: .05rem .3rem; border-radius: 4px;
  background: rgba(var(--violet-rgb),.15); color: rgb(var(--violet-rgb));
}
.vc-type-lxc { background: rgba(56,189,248,.13); color: rgb(56,189,248); }

.vc-actions { display: flex; gap: .28rem; flex-shrink: 0; }
.va-btn {
  width: 32px; height: 32px; border-radius: 9px;
  border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.06);
  display: flex; align-items: center; justify-content: center;
  color: var(--muted); cursor: pointer; transition: all .12s;
}
.va-btn:hover { background: rgba(255,255,255,.14); color: var(--ink); }
.va-start  { background: rgba(15,212,107,.12); border-color: rgba(15,212,107,.3); color: var(--emerald); }
.va-start:hover  { background: rgba(15,212,107,.24); }
.va-reboot:hover { background: rgba(56,189,248,.15); border-color: rgba(56,189,248,.32); color: rgb(56,189,248); }
.va-stop:hover   { background: rgba(239,68,68,.15);  border-color: rgba(239,68,68,.3);  color: #f87171; }

.vc-ip {
  display: flex; align-items: center; gap: .32rem;
  font-size: .72rem; color: var(--muted); font-variant-numeric: tabular-nums;
  font-family: 'Courier New', monospace;
}
.vc-ip-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--emerald); flex-shrink: 0; }
.vc-stopped-lbl { font-size: .72rem; color: var(--faint); }
.vc-no-agent    { font-size: .67rem; color: var(--faint); font-style: italic; }

.vc-stats { display: flex; flex-direction: column; gap: .3rem; }
.vs-row { display: flex; align-items: center; gap: .3rem; }
.vs-ico   { flex-shrink: 0; }
.vs-ico-c { color: rgb(var(--violet-rgb)); }
.vs-ico-m { color: rgb(56,189,248); }
.vs-ico-d { color: rgb(var(--amber-rgb)); }
.vs-ico-n { color: var(--emerald); }
.vs-track { flex: 1; height: 4px; border-radius: 2px; background: rgba(255,255,255,.07); overflow: hidden; }
.vs-fill  { height: 100%; border-radius: 2px; transition: width .5s ease; }
.vs-fill-c { background: linear-gradient(to right, rgba(var(--violet-rgb),.5), rgb(var(--violet-rgb))); }
.vs-fill-m { background: linear-gradient(to right, rgba(56,189,248,.5), rgb(56,189,248)); }
.vs-fill-d { background: linear-gradient(to right, rgba(var(--amber-rgb),.5), rgb(var(--amber-rgb))); }
.vs-val { font-size: .65rem; color: var(--muted); font-variant-numeric: tabular-nums; flex-shrink: 0; min-width: 70px; text-align: right; }
.vs-cores { font-size: .58rem; color: var(--faint); font-weight: 600; }
.vs-val-full { flex: 1; text-align: right; min-width: 0; }

.vs-net { gap: .4rem; }
.vs-net-in  { font-size: .65rem; font-weight: 700; color: var(--emerald); font-variant-numeric: tabular-nums; }
.vs-net-out { font-size: .65rem; font-weight: 700; color: rgb(var(--amber-rgb)); font-variant-numeric: tabular-nums; }

.vc-uptime { display: flex; align-items: center; gap: .22rem; font-size: .62rem; color: var(--faint); }
</style>
