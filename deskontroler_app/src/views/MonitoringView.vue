<template>
  <div class="mnv">

    <!-- ═══════════ ONGLETS ═══════════ -->
    <nav class="mnv-tabs">
      <button
        v-for="tab in TABS" :key="tab.id"
        class="mnv-tab" :class="[`tab-${tab.id}`, { active: active === tab.id }]"
        @click="active = tab.id"
      >
        <component :is="tab.icon" :size="15" />
        <span class="tab-label">{{ tab.label }}</span>
        <span class="tab-dot" :class="tabDot(tab.id)" />
      </button>
    </nav>

    <!-- ═══════════ PROXMOX ═══════════ -->
    <div v-show="active === 'proxmox'" class="mnv-panel">

      <!-- Tuile nœud pleine largeur -->
      <div class="node-tile" :class="px.nodeOnline ? 'tile-online' : 'tile-offline'">
        <div class="tile-top">
          <div class="tile-identity">
            <div class="tile-status-dot" :class="px.nodeOnline ? 'sd-ok' : 'sd-off'" />
            <span class="tile-name">proxmox-home</span>
            <span class="tile-badge" :class="px.nodeOnline ? 'badge-ok' : 'badge-off'">
              {{ px.nodeOnline ? 'EN LIGNE' : 'HORS LIGNE' }}
            </span>
            <span v-if="px.node" class="tile-uptime">
              <Clock :size="11" />{{ fmtUptime(px.node.uptime) }}
            </span>
          </div>
          <div class="tile-actions">
            <button v-if="!px.nodeOnline" class="act-btn act-wol" @click="doWol" :disabled="wolSent">
              <Zap :size="13" />{{ wolSent ? 'Envoyé !' : 'Wake-on-LAN' }}
            </button>
            <template v-else>
              <button class="act-btn act-reboot"   @click="confirmNode('reboot')"><RotateCcw :size="13" />Redémarrer</button>
              <button class="act-btn act-shutdown" @click="confirmNode('shutdown')"><PowerOff :size="13" />Éteindre</button>
            </template>
          </div>
        </div>

        <div v-if="px.nodeOnline && px.node" class="tile-metrics">
          <div class="tile-metric">
            <div class="metric-label"><Cpu :size="12" />CPU</div>
            <div class="metric-bar-wrap"><div class="metric-bar bar-cpu" :class="{ 'bar-alert': isHigh(px.node.cpu) }" :style="{ width: pct(px.node.cpu) }" /></div>
            <span class="metric-val" :class="{ 'val-alert': isHigh(px.node.cpu) }">{{ (px.node.cpu * 100).toFixed(1) }}%</span>
            <span class="metric-sub">
              {{ px.node.cpuCores !== px.node.maxcpu
                  ? `${px.node.cpuCores}C / ${px.node.maxcpu}T`
                  : `${px.node.maxcpu} cœurs` }}
            </span>
          </div>
          <div class="tile-metric">
            <div class="metric-label"><MemoryStick :size="12" />RAM</div>
            <div class="metric-bar-wrap"><div class="metric-bar bar-ram" :class="{ 'bar-alert': isHigh(px.node.mem, px.node.maxmem) }" :style="{ width: pct(px.node.mem, px.node.maxmem) }" /></div>
            <span class="metric-val" :class="{ 'val-alert': isHigh(px.node.mem, px.node.maxmem) }">{{ fmtBytes(px.node.mem) }}</span>
            <span class="metric-sub">/ {{ fmtBytes(px.node.maxmem) }}</span>
          </div>
          <div class="tile-metric">
            <div class="metric-label"><HardDrive :size="12" />Disque</div>
            <div class="metric-bar-wrap"><div class="metric-bar bar-disk" :class="{ 'bar-alert': isHigh(px.node.diskUsed, px.node.diskTotal) }" :style="{ width: pct(px.node.diskUsed, px.node.diskTotal) }" /></div>
            <span class="metric-val" :class="{ 'val-alert': isHigh(px.node.diskUsed, px.node.diskTotal) }">{{ fmtBytes(px.node.diskUsed) }}</span>
            <span class="metric-sub">/ {{ fmtBytes(px.node.diskTotal) }}</span>
          </div>
          <div class="tile-metric tile-metric-net">
            <div class="metric-label"><Activity :size="12" />Réseau</div>
            <span class="net-in">↓ {{ fmtRate(px.node.netInRate) }}</span>
            <span class="net-out">↑ {{ fmtRate(px.node.netOutRate) }}</span>
          </div>
        </div>

        <!-- Offline -->
        <div v-else-if="!px.loading && px.error" class="tile-err">
          <ServerOff :size="16" />{{ px.error }}
        </div>
      </div>

      <!-- Colonnes VMs / LXC -->
      <div v-if="px.nodeOnline || px.vms.length" class="pxv-cols">
        <section class="pxv-col">
          <div class="sec-hdr">
            <Box :size="13" class="sec-ico ico-vm" />
            <span class="sec-title">Machines Virtuelles</span>
            <span class="sec-count">{{ px.qemuVms.filter(v=>v.status==='running').length }}<span class="sec-total">/{{ px.qemuVms.length }}</span></span>
          </div>
          <div class="cards-scroll">
            <div v-if="!px.qemuVms.length" class="sec-empty">Aucune VM</div>
            <VmCard v-for="vm in px.qemuVms" :key="vm.vmid" :vm="vm"
              @action="act => handleVmAction('qemu', vm, act)" />
          </div>
        </section>
        <section class="pxv-col">
          <div class="sec-hdr">
            <Layers :size="13" class="sec-ico ico-lxc" />
            <span class="sec-title">Conteneurs LXC</span>
            <span class="sec-count">{{ px.lxcList.filter(v=>v.status==='running').length }}<span class="sec-total">/{{ px.lxcList.length }}</span></span>
          </div>
          <div class="cards-scroll">
            <div v-if="!px.lxcList.length" class="sec-empty">Aucun LXC</div>
            <VmCard v-for="ct in px.lxcList" :key="ct.vmid" :vm="ct"
              @action="act => handleVmAction('lxc', ct, act)" />
          </div>
        </section>
      </div>
      <div v-else-if="px.loading" class="mnv-loading"><RefreshCw :size="22" class="spin" /><span>Connexion…</span></div>
      <div v-else class="mnv-empty-state">
        <ServerOff :size="48" class="es-ico" />
        <span class="es-title">Node inaccessible</span>
        <p class="es-sub">{{ px.error }}</p>
        <button class="act-btn act-wol" @click="doWol" :disabled="wolSent"><Zap :size="13" />Wake-on-LAN</button>
      </div>

    </div>

    <!-- ═══════════ DOCKER ═══════════ -->
    <div v-show="active === 'docker'" class="mnv-panel">

      <div class="panel-bar">
        <Container :size="17" class="pb-ico pb-docker" />
        <span class="pb-title">Docker</span>
        <template v-if="dk.configured && !dk.error">
          <span class="pb-stat pb-run">{{ dk.running.length }} actifs</span>
          <span class="pb-sep">/</span>
          <span class="pb-stat pb-tot">{{ dk.containers.length }} total</span>
        </template>
        <div class="pb-spacer" />
        <button v-if="dk.configured" class="icon-btn" @click="dk.load()" :disabled="dk.loading" title="Rafraîchir">
          <RefreshCw :size="15" :class="{ spin: dk.loading }" />
        </button>
      </div>

      <!-- Non configuré -->
      <div v-if="!dk.configured" class="setup-card">
        <div class="setup-icon"><Container :size="36" /></div>
        <h3 class="setup-title">Docker non configuré</h3>
        <p class="setup-desc">Ajoutez l'URL de l'API Docker dans les paramètres pour afficher vos conteneurs.</p>
        <code class="setup-code">docker_url = http://&lt;host&gt;:2375</code>
        <p class="setup-hint">Assurez-vous que l'API Docker Remote est activée sur votre hôte.</p>
      </div>

      <!-- Erreur de connexion -->
      <div v-else-if="dk.error" class="error-card">
        <AlertTriangle :size="32" class="ec-ico" />
        <span class="ec-title">Connexion échouée</span>
        <p class="ec-msg">{{ dk.error }}</p>
        <button class="act-btn act-reboot" @click="dk.load()"><RefreshCw :size="13" />Réessayer</button>
      </div>

      <!-- Chargement -->
      <div v-else-if="dk.loading" class="mnv-loading"><RefreshCw :size="22" class="spin" /><span>Chargement…</span></div>

      <!-- Liste -->
      <div v-else-if="!dk.containers.length" class="mnv-empty-state">
        <Container :size="48" class="es-ico" />
        <span class="es-title">Aucun conteneur</span>
      </div>
      <div v-else class="dk-grid">
        <DockerCard v-for="ct in dk.containers" :key="ct.id" :container="ct"
          @action="act => dk.action(ct.id, act as 'start'|'stop'|'restart')" />
      </div>

    </div>

    <!-- ═══════════ JELLYFIN ═══════════ -->
    <div v-show="active === 'vps'" class="mnv-panel">

      <!-- Chargement initial -->
      <div v-if="op.loading && !op.servers.length" class="mnv-loading">
        <RefreshCw :size="22" class="spin" /><span>Connexion…</span>
      </div>

      <!-- Erreur -->
      <div v-else-if="op.error && !jellyfinServer" class="error-card">
        <AlertTriangle :size="32" class="ec-ico" />
        <span class="ec-title">Connexion échouée</span>
        <p class="ec-msg">{{ op.error }}</p>
        <button class="act-btn act-reboot" @click="refreshVps"><RefreshCw :size="13" />Réessayer</button>
      </div>

      <!-- Non configuré -->
      <div v-else-if="!op.configured" class="mnv-empty-state">
        <Tv :size="48" class="es-ico" />
        <span class="es-title">OneProvider non configuré</span>
        <p class="es-sub">Ajoutez vos clés API dans les paramètres.</p>
      </div>

      <!-- Vue pleine page Jellyfin -->
      <div v-else-if="jellyfinServer" class="jf-panel">

        <!-- En-tête -->
        <div class="jf-header">
          <div class="jf-header-dot" :class="jellyfinServer.status === 'active' ? 'jf-dot-ok' : 'jf-dot-off'" />
          <span class="jf-title">{{ jellyfinServer.hostname }}</span>
          <span class="jf-status-badge" :class="jellyfinServer.status === 'active' ? 'badge-ok' : 'badge-off'">
            {{ jellyfinServer.status.toUpperCase() }}
          </span>
          <span v-if="jellyfinServer.type" class="osc-type-badge">{{ jellyfinServer.type }}</span>
          <div class="pb-spacer" />
          <button class="icon-btn" @click="refreshVps" title="Rafraîchir"><RefreshCw :size="15" /></button>
        </div>

        <!-- Infos réseau -->
        <div class="jf-net-row">
          <code class="osc-ip jf-ip">{{ jellyfinServer.ip }}</code>
          <span v-if="jellyfinServer.datacenter" class="osc-loc">
            <MapPin :size="11" />{{ jellyfinServer.datacenter }}
          </span>
        </div>

        <!-- Corps : billing + specs -->
        <div class="jf-body">

          <!-- Colonne gauche — facturation -->
          <div class="jf-billing-card">
            <div class="jf-bc-title"><Calendar :size="13" />Facturation</div>
            <div class="jf-bc-days" :class="{ 'renewal-urgent': daysUntil(jellyfinServer.next_due) <= 10 }">
              {{ daysUntil(jellyfinServer.next_due) }}<span class="jf-bc-days-unit">j</span>
            </div>
            <div class="jf-bc-sub">Renouvellement le {{ jellyfinServer.next_due }}</div>
            <div class="jf-bc-price">{{ jellyfinServer.monthly_cost.toFixed(2) }}<span class="jf-bc-price-mo">€ / mois</span></div>
          </div>

          <!-- Colonne droite — specs serveur -->
          <div class="jf-specs-card">
            <div class="jf-sc-title"><Server :size="13" />Serveur</div>
            <div v-if="!op.serverDetails[jellyfinServer.id]" class="osc-specs-loading">
              <RefreshCw :size="12" class="spin" /><span>Chargement…</span>
            </div>
            <div v-else class="jf-specs-grid">
              <template v-for="(val, key) in op.serverDetails[jellyfinServer.id]" :key="key">
                <template v-if="val && String(val).length < 120 && !isSecretKey(String(key))">
                  <span class="jf-sk">{{ key }}</span>
                  <span class="jf-sv">{{ val }}</span>
                </template>
              </template>
            </div>
          </div>

        </div>

        <!-- Actions -->
        <div class="jf-actions">
          <button class="act-btn act-reboot" @click="confirmOpAction(jellyfinServer, 'reboot')">
            <RotateCcw :size="13" />Redémarrer
          </button>
          <button class="act-btn act-shutdown" @click="confirmOpAction(jellyfinServer, 'shutdown')">
            <PowerOff :size="13" />Éteindre
          </button>
        </div>

      </div>

    </div>

    <!-- ═══════════ PC ═══════════ -->
    <div v-show="active === 'pc'" class="mnv-panel">

      <div class="panel-bar">
        <Monitor :size="17" class="pb-ico pb-pc" />
        <span class="pb-title">{{ sys.stats?.hostname ?? 'PC local' }}</span>
        <span v-if="sys.stats" class="pb-badge pb-plat">{{ sys.stats.platform }}</span>
        <div class="pb-spacer" />
        <span v-if="sys.stats" class="pb-uptime"><Clock :size="11" />{{ fmtUptime(sys.stats.uptime) }}</span>
      </div>

      <div v-if="sys.loading" class="mnv-loading"><RefreshCw :size="22" class="spin" /><span>Chargement…</span></div>
      <div v-else-if="sys.error" class="error-card"><AlertTriangle :size="32" class="ec-ico" /><span class="ec-title">{{ sys.error }}</span></div>
      <div v-else-if="sys.stats" class="pc-grid">

        <!-- CPU -->
        <div class="pc-card">
          <div class="pcc-head">
            <Cpu :size="13" class="pcc-ico ico-cpu" />
            <span class="pcc-label">Processeur</span>
            <span class="pcc-val" :class="{ 'val-alert': isHigh(sys.stats.cpu) }">{{ (sys.stats.cpu * 100).toFixed(1) }}%</span>
          </div>
          <div class="pc-bar"><div class="pc-fill fill-cpu" :class="{ 'fill-alert': isHigh(sys.stats.cpu) }" :style="{ width: pct(sys.stats.cpu) }" /></div>
          <div class="pcc-model">{{ sys.stats.cpuModel }}</div>
          <div class="pcc-chips">
            <span class="pcc-chip">{{ sys.stats.cpuCount }} cœurs</span>
            <span v-if="sys.stats.cpuFreq" class="pcc-chip"><Zap :size="9" />{{ (sys.stats.cpuFreq / 1000).toFixed(2) }} GHz</span>
            <span v-if="sys.stats.cpuTemp" class="pcc-chip chip-temp"><Thermometer :size="9" />{{ sys.stats.cpuTemp }}°C</span>
          </div>
        </div>

        <!-- RAM -->
        <div class="pc-card">
          <div class="pcc-head">
            <MemoryStick :size="13" class="pcc-ico ico-ram" />
            <span class="pcc-label">Mémoire vive</span>
            <span class="pcc-val" :class="{ 'val-alert': isHigh(sys.stats.mem.used, sys.stats.mem.total) }">
              {{ (sys.stats.mem.used / sys.stats.mem.total * 100).toFixed(0) }}%
            </span>
          </div>
          <div class="pc-bar"><div class="pc-fill fill-ram" :class="{ 'fill-alert': isHigh(sys.stats.mem.used, sys.stats.mem.total) }" :style="{ width: pct(sys.stats.mem.used, sys.stats.mem.total) }" /></div>
          <div class="pcc-sub">{{ fmtBytes(sys.stats.mem.used) }} / {{ fmtBytes(sys.stats.mem.total) }}</div>
        </div>

        <!-- GPU — pleine largeur -->
        <div class="pc-card pc-full">
          <div class="pcc-head">
            <Zap :size="13" class="pcc-ico ico-gpu" />
            <span class="pcc-label">GPU</span>
            <template v-if="sys.stats.gpus?.length">
              <span class="pcc-val" :class="{ 'val-alert': isHigh(sys.stats.gpus[0].utilization, 100) }">{{ sys.stats.gpus[0].utilization }}%</span>
              <span v-if="sys.stats.gpus[0].temperature" class="pcc-chip chip-temp ml-auto"><Thermometer :size="9" />{{ sys.stats.gpus[0].temperature }}°C</span>
            </template>
            <span v-else class="pcc-sub ml-auto">Non détecté</span>
          </div>
          <template v-if="sys.stats.gpus?.length">
            <div class="pcc-model">{{ sys.stats.gpus[0].name }}</div>
            <div class="pcc-dual-bar">
              <div class="pcc-bar-row">
                <span class="pcc-bar-lbl">GPU</span>
                <div class="gpu-bar">
                  <div class="gpu-fill gf-util" :class="{ 'fill-alert': isHigh(sys.stats.gpus[0].utilization, 100) }" :style="{ width: sys.stats.gpus[0].utilization + '%' }" />
                </div>
                <span class="pcc-bar-val">{{ sys.stats.gpus[0].utilization }}%</span>
              </div>
              <div class="pcc-bar-row">
                <span class="pcc-bar-lbl">VRAM</span>
                <div class="gpu-bar">
                  <div class="gpu-fill gf-vram" :class="{ 'fill-alert': sys.stats.gpus[0].vram > 0 && isHigh(sys.stats.gpus[0].vramUsed, sys.stats.gpus[0].vram) }" :style="{ width: sys.stats.gpus[0].vram > 0 ? pct(sys.stats.gpus[0].vramUsed, sys.stats.gpus[0].vram) : '0%' }" />
                </div>
                <span class="pcc-bar-val">{{ fmtBytes(sys.stats.gpus[0].vramUsed) }} / {{ fmtBytes(sys.stats.gpus[0].vram) }}</span>
              </div>
            </div>
          </template>
        </div>

        <!-- Stockage | Réseau — 2 colonnes -->
        <div v-if="sys.stats.disks?.length" class="pc-card">
          <div class="pcc-head">
            <HardDrive :size="13" class="pcc-ico ico-disk" />
            <span class="pcc-label">Stockage</span>
          </div>
          <div class="disk-lines">
            <div v-for="disk in sys.stats.disks" :key="disk.drive" class="disk-line">
              <span class="disk-drv">{{ disk.drive }}</span>
              <div class="pc-bar disk-bar"><div class="pc-fill fill-disk" :class="{ 'fill-alert': isHigh(disk.used, disk.total) }" :style="{ width: pct(disk.used, disk.total) }" /></div>
              <span class="disk-pct2">{{ (disk.used / disk.total * 100).toFixed(0) }}%</span>
              <span class="disk-sz">{{ fmtBytes(disk.total) }}</span>
            </div>
          </div>
        </div>

        <div class="pc-card">
          <div class="pcc-head">
            <Network :size="13" class="pcc-ico ico-net" />
            <span class="pcc-label">Réseau</span>
          </div>
          <div v-if="activeNets.length" class="net-lines">
            <div v-for="net in activeNets" :key="net.name" class="net-line">
              <span class="net-n">{{ net.name }}</span>
              <span class="net-r">↓ {{ fmtRate(net.receivedBps) }}</span>
              <span class="net-s">↑ {{ fmtRate(net.sentBps) }}</span>
            </div>
          </div>
          <div v-else class="pcc-sub">Aucune activité</div>
        </div>

        <!-- Processus — pleine largeur, remplit l'espace restant -->
        <div v-if="sys.stats.topProcesses?.length" class="pc-card pc-full pc-proc-stretch">
          <div class="pcc-head">
            <List :size="13" class="pcc-ico ico-proc" />
            <span class="pcc-label">Processus</span>
            <span class="pcc-val">{{ sys.stats.processCount }}</span>
          </div>
          <div class="proc-lines">
            <div v-for="p in sys.stats.topProcesses.slice(0, 5)" :key="p.name" class="proc-line">
              <span class="proc-name">{{ p.name }}</span>
              <div class="pc-bar proc-bar"><div class="pc-fill fill-proc" :style="{ width: pct(p.mem, sys.stats.mem.total) }" /></div>
              <span class="proc-mem">{{ fmtBytes(p.mem) }}</span>
            </div>
          </div>
        </div>

      </div>
    </div>

    <!-- ═══════════ CONFIRM ═══════════ -->
    <Transition name="fade-up">
      <div v-if="confirmPending" class="overlay" @click.self="confirmPending = null">
        <div class="confirm-box">
          <div class="cf-icon" :class="confirmPending.danger ? 'cfi-red' : 'cfi-amber'">
            <AlertTriangle :size="22" />
          </div>
          <p class="cf-title">{{ confirmPending.title }}</p>
          <p v-if="confirmPending.sub" class="cf-sub">{{ confirmPending.sub }}</p>
          <div class="cf-btns">
            <button class="act-btn act-ghost" @click="confirmPending = null">Annuler</button>
            <button class="act-btn" :class="confirmPending.danger ? 'act-shutdown' : 'act-reboot'" @click="doConfirm">
              {{ confirmPending.label }}
            </button>
          </div>
        </div>
      </div>
    </Transition>

  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, markRaw } from 'vue'
import {
  Server, Cpu, HardDrive, Activity, Clock, Zap, RotateCcw, PowerOff, RefreshCw,
  Box, Layers, Container, Globe, Monitor, MemoryStick, ServerOff, AlertTriangle,
  X, Plus, Check, Thermometer, Network, List, Calendar, MapPin, Tv,
} from 'lucide-vue-next'
import { useProxmoxStore      } from '@/stores/proxmox'
import { useDockerStore       } from '@/stores/docker'
import { useVpsStore          } from '@/stores/vps'
import { useSystemStore       } from '@/stores/system'
import { useOneProviderStore  } from '@/stores/oneprovider'
import type { OPServer } from '@/stores/oneprovider'
import type { PveVM } from '@/stores/proxmox'
import VmCard     from '@/components/VmCard.vue'
import DockerCard from '@/components/DockerCard.vue'

const px  = useProxmoxStore()
const dk  = useDockerStore()
const vps = useVpsStore()
const sys = useSystemStore()
const op  = useOneProviderStore()

// ── Onglets ──────────────────────────────────────────────────
const TABS = [
  { id: 'proxmox', label: 'Proxmox',  icon: markRaw(Server)    },
  { id: 'docker',  label: 'Docker',   icon: markRaw(Container) },
  { id: 'vps',     label: 'Jellyfin', icon: markRaw(Tv)        },
  { id: 'pc',      label: 'PC',       icon: markRaw(Monitor)   },
] as const
type TabId = typeof TABS[number]['id']
const active = ref<TabId>('proxmox')

function tabDot(id: TabId) {
  if (id === 'proxmox') return px.nodeOnline ? 'dot-ok' : px.loading ? 'dot-unk' : 'dot-off'
  if (id === 'docker')  return !dk.configured ? 'dot-unk' : dk.error ? 'dot-off' : dk.running.length ? 'dot-ok' : 'dot-unk'
  if (id === 'vps') {
    if (!op.configured || !op.servers.length) return 'dot-unk'
    return op.activeServers.length > 0 ? 'dot-ok' : 'dot-off'
  }
  if (id === 'pc')      return sys.stats ? 'dot-ok' : 'dot-unk'
  return 'dot-unk'
}

// ── Formatters ────────────────────────────────────────────────
function fmtBytes(b: number) {
  if (!b) return '0 o'
  if (b >= 1099511627776) return `${(b / 1099511627776).toFixed(1)} To`
  if (b >= 1073741824)    return `${(b / 1073741824).toFixed(1)} Go`
  if (b >= 1048576)       return `${(b / 1048576).toFixed(0)} Mo`
  return `${(b / 1024).toFixed(0)} Ko`
}
function fmtUptime(s: number) {
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60)
  if (d > 0) return `${d}j ${h}h`; if (h > 0) return `${h}h ${m}m`; return `${m}m`
}
function fmtRate(bps: number) {
  if (bps >= 1048576) return `${(bps / 1048576).toFixed(1)} Mo/s`
  if (bps >= 1024)    return `${(bps / 1024).toFixed(0)} Ko/s`
  return `${bps.toFixed(0)} o/s`
}
function pct(v: number, max?: number) {
  return `${Math.min(100, max ? (v / max) * 100 : v * 100).toFixed(0)}%`
}

// ── WoL ──────────────────────────────────────────────────────
const wolSent = ref(false)
async function doWol() { await px.wol(); wolSent.value = true; setTimeout(() => { wolSent.value = false }, 8000) }

// ── Confirm ──────────────────────────────────────────────────
interface CF { title: string; sub: string; label: string; danger: boolean; fn: () => void }
const confirmPending = ref<CF | null>(null)

function confirmNode(act: 'reboot' | 'shutdown') {
  confirmPending.value = act === 'reboot'
    ? { title: 'Redémarrer Proxmox ?', sub: 'Toutes les VMs et LXC seront coupés proprement.', label: 'Redémarrer', danger: false, fn: () => px.nodeAction('reboot') }
    : { title: 'Éteindre Proxmox ?',   sub: 'Utilisez WoL pour le rallumer ensuite.',          label: 'Éteindre',   danger: true,  fn: () => px.nodeAction('shutdown') }
}
function handleVmAction(type: 'qemu' | 'lxc', vm: PveVM, act: string) {
  if (act === 'start') { px.action(type, vm.vmid, 'start'); return }
  if (act === 'reboot')
    confirmPending.value = { title: `Redémarrer « ${vm.name} » ?`, sub: '', label: 'Redémarrer', danger: false, fn: () => px.action(type, vm.vmid, 'reboot') }
  else if (act === 'stop')
    confirmPending.value = { title: `Arrêter « ${vm.name} » ?`, sub: 'Arrêt propre du système.', label: 'Arrêter', danger: true, fn: () => px.action(type, vm.vmid, 'shutdown') }
}
function doConfirm() { confirmPending.value?.fn(); confirmPending.value = null }

// ── VPS ──────────────────────────────────────────────────────
const addOpen = ref(false); const addName = ref(''); const addUrl = ref('')
function submitAdd() {
  if (!addName.value || !addUrl.value) return
  let url = addUrl.value
  if (!/^https?:\/\//.test(url)) url = 'https://' + url
  vps.addHost(addName.value, url)
  addName.value = ''; addUrl.value = ''; addOpen.value = false
}

const activeNets = computed(() => (sys.stats?.nets ?? []).filter(n => n.receivedBps > 0 || n.sentBps > 0))

function isHigh(v: number, max?: number): boolean {
  return (max != null ? v / max : v) >= 0.9
}

function daysUntil(dateStr: string): number {
  if (!dateStr) return 0
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86_400_000)
}

const SECRET_KEYS = /password|passwd|secret|token|private|key/i
function isSecretKey(k: string): boolean { return SECRET_KEYS.test(k) }

const jellyfinServer = computed(() =>
  op.activeServers.find(s => s.hostname.toLowerCase() === 'jellyfin') ?? op.activeServers[0] ?? null
)

function confirmOpAction(s: OPServer | null, act: 'reboot' | 'shutdown') {
  if (!s) return
  confirmPending.value = act === 'reboot'
    ? { title: `Redémarrer « ${s.hostname} » ?`, sub: 'Le serveur sera inaccessible quelques secondes.', label: 'Redémarrer', danger: false, fn: () => op.action(s.id, 'reboot') }
    : { title: `Éteindre « ${s.hostname} » ?`, sub: 'Le serveur devra être rallumé manuellement.', label: 'Éteindre', danger: true, fn: () => op.action(s.id, 'shutdown') }
}

async function refreshVps() {
  await op.poll()
  if (jellyfinServer.value) op.fetchServerInfo(jellyfinServer.value.id)
}

watch(active, async (tab) => {
  if (tab === 'vps') {
    await op.poll()
    for (const s of op.activeServers) op.fetchServerInfo(s.id)
  }
})

onMounted(() => { px.start(); dk.start(); vps.start(); sys.start(); op.start() })
onUnmounted(() => { px.stop(); dk.stop(); vps.stop(); sys.stop(); op.stop() })
</script>

<style scoped>
/* ══ SHELL ══ */
.mnv { height: 100%; display: flex; flex-direction: column; overflow: hidden; background: var(--bg, #050810); }

/* ══ TABS ══ */
.mnv-tabs {
  display: flex; align-items: center;
  padding: .45rem .65rem; gap: .25rem;
  border-bottom: 1px solid rgba(255,255,255,.07);
  background: rgba(8,11,22,.95);
  flex-shrink: 0;
}
.mnv-tab {
  display: flex; align-items: center; justify-content: center; gap: .38rem;
  flex: 1;
  padding: .52rem .95rem; border-radius: 10px;
  font-size: .76rem; font-weight: 700; letter-spacing: .02em;
  color: var(--faint); cursor: pointer;
  border: 1px solid transparent;
  transition: all .18s; white-space: nowrap;
  background: transparent;
}
.mnv-tab:hover { color: var(--muted); background: rgba(255,255,255,.04); }
.mnv-tab.active {
  color: var(--ink); background: rgba(255,255,255,.07);
  border-color: rgba(255,255,255,.1);
}
.tab-proxmox.active { border-color: rgba(15,212,107,.28);  box-shadow: 0 0 0 1px rgba(15,212,107,.1) inset; }
.tab-docker.active  { border-color: rgba(var(--amber-rgb),.28); box-shadow: 0 0 0 1px rgba(var(--amber-rgb),.1) inset; }
.tab-vps.active     { border-color: rgba(56,189,248,.28);  box-shadow: 0 0 0 1px rgba(56,189,248,.1) inset; }
.tab-pc.active      { border-color: rgba(var(--violet-rgb),.28); box-shadow: 0 0 0 1px rgba(var(--violet-rgb),.1) inset; }

.tab-label { }
.tab-dot { width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; transition: all .3s; }
.dot-ok  { background: var(--emerald); box-shadow: 0 0 5px rgba(15,212,107,.6); }
.dot-off { background: #f87171; }
.dot-unk { background: rgba(255,255,255,.2); }

/* ══ PANELS ══ */
.mnv-panel { flex: 1; min-height: 0; display: flex; flex-direction: column; overflow: hidden; }

/* ══ PROXMOX — NODE TILE ══ */
.node-tile {
  margin: .75rem .75rem 0;
  border-radius: 18px;
  padding: 1rem 1.25rem;
  border: 1px solid rgba(255,255,255,.1);
  background: rgba(255,255,255,.03);
  flex-shrink: 0;
  display: flex; flex-direction: column; gap: .85rem;
  transition: border-color .3s;
}
.tile-online { border-color: rgba(15,212,107,.22); background: linear-gradient(160deg, rgba(15,212,107,.06) 0%, rgba(255,255,255,.02) 60%); }
.tile-offline { border-color: rgba(239,68,68,.2); background: linear-gradient(160deg, rgba(239,68,68,.05) 0%, rgba(255,255,255,.02) 60%); }

.tile-top { display: flex; align-items: center; gap: .75rem; }
.tile-identity { display: flex; align-items: center; gap: .55rem; flex: 1; min-width: 0; }
.tile-status-dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
.sd-ok  { background: var(--emerald); box-shadow: 0 0 8px rgba(15,212,107,.7); }
.sd-off { background: #f87171; box-shadow: 0 0 8px rgba(239,68,68,.5); }
.tile-name { font-size: 1.05rem; font-weight: 800; color: var(--ink); }
.tile-badge {
  font-size: .57rem; font-weight: 800; letter-spacing: .08em;
  padding: .1rem .45rem; border-radius: 20px; flex-shrink: 0;
}
.badge-ok  { background: rgba(15,212,107,.15); color: var(--emerald); border: 1px solid rgba(15,212,107,.3); }
.badge-off { background: rgba(239,68,68,.12);  color: #f87171;        border: 1px solid rgba(239,68,68,.25); }
.tile-uptime { display: flex; align-items: center; gap: .22rem; font-size: .66rem; color: var(--faint); margin-left: .25rem; }
.tile-actions { display: flex; gap: .38rem; flex-shrink: 0; }

.tile-metrics {
  display: grid; grid-template-columns: 1fr 1fr 1fr 1fr;
  gap: .65rem;
}
.tile-metric { display: flex; flex-direction: column; gap: .32rem; }
.metric-label { display: flex; align-items: center; gap: .22rem; font-size: .62rem; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); }
.metric-bar-wrap { height: 6px; border-radius: 3px; background: rgba(255,255,255,.08); overflow: hidden; }
.metric-bar { height: 100%; border-radius: 3px; transition: width .7s ease; }
.bar-cpu  { background: linear-gradient(to right, rgba(var(--violet-rgb),.7), rgb(var(--violet-rgb))); }
.bar-ram  { background: linear-gradient(to right, rgba(56,189,248,.7), rgb(56,189,248)); }
.bar-disk { background: linear-gradient(to right, rgba(var(--amber-rgb),.7), rgb(var(--amber-rgb))); }
.metric-val { font-size: .85rem; font-weight: 800; color: var(--ink); font-variant-numeric: tabular-nums; line-height: 1; }
.metric-sub { font-size: .62rem; color: var(--faint); font-variant-numeric: tabular-nums; }
.tile-metric-net { justify-content: center; gap: .3rem; }
.net-in  { font-size: .78rem; font-weight: 800; color: var(--emerald); font-variant-numeric: tabular-nums; }
.net-out { font-size: .78rem; font-weight: 800; color: rgb(var(--amber-rgb)); font-variant-numeric: tabular-nums; }

.tile-err { display: flex; align-items: center; gap: .5rem; font-size: .78rem; color: #f87171; }

/* Boutons actions */
.act-btn {
  display: flex; align-items: center; gap: .3rem;
  padding: .38rem .8rem; border-radius: 9px;
  font-size: .73rem; font-weight: 700; cursor: pointer;
  transition: all .15s; white-space: nowrap; flex-shrink: 0;
}
.act-btn:disabled { opacity: .45; cursor: not-allowed; }
.act-ghost    { background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.1);   color: var(--muted); }
.act-ghost:hover:not(:disabled) { background: rgba(255,255,255,.12); color: var(--ink); }
.act-wol      { background: rgba(var(--amber-rgb),.12); border: 1px solid rgba(var(--amber-rgb),.3); color: rgb(var(--amber-rgb)); }
.act-wol:hover:not(:disabled)   { background: rgba(var(--amber-rgb),.22); }
.act-reboot   { background: rgba(56,189,248,.1);  border: 1px solid rgba(56,189,248,.28); color: rgb(56,189,248); }
.act-reboot:hover:not(:disabled) { background: rgba(56,189,248,.2); }
.act-shutdown { background: rgba(239,68,68,.1);  border: 1px solid rgba(239,68,68,.3);  color: #f87171; }
.act-shutdown:hover:not(:disabled) { background: rgba(239,68,68,.2); }

/* ══ PROXMOX — COLONNES ══ */
.pxv-cols { flex: 1; min-height: 0; display: grid; grid-template-columns: 1fr 1fr; margin: .55rem .75rem .75rem; gap: .65rem; }
.pxv-col  { display: flex; flex-direction: column; min-height: 0; overflow: hidden; background: rgba(255,255,255,.02); border: 1px solid rgba(255,255,255,.07); border-radius: 16px; }

.sec-hdr {
  display: flex; align-items: center; gap: .4rem;
  padding: .55rem .9rem;
  border-bottom: 1px solid rgba(255,255,255,.06);
  flex-shrink: 0;
}
.sec-ico   { flex-shrink: 0; }
.ico-vm    { color: rgb(var(--violet-rgb)); }
.ico-lxc   { color: rgb(56,189,248); }
.sec-title { font-size: .7rem; font-weight: 700; text-transform: uppercase; letter-spacing: .07em; color: var(--ink); flex: 1; }
.sec-count { font-size: .88rem; font-weight: 800; color: var(--ink); font-variant-numeric: tabular-nums; }
.sec-total { font-size: .7rem; color: var(--faint); font-weight: 600; }

.cards-scroll { flex: 1; overflow-y: auto; padding: .55rem .65rem; display: flex; flex-direction: column; gap: .45rem; }
.cards-scroll::-webkit-scrollbar { width: 3px; }
.cards-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,.09); border-radius: 2px; }
.sec-empty { padding: 1rem; font-size: .78rem; color: var(--faint); }

/* ══ PANEL BAR (Docker/VPS/PC) ══ */
.panel-bar {
  display: flex; align-items: center; gap: .5rem;
  padding: .7rem 1rem; flex-shrink: 0;
  border-bottom: 1px solid rgba(255,255,255,.07);
}
.pb-ico    { flex-shrink: 0; }
.pb-docker { color: rgb(var(--amber-rgb)); }
.pb-vps    { color: rgb(56,189,248); }
.pb-pc     { color: rgb(var(--violet-rgb)); }
.pb-title  { font-size: .95rem; font-weight: 800; color: var(--ink); }
.pb-stat   { font-size: .72rem; font-weight: 700; }
.pb-run    { color: var(--emerald); }
.pb-tot    { color: var(--muted); }
.pb-sep    { color: var(--faint); font-size: .7rem; }
.pb-badge  { font-size: .62rem; font-weight: 700; padding: .1rem .45rem; border-radius: 20px; }
.pb-plat   { background: rgba(var(--violet-rgb),.15); color: rgb(var(--violet-rgb)); border: 1px solid rgba(var(--violet-rgb),.25); }
.pb-uptime { display: flex; align-items: center; gap: .22rem; font-size: .7rem; color: var(--muted); font-variant-numeric: tabular-nums; }
.pb-spacer { flex: 1; }
.icon-btn {
  width: 34px; height: 34px; border-radius: 9px; flex-shrink: 0;
  border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.06);
  color: var(--muted); cursor: pointer; display: flex; align-items: center; justify-content: center;
  transition: all .15s;
}
.icon-btn:hover:not(:disabled) { background: rgba(255,255,255,.13); color: var(--ink); }
.icon-btn:disabled { opacity: .4; cursor: not-allowed; }
.icon-btn-sm { width: 28px; height: 28px; border-radius: 7px; }
.icon-btn-ok { background: rgba(15,212,107,.12); border-color: rgba(15,212,107,.3); color: var(--emerald); }
.icon-btn-ok:hover:not(:disabled) { background: rgba(15,212,107,.22); }
.icon-btn-del { border-color: rgba(239,68,68,.1); background: rgba(239,68,68,.05); color: rgba(248,113,113,.45); }
.icon-btn-del:hover { background: rgba(239,68,68,.18); border-color: rgba(239,68,68,.3); color: #f87171; }

/* ══ DOCKER ══ */
.dk-grid { flex: 1; overflow-y: auto; padding: .65rem .75rem; display: flex; flex-direction: column; gap: .45rem; }
.dk-grid::-webkit-scrollbar { width: 3px; }
.dk-grid::-webkit-scrollbar-thumb { background: rgba(255,255,255,.09); border-radius: 2px; }

/* ══ SETUP / ERROR CARDS ══ */
.setup-card, .error-card {
  margin: 1.5rem auto; max-width: 420px; width: calc(100% - 3rem);
  background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.08);
  border-radius: 20px; padding: 2rem 1.75rem;
  display: flex; flex-direction: column; align-items: center; gap: .75rem; text-align: center;
}
.setup-icon { width: 70px; height: 70px; border-radius: 18px; background: rgba(var(--amber-rgb),.1); border: 1px solid rgba(var(--amber-rgb),.2); display: flex; align-items: center; justify-content: center; color: rgb(var(--amber-rgb)); }
.setup-title, .ec-title { font-size: 1rem; font-weight: 800; color: var(--ink); }
.setup-desc, .ec-msg { font-size: .8rem; color: var(--muted); line-height: 1.5; }
.setup-code { font-family: ui-monospace, Consolas, monospace; font-size: .78rem; background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.1); border-radius: 8px; padding: .4rem .85rem; color: var(--emerald); }
.setup-hint { font-size: .72rem; color: var(--faint); }
.ec-ico { color: var(--faint); opacity: .5; }

/* ══ VPS ══ */
.vps-scroll { flex: 1; overflow-y: auto; padding: .65rem .75rem; display: flex; flex-direction: column; gap: .45rem; }
.vps-scroll::-webkit-scrollbar { width: 3px; }
.vps-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,.09); border-radius: 2px; }

.vps-card {
  display: flex; align-items: center; gap: .75rem;
  padding: .75rem 1rem; border-radius: 14px;
  background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.07);
  transition: border-color .2s;
}
.vps-indicator { width: 12px; height: 12px; border-radius: 50%; flex-shrink: 0; }
.vi-ok    { background: var(--emerald); box-shadow: 0 0 7px rgba(15,212,107,.5); }
.vi-off   { background: #f87171; }
.vi-check { background: rgb(var(--amber-rgb)); animation: pulse .9s infinite; }
.vi-unk   { background: rgba(255,255,255,.2); }

.vps-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: .06rem; }
.vps-name { font-size: .9rem; font-weight: 700; color: var(--ink); }
.vps-url  { font-size: .66rem; color: var(--muted); font-family: ui-monospace, Consolas, monospace; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.vps-right { display: flex; align-items: center; gap: .5rem; flex-shrink: 0; }
.vps-ms       { font-size: .75rem; font-weight: 700; color: var(--faint); font-variant-numeric: tabular-nums; min-width: 60px; text-align: right; }
.vps-ms-ok    { color: var(--emerald); }
.vps-ms-off   { color: #f87171; }
.vps-ms-check { color: rgb(var(--amber-rgb)); }

.vps-adder { padding: .25rem 0; }
.add-trigger {
  display: flex; align-items: center; gap: .4rem;
  padding: .55rem 1rem; border-radius: 11px;
  border: 1px dashed rgba(255,255,255,.15); background: transparent;
  color: var(--muted); font-size: .8rem; cursor: pointer; transition: all .15s; width: 100%;
}
.add-trigger:hover { color: var(--ink); border-color: rgba(255,255,255,.28); background: rgba(255,255,255,.04); }
.add-form { display: flex; gap: .5rem; align-items: center; flex-wrap: wrap; }
.add-input {
  flex: 1; min-width: 130px;
  background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.1); border-radius: 9px;
  color: var(--ink); padding: .52rem .8rem; font-size: .82rem; outline: none; transition: border-color .15s;
}
.add-input:focus { border-color: rgba(255,255,255,.25); }
.add-mono { font-family: ui-monospace, Consolas, monospace; font-size: .76rem; }
.add-btns { display: flex; gap: .4rem; }

/* ══ PC — grille : CPU|RAM / GPU / Disk|Net / Proc ══ */
.pc-grid {
  flex: 1; min-height: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  grid-template-rows: auto auto auto 1fr;
  gap: .42rem; padding: .5rem .75rem;
  overflow: hidden;
}
.pc-full { grid-column: 1 / -1; }
.pc-proc-stretch { overflow: hidden; }

.pc-card {
  background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.09);
  border-radius: 13px; padding: .65rem .8rem;
  display: flex; flex-direction: column; gap: .3rem;
  min-height: 0; overflow: hidden;
}

/* En-tête de carte */
.pcc-head { display: flex; align-items: center; gap: .38rem; }
.pcc-ico  { flex-shrink: 0; }
.ico-cpu  { color: rgb(var(--violet-rgb)); }
.ico-ram  { color: rgb(56,189,248); }
.ico-gpu  { color: rgb(var(--amber-rgb)); }
.ico-disk { color: var(--emerald); }
.ico-net  { color: var(--emerald); }
.pcc-label { flex: 1; font-size: .63rem; font-weight: 700; text-transform: uppercase; letter-spacing: .07em; color: var(--muted); }
.pcc-val   { font-size: .88rem; font-weight: 800; color: var(--ink); font-variant-numeric: tabular-nums; }

/* Barre générique */
.pc-bar { height: 6px; border-radius: 3px; background: rgba(255,255,255,.09); overflow: hidden; }
.pc-fill { height: 100%; border-radius: 3px; transition: width .7s ease; }
.fill-cpu  { background: linear-gradient(to right, rgba(var(--violet-rgb),.65), rgb(var(--violet-rgb))); }
.fill-ram  { background: linear-gradient(to right, rgba(56,189,248,.65), rgb(56,189,248)); }
.fill-gpu  { background: linear-gradient(to right, rgba(var(--amber-rgb),.65), rgb(var(--amber-rgb))); }
.fill-vram { background: linear-gradient(to right, rgba(239,68,68,.55), rgb(239,68,68)); }
.fill-disk { background: linear-gradient(to right, rgba(15,212,107,.65), rgb(15,212,107)); }

/* Textes secondaires */
.pcc-model { font-size: .69rem; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pcc-sub   { font-size: .69rem; color: var(--muted); font-variant-numeric: tabular-nums; }

/* Chips (cœurs, GHz, temp) */
.pcc-chips { display: flex; gap: .3rem; flex-wrap: wrap; }
.pcc-chip {
  display: inline-flex; align-items: center; gap: .18rem;
  font-size: .62rem; font-weight: 700;
  background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.1);
  border-radius: 5px; padding: .14rem .38rem; color: var(--muted);
}
.chip-temp { color: rgb(var(--amber-rgb)); border-color: rgba(var(--amber-rgb),.25); background: rgba(var(--amber-rgb),.08); }
.ml-auto { margin-left: auto; }

/* GPU — double barre indépendante */
.pcc-dual-bar { display: flex; flex-direction: column; gap: .3rem; margin-top: .05rem; }
.pcc-bar-row  { display: flex; align-items: center; gap: .35rem; }
.pcc-bar-lbl  { font-size: .6rem; font-weight: 700; color: var(--muted); width: 32px; flex-shrink: 0; text-transform: uppercase; letter-spacing: .04em; }
.pcc-bar-val  { font-size: .63rem; color: var(--muted); font-variant-numeric: tabular-nums; white-space: nowrap; min-width: 80px; text-align: right; }
.gpu-bar  { flex: 1; height: 9px; border-radius: 5px; background: rgba(255,255,255,.16); overflow: hidden; }
.gpu-fill { height: 100%; border-radius: 5px; transition: width .7s ease; }
.gf-util  { background: linear-gradient(to right, rgba(var(--amber-rgb),.75), rgb(var(--amber-rgb))); }
.gf-vram  { background: linear-gradient(to right, rgba(239,68,68,.65), rgb(239,68,68)); }

/* Alertes > 90% */
.fill-alert { background: linear-gradient(to right, rgba(239,68,68,.7), rgb(239,68,68)) !important; }
.bar-alert  { background: linear-gradient(to right, rgba(239,68,68,.7), rgb(239,68,68)) !important; }
.val-alert  { color: #f87171 !important; }

/* Disques — lignes compactes */
.disk-lines { display: flex; flex-direction: column; gap: .22rem; }
.disk-line  { display: flex; align-items: center; gap: .35rem; }
.disk-drv   { font-size: .68rem; font-weight: 800; color: var(--ink); font-family: ui-monospace, monospace; width: 22px; flex-shrink: 0; }
.disk-bar   { flex: 1; }
.disk-pct2  { font-size: .62rem; font-weight: 700; color: var(--muted); width: 24px; text-align: right; font-variant-numeric: tabular-nums; }
.disk-sz    { font-size: .6rem; color: var(--faint); font-variant-numeric: tabular-nums; width: 46px; text-align: right; flex-shrink: 0; }

/* Réseau — lignes compactes */
.net-lines { display: flex; flex-direction: column; gap: .22rem; }
.net-line   { display: flex; align-items: center; gap: .3rem; }
.net-n { flex: 1; font-size: .68rem; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.net-r { font-size: .66rem; font-weight: 700; color: var(--emerald); font-variant-numeric: tabular-nums; }
.net-s { font-size: .66rem; font-weight: 700; color: rgb(var(--amber-rgb)); font-variant-numeric: tabular-nums; }

/* Processus */
.ico-proc  { color: rgb(var(--violet-rgb)); }
.proc-lines { display: flex; flex-direction: column; gap: .2rem; }
.proc-line  { display: flex; align-items: center; gap: .35rem; }
.proc-name  { font-size: .67rem; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; width: 100px; flex-shrink: 0; }
.proc-bar   { flex: 1; }
.fill-proc  { background: linear-gradient(to right, rgba(var(--violet-rgb),.45), rgba(var(--violet-rgb),.75)); }
.proc-mem   { font-size: .62rem; color: var(--faint); font-variant-numeric: tabular-nums; width: 46px; text-align: right; flex-shrink: 0; }
.pc-card-empty { opacity: .55; }

/* ══ JELLYFIN — layout pleine page ══ */
.jf-panel {
  flex: 1; min-height: 0;
  display: flex; flex-direction: column;
  padding: .75rem; gap: .6rem; overflow: hidden;
}

.jf-header {
  display: flex; align-items: center; gap: .5rem;
  flex-shrink: 0;
}
.jf-header-dot { width: 12px; height: 12px; border-radius: 50%; flex-shrink: 0; }
.jf-dot-ok  { background: var(--emerald); box-shadow: 0 0 8px rgba(15,212,107,.7); }
.jf-dot-off { background: #f87171; box-shadow: 0 0 8px rgba(239,68,68,.5); }
.jf-title { font-size: 1.3rem; font-weight: 800; color: var(--ink); }
.jf-status-badge {
  font-size: .57rem; font-weight: 800; letter-spacing: .08em;
  padding: .1rem .45rem; border-radius: 20px; flex-shrink: 0;
}

.jf-net-row {
  display: flex; align-items: center; gap: .75rem; flex-shrink: 0;
}
.osc-type-badge {
  font-size: .57rem; font-weight: 700; letter-spacing: .05em;
  padding: .1rem .4rem; border-radius: 5px;
  background: rgba(56,189,248,.1); border: 1px solid rgba(56,189,248,.2); color: rgb(56,189,248);
}
.osc-ip {
  font-family: ui-monospace, Consolas, monospace; font-size: .85rem;
  color: var(--emerald); background: rgba(15,212,107,.08);
  border: 1px solid rgba(15,212,107,.15); border-radius: 7px;
  padding: .18rem .65rem;
}
.jf-ip { font-size: .95rem; }
.osc-loc {
  display: flex; align-items: center; gap: .22rem;
  font-size: .72rem; color: var(--muted);
}

.jf-body {
  flex: 1; min-height: 0;
  display: grid; grid-template-columns: 200px 1fr;
  gap: .6rem;
}

/* Carte facturation */
.jf-billing-card {
  background: rgba(255,255,255,.03); border: 1px solid rgba(255,255,255,.08);
  border-radius: 14px; padding: .9rem 1rem;
  display: flex; flex-direction: column; gap: .35rem;
}
.jf-bc-title {
  display: flex; align-items: center; gap: .3rem;
  font-size: .6rem; font-weight: 700; text-transform: uppercase; letter-spacing: .07em;
  color: var(--muted); margin-bottom: .1rem;
}
.jf-bc-days {
  font-size: 2.8rem; font-weight: 900; line-height: 1;
  color: var(--ink); font-variant-numeric: tabular-nums;
}
.jf-bc-days-unit { font-size: 1.1rem; font-weight: 700; color: var(--muted); margin-left: .1rem; }
.renewal-urgent .jf-bc-days { color: rgb(var(--amber-rgb)); }
.jf-bc-sub   { font-size: .65rem; color: var(--faint); font-variant-numeric: tabular-nums; }
.jf-bc-price {
  font-size: 1.1rem; font-weight: 800; color: var(--ink);
  font-variant-numeric: tabular-nums; margin-top: auto;
}
.jf-bc-price-mo { font-size: .62rem; font-weight: 600; color: var(--faint); }

/* Carte specs */
.jf-specs-card {
  background: rgba(255,255,255,.03); border: 1px solid rgba(255,255,255,.08);
  border-radius: 14px; padding: .9rem 1rem;
  display: flex; flex-direction: column; gap: .35rem; overflow-y: auto; min-height: 0;
}
.jf-specs-card::-webkit-scrollbar { width: 3px; }
.jf-specs-card::-webkit-scrollbar-thumb { background: rgba(255,255,255,.09); border-radius: 2px; }
.jf-sc-title {
  display: flex; align-items: center; gap: .3rem;
  font-size: .6rem; font-weight: 700; text-transform: uppercase; letter-spacing: .07em;
  color: var(--muted); margin-bottom: .15rem; flex-shrink: 0;
}
.jf-specs-grid {
  display: grid; grid-template-columns: auto 1fr; gap: .22rem .75rem; align-items: baseline;
}
.jf-sk {
  font-size: .62rem; font-weight: 700; text-transform: uppercase; letter-spacing: .04em;
  color: var(--faint); white-space: nowrap;
}
.jf-sv { font-size: .75rem; color: var(--muted); font-variant-numeric: tabular-nums; word-break: break-word; }

.osc-specs-loading {
  display: flex; align-items: center; gap: .35rem;
  font-size: .65rem; color: var(--faint); padding: .25rem 0;
}
.renewal-urgent { color: rgb(var(--amber-rgb)); }

/* Actions */
.jf-actions { display: flex; gap: .5rem; flex-shrink: 0; }


/* ══ ÉTATS COMMUNS ══ */
.mnv-loading {
  flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: .55rem; color: var(--faint); font-size: .85rem;
}
.mnv-empty-state {
  flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: .65rem; padding: 2rem;
}
.es-ico   { color: var(--faint); opacity: .2; }
.es-title { font-size: .95rem; font-weight: 700; color: var(--muted); }
.es-sub   { font-size: .8rem; color: var(--faint); text-align: center; max-width: 300px; line-height: 1.5; }

/* ══ CONFIRM ══ */
.overlay {
  position: fixed; inset: 0; z-index: 9000;
  background: rgba(0,0,0,.8); backdrop-filter: blur(5px);
  display: flex; align-items: center; justify-content: center;
}
.confirm-box {
  width: 320px; border-radius: 22px;
  background: rgba(10,12,22,.98);
  border: 1px solid rgba(255,255,255,.12);
  box-shadow: 0 40px 100px rgba(0,0,0,.9), inset 0 1px 0 rgba(255,255,255,.07);
  padding: 1.75rem 1.5rem 1.4rem;
  display: flex; flex-direction: column; align-items: center; gap: .65rem; text-align: center;
}
.cf-icon { width: 52px; height: 52px; border-radius: 14px; display: flex; align-items: center; justify-content: center; margin-bottom: .2rem; }
.cfi-amber { background: rgba(var(--amber-rgb),.15); color: rgb(var(--amber-rgb)); border: 1px solid rgba(var(--amber-rgb),.25); }
.cfi-red   { background: rgba(239,68,68,.15);        color: #f87171;               border: 1px solid rgba(239,68,68,.25); }
.cf-title { font-size: .95rem; font-weight: 800; color: var(--ink); }
.cf-sub   { font-size: .78rem; color: var(--muted); line-height: 1.4; }
.cf-btns  { display: flex; gap: .5rem; width: 100%; margin-top: .15rem; }
.cf-btns .act-btn { flex: 1; justify-content: center; }

/* ══ TRANSITIONS ══ */
.fade-up-enter-active { transition: all .25s cubic-bezier(.34,1.56,.64,1); }
.fade-up-leave-active { transition: all .18s ease; }
.fade-up-enter-from { opacity: 0; transform: scale(.93); }
.fade-up-leave-to   { opacity: 0; transform: scale(.97); }

@keyframes spin  { to { transform: rotate(360deg); } }
@keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: .35; } }
.spin { animation: spin 1s linear infinite; }
</style>
