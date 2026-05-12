<template>
  <div class="pxv">

    <!-- ═══════════ HEADER NODE ═══════════ -->
    <div class="pxv-head">

      <!-- Identité + statut -->
      <div class="node-identity">
        <div class="node-name-row">
          <Server :size="16" class="node-ico" />
          <span class="node-name">proxmox-home</span>
          <span class="node-status-badge" :class="px.nodeOnline ? 'nsb-ok' : 'nsb-off'">
            <span class="nsb-dot" />
            {{ px.nodeOnline ? 'EN LIGNE' : 'HORS LIGNE' }}
          </span>
        </div>
        <div v-if="px.nodeOnline && px.node" class="node-uptime">
          <Clock :size="10" />{{ fmtUptime(px.node.uptime) }}
        </div>
      </div>

      <!-- Métriques node (si online) -->
      <template v-if="px.nodeOnline && px.node">
        <div class="node-metrics">
          <div class="nm-item">
            <div class="nm-label"><Cpu :size="11" />CPU</div>
            <div class="nm-bar-wrap">
              <div class="nm-bar nm-bar-cpu" :style="{ width: `${(px.node.cpu * 100).toFixed(0)}%` }" />
            </div>
            <span class="nm-val">{{ (px.node.cpu * 100).toFixed(1) }}%</span>
          </div>
          <div class="nm-item">
            <div class="nm-label"><Database :size="11" />RAM</div>
            <div class="nm-bar-wrap">
              <div class="nm-bar nm-bar-ram" :style="{ width: `${px.node.maxmem > 0 ? (px.node.mem / px.node.maxmem * 100).toFixed(0) : 0}%` }" />
            </div>
            <span class="nm-val">{{ fmtBytes(px.node.mem) }} / {{ fmtBytes(px.node.maxmem) }}</span>
          </div>
          <div class="nm-item">
            <div class="nm-label"><HardDrive :size="11" />Disque</div>
            <div class="nm-bar-wrap">
              <div class="nm-bar nm-bar-disk" :style="{ width: `${px.node.diskTotal > 0 ? (px.node.diskUsed / px.node.diskTotal * 100).toFixed(0) : 0}%` }" />
            </div>
            <span class="nm-val">{{ fmtBytes(px.node.diskUsed) }} / {{ fmtBytes(px.node.diskTotal) }}</span>
          </div>
          <div class="nm-item nm-net">
            <div class="nm-label"><Activity :size="11" />Réseau</div>
            <div class="nm-net-vals">
              <span class="nv-in">↓ {{ fmtRate(px.node.netInRate) }}</span>
              <span class="nv-out">↑ {{ fmtRate(px.node.netOutRate) }}</span>
            </div>
          </div>
        </div>
      </template>

      <div class="head-spacer" />

      <!-- Actions node -->
      <div class="node-actions">
        <button v-if="!px.nodeOnline" class="na-btn na-wol" @click="doWol" :disabled="wolSent">
          <Zap :size="14" />{{ wolSent ? 'Envoyé !' : 'Démarrer' }}
        </button>
        <template v-else>
          <button class="na-btn na-reboot" @click="confirmNode('reboot')">
            <RotateCcw :size="13" />Redémarrer
          </button>
          <button class="na-btn na-shutdown" @click="confirmNode('shutdown')">
            <PowerOff :size="13" />Éteindre
          </button>
        </template>
        <button v-if="px.loading" class="na-btn na-ghost" disabled>
          <RefreshCw :size="13" class="spin" />
        </button>
      </div>
    </div>

    <!-- ═══════════ OFFLINE ═══════════ -->
    <div v-if="!px.loading && px.error && !px.nodeOnline" class="pxv-offline">
      <ServerOff :size="52" />
      <span>Node inaccessible</span>
      <p>{{ px.error }}</p>
      <button class="na-btn na-wol" @click="doWol" :disabled="wolSent">
        <Zap :size="14" />{{ wolSent ? 'Paquet envoyé…' : 'Wake-on-LAN' }}
      </button>
    </div>

    <!-- ═══════════ CORPS PRINCIPAL ═══════════ -->
    <div v-else-if="!px.loading || px.vms.length" class="pxv-body">

      <!-- ── GAUCHE : Proxmox (VMs + LXC) ── -->
      <div class="pxv-col pxv-col-proxmox">

        <!-- VMs QEMU -->
        <section class="col-section">
          <div class="col-header">
            <Box :size="13" class="ch-ico ch-ico-vm" />
            <span class="ch-title">Machines Virtuelles</span>
            <span class="ch-pill">{{ px.qemuVms.length }}</span>
            <span class="ch-run">{{ px.qemuVms.filter(v => v.status === 'running').length }} actives</span>
          </div>
          <div v-if="!px.qemuVms.length" class="col-empty">Aucune VM configurée</div>
          <div v-else class="vm-list">
            <VmCard v-for="vm in px.qemuVms" :key="vm.vmid" :vm="vm"
              @action="(act) => handleVmAction('qemu', vm, act)"
            />
          </div>
        </section>

        <!-- LXC -->
        <section class="col-section">
          <div class="col-header">
            <Layers :size="13" class="ch-ico ch-ico-lxc" />
            <span class="ch-title">Conteneurs LXC</span>
            <span class="ch-pill">{{ px.lxcList.length }}</span>
            <span class="ch-run">{{ px.lxcList.filter(v => v.status === 'running').length }} actifs</span>
          </div>
          <div v-if="!px.lxcList.length" class="col-empty">Aucun conteneur LXC</div>
          <div v-else class="vm-list">
            <VmCard v-for="ct in px.lxcList" :key="ct.vmid" :vm="ct"
              @action="(act) => handleVmAction('lxc', ct, act)"
            />
          </div>
        </section>

      </div>

      <!-- ── DROITE : Docker ── -->
      <div class="pxv-col pxv-col-docker">
        <div class="col-header">
          <Container :size="13" class="ch-ico ch-ico-docker" />
          <span class="ch-title">Docker</span>
          <template v-if="dk.online">
            <span class="ch-pill">{{ dk.containers.length }}</span>
            <span class="ch-run">{{ dk.running.length }} actifs</span>
          </template>
          <span v-else-if="dk.error" class="ch-err">Hors ligne</span>
        </div>

        <div v-if="dk.loading" class="col-empty">Connexion…</div>
        <div v-else-if="dk.error" class="docker-offline">
          <Container :size="36" class="do-ico" />
          <span>Docker inaccessible</span>
          <p>{{ dk.error }}</p>
        </div>
        <div v-else-if="!dk.containers.length" class="col-empty">Aucun conteneur</div>
        <div v-else class="vm-list">
          <DockerCard v-for="ct in dk.containers" :key="ct.id" :container="ct"
            @action="(act) => dk.action(ct.id, act as 'start' | 'stop' | 'restart')"
          />
        </div>
      </div>

    </div>

    <div v-else class="pxv-loading">
      <RefreshCw :size="28" class="spin" /><span>Connexion à Proxmox…</span>
    </div>

    <!-- ═══════════ CONFIRM ═══════════ -->
    <Transition name="modal-fade">
      <div v-if="confirmPending" class="modal-overlay" @click.self="confirmPending = null">
        <div class="confirm-box">
          <AlertTriangle :size="28" class="cf-ico" :class="confirmPending.danger ? 'cf-ico-red' : 'cf-ico-amber'" />
          <p class="cf-title">{{ confirmPending.title }}</p>
          <p class="cf-sub">{{ confirmPending.sub }}</p>
          <div class="cf-btns">
            <button class="na-btn na-ghost" @click="confirmPending = null">Annuler</button>
            <button class="na-btn" :class="confirmPending.danger ? 'na-shutdown' : 'na-reboot'" @click="doConfirm">
              {{ confirmPending.label }}
            </button>
          </div>
        </div>
      </div>
    </Transition>

  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import {
  Server, Cpu, Database, Clock, RefreshCw, Zap,
  Box, Layers, Activity, RotateCcw, AlertTriangle,
  ServerOff, PowerOff, HardDrive, Container,
} from 'lucide-vue-next'
import { useProxmoxStore } from '@/stores/proxmox'
import { useDockerStore } from '@/stores/docker'
import type { PveVM } from '@/stores/proxmox'
import VmCard from '@/components/VmCard.vue'
import DockerCard from '@/components/DockerCard.vue'

const px = useProxmoxStore()
const dk = useDockerStore()

// ── Formatters ────────────────────────────────────────────────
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

// ── WoL ──────────────────────────────────────────────────────
const wolSent = ref(false)
async function doWol() {
  await px.wol()
  wolSent.value = true
  setTimeout(() => { wolSent.value = false }, 8000)
}

// ── Confirm dialog ────────────────────────────────────────────
interface ConfirmState {
  title: string; sub: string; label: string; danger: boolean
  fn: () => void
}
const confirmPending = ref<ConfirmState | null>(null)

function confirmNode(act: 'reboot' | 'shutdown') {
  if (act === 'reboot') {
    confirmPending.value = {
      title: 'Redémarrer le serveur Proxmox ?',
      sub: 'Toutes les VMs et conteneurs seront coupés proprement.',
      label: 'Redémarrer', danger: false,
      fn: () => px.nodeAction('reboot'),
    }
  } else {
    confirmPending.value = {
      title: 'Éteindre le serveur Proxmox ?',
      sub: 'Le serveur sera mis hors tension. Utilisez WoL pour le rallumer.',
      label: 'Éteindre', danger: true,
      fn: () => px.nodeAction('shutdown'),
    }
  }
}

function handleVmAction(type: 'qemu' | 'lxc', vm: PveVM, act: string) {
  if (act === 'start') { px.action(type, vm.vmid, 'start'); return }
  if (act === 'reboot') {
    confirmPending.value = {
      title: `Redémarrer « ${vm.name} » ?`, sub: '', label: 'Redémarrer', danger: false,
      fn: () => px.action(type, vm.vmid, 'reboot'),
    }
    return
  }
  if (act === 'stop') {
    confirmPending.value = {
      title: `Arrêter « ${vm.name} » ?`, sub: 'Arrêt propre du système.', label: 'Arrêter', danger: true,
      fn: () => px.action(type, vm.vmid, 'shutdown'),
    }
  }
}

function doConfirm() {
  confirmPending.value?.fn()
  confirmPending.value = null
}

onMounted(() => { px.start(); dk.start() })
onUnmounted(() => { px.stop(); dk.stop() })
</script>

<style scoped>
/* ══ SHELL ══ */
.pxv { height: 100%; display: flex; flex-direction: column; overflow: hidden; }

/* ══ HEADER NODE ══ */
.pxv-head {
  display: flex; align-items: center; gap: .9rem;
  padding: .55rem 1rem; flex-shrink: 0;
  border-bottom: 1px solid rgba(255,255,255,.08);
  background: rgba(10,13,22,.85);
}
.node-identity { display: flex; flex-direction: column; gap: .18rem; flex-shrink: 0; }
.node-name-row { display: flex; align-items: center; gap: .45rem; }
.node-ico  { color: rgb(var(--violet-rgb)); }
.node-name { font-size: .9rem; font-weight: 800; color: var(--ink); }
.node-status-badge {
  display: flex; align-items: center; gap: .28rem;
  font-size: .58rem; font-weight: 800; letter-spacing: .07em;
  padding: .1rem .45rem; border-radius: 20px;
}
.nsb-ok  { background: rgba(15,212,107,.15); color: var(--emerald); border: 1px solid rgba(15,212,107,.3); }
.nsb-off { background: rgba(239,68,68,.12);  color: #f87171;        border: 1px solid rgba(239,68,68,.25); }
.nsb-dot { width: 5px; height: 5px; border-radius: 50%; background: currentColor; }
.node-uptime { display: flex; align-items: center; gap: .22rem; font-size: .65rem; color: var(--faint); }

.node-metrics { display: flex; gap: 1.1rem; align-items: center; flex: 1; }
.nm-item { display: flex; align-items: center; gap: .38rem; }
.nm-label { display: flex; align-items: center; gap: .22rem; font-size: .62rem; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: var(--faint); width: 42px; }
.nm-bar-wrap { width: 90px; height: 5px; border-radius: 3px; background: rgba(255,255,255,.07); overflow: hidden; }
.nm-bar { height: 100%; border-radius: 3px; transition: width .6s ease; }
.nm-bar-cpu  { background: linear-gradient(to right, rgba(var(--violet-rgb),.5), rgb(var(--violet-rgb))); }
.nm-bar-ram  { background: linear-gradient(to right, rgba(56,189,248,.5), rgb(56,189,248)); }
.nm-bar-disk { background: linear-gradient(to right, rgba(var(--amber-rgb),.5), rgb(var(--amber-rgb))); }
.nm-val { font-size: .68rem; font-weight: 600; color: var(--muted); white-space: nowrap; font-variant-numeric: tabular-nums; }

.nm-net { gap: .38rem; }
.nm-net-vals { display: flex; gap: .5rem; }
.nv-in  { font-size: .72rem; font-weight: 700; color: var(--emerald); font-variant-numeric: tabular-nums; }
.nv-out { font-size: .72rem; font-weight: 700; color: rgb(var(--amber-rgb)); font-variant-numeric: tabular-nums; }

.head-spacer { flex: 1; }
.node-actions { display: flex; gap: .38rem; flex-shrink: 0; }

.na-btn {
  display: flex; align-items: center; gap: .32rem;
  padding: .38rem .85rem; border-radius: 9px;
  font-size: .75rem; font-weight: 700; cursor: pointer; flex-shrink: 0;
  transition: all .15s; white-space: nowrap;
}
.na-btn:disabled { opacity: .5; cursor: not-allowed; }
.na-ghost    { background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.1);   color: var(--muted); }
.na-ghost:hover:not(:disabled) { background: rgba(255,255,255,.12); color: var(--ink); }
.na-wol      { background: rgba(var(--amber-rgb),.12); border: 1px solid rgba(var(--amber-rgb),.3); color: rgb(var(--amber-rgb)); }
.na-wol:hover:not(:disabled) { background: rgba(var(--amber-rgb),.22); }
.na-reboot   { background: rgba(56,189,248,.1); border: 1px solid rgba(56,189,248,.28); color: rgb(56,189,248); }
.na-reboot:hover:not(:disabled) { background: rgba(56,189,248,.2); }
.na-shutdown { background: rgba(239,68,68,.1); border: 1px solid rgba(239,68,68,.3); color: #f87171; }
.na-shutdown:hover:not(:disabled) { background: rgba(239,68,68,.2); }

/* ══ OFFLINE ══ */
.pxv-offline {
  flex: 1; display: flex; flex-direction: column; align-items: center;
  justify-content: center; gap: .8rem; color: #f87171;
}
.pxv-offline span { font-size: 1rem; font-weight: 700; }
.pxv-offline p    { font-size: .78rem; color: var(--faint); max-width: 340px; text-align: center; line-height: 1.4; }

.pxv-loading {
  flex: 1; display: flex; align-items: center; justify-content: center;
  gap: .6rem; color: var(--faint); font-size: .9rem;
}

/* ══ CORPS ══ */
.pxv-body {
  flex: 1; min-height: 0;
  display: grid; grid-template-columns: 1fr 1fr;
  gap: 0;
}

.pxv-col {
  display: flex; flex-direction: column;
  border-right: 1px solid rgba(255,255,255,.07);
  min-height: 0; overflow: hidden;
}
.pxv-col:last-child { border-right: none; }

/* Gauche Proxmox : 2 sections empilées */
.pxv-col-proxmox { overflow: hidden; }
.col-section {
  flex: 1; min-height: 0;
  display: flex; flex-direction: column;
  border-bottom: 1px solid rgba(255,255,255,.06);
}
.col-section:last-child { border-bottom: none; }

.col-header {
  display: flex; align-items: center; gap: .42rem;
  padding: .45rem .85rem;
  border-bottom: 1px solid rgba(255,255,255,.05);
  flex-shrink: 0;
  background: rgba(255,255,255,.02);
}
.ch-ico        { flex-shrink: 0; }
.ch-ico-vm     { color: rgb(var(--violet-rgb)); }
.ch-ico-lxc    { color: rgb(56,189,248); }
.ch-ico-docker { color: rgb(var(--amber-rgb)); }
.ch-title      { font-size: .68rem; font-weight: 700; text-transform: uppercase; letter-spacing: .07em; color: var(--muted); flex: 1; }
.ch-pill {
  font-size: .62rem; font-weight: 800;
  width: 20px; height: 20px; border-radius: 6px;
  background: rgba(255,255,255,.07); display: flex; align-items: center; justify-content: center;
  color: var(--ink);
}
.ch-run { font-size: .65rem; color: var(--emerald); font-weight: 600; }
.ch-err { font-size: .65rem; color: #f87171; font-weight: 600; }

.col-empty { padding: 1rem .85rem; font-size: .78rem; color: var(--faint); }

.vm-list {
  flex: 1; overflow-y: auto; padding: .45rem .6rem;
  display: flex; flex-direction: column; gap: .45rem;
}
.vm-list::-webkit-scrollbar { width: 3px; }
.vm-list::-webkit-scrollbar-thumb { background: rgba(255,255,255,.09); border-radius: 2px; }

/* Docker offline */
.docker-offline {
  flex: 1; display: flex; flex-direction: column; align-items: center;
  justify-content: center; gap: .6rem; color: var(--faint);
}
.docker-offline .do-ico { opacity: .25; }
.docker-offline span { font-size: .85rem; font-weight: 700; color: var(--muted); }
.docker-offline p    { font-size: .72rem; max-width: 260px; text-align: center; line-height: 1.4; }

/* ══ CONFIRM ══ */
.modal-overlay {
  position: fixed; inset: 0; z-index: 9000;
  background: rgba(0,0,0,.82); backdrop-filter: blur(4px);
  display: flex; align-items: center; justify-content: center;
}
.confirm-box {
  width: 340px; border-radius: 20px;
  background: rgba(10,12,22,.97);
  border: 1px solid rgba(255,255,255,.1);
  box-shadow: 0 32px 80px rgba(0,0,0,.9), inset 0 1px 0 rgba(255,255,255,.06);
  padding: 1.8rem 1.5rem 1.4rem;
  display: flex; flex-direction: column; align-items: center; gap: .65rem; text-align: center;
}
.cf-ico       { margin-bottom: .2rem; }
.cf-ico-amber { color: rgb(var(--amber-rgb)); }
.cf-ico-red   { color: #f87171; }
.cf-title { font-size: 1rem; font-weight: 700; color: var(--ink); }
.cf-sub   { font-size: .8rem; color: var(--muted); min-height: 1rem; }
.cf-btns  { display: flex; gap: .5rem; width: 100%; margin-top: .2rem; }
.cf-btns .na-btn { flex: 1; justify-content: center; }

/* ══ TRANSITIONS ══ */
.modal-fade-enter-active { transition: all .22s cubic-bezier(.34,1.56,.64,1); }
.modal-fade-leave-active { transition: all .15s ease; }
.modal-fade-enter-from { opacity: 0; transform: scale(.92); }
.modal-fade-leave-to   { opacity: 0; }

@keyframes spin { to { transform: rotate(360deg); } }
.spin { animation: spin 1s linear infinite; }
</style>
