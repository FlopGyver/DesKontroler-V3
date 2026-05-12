<template>
  <div class="page phone-page">

    <!-- ── En-tête statut ── -->
    <div class="ph-header glass tile-sky">
      <div class="ph-stat">
        <span class="ph-stat-ico">📱</span>
        <div class="ph-stat-info">
          <span class="ph-stat-lbl">Téléphone</span>
          <span class="ph-stat-val" :class="battClass(mqtt.phone.battery)">
            {{ mqtt.phone.battery != null ? mqtt.phone.battery + '%' : '—' }}
          </span>
        </div>
      </div>
      <div class="ph-dot-wrap">
        <span class="ph-dot" :class="{ live: mqtt.connected }" />
        <span class="ph-dot-lbl">{{ mqtt.connected ? 'Connecté' : 'Hors ligne' }}</span>
      </div>
      <div class="ph-stat">
        <span class="ph-stat-ico">🔔</span>
        <div class="ph-stat-info">
          <span class="ph-stat-lbl">Notifs</span>
          <span class="ph-stat-val">{{ mqtt.phone.notifications.length }}</span>
        </div>
      </div>
    </div>

    <!-- ── Toolbar filtres + actions ── -->
    <div v-if="mqtt.phone.notifications.length" class="ph-toolbar">
      <!-- Filtres apps -->
      <div class="ph-filters">
        <button
          class="ph-filter-btn"
          :class="{ active: activeApp === null }"
          @click="activeApp = null"
        >Toutes</button>
        <button
          v-for="app in allApps"
          :key="app"
          class="ph-filter-btn"
          :class="{ active: activeApp === app }"
          @click="activeApp = activeApp === app ? null : app"
        >
          {{ appEmoji(app) }} {{ app }}
        </button>
      </div>

      <!-- Action effacer tout -->
      <button class="ph-clear-all" @click="mqtt.clearNotifications()">
        <Trash2 :size="13" /> Tout effacer
      </button>
    </div>

    <!-- ── Liste notifications ── -->
    <div class="ph-body">

      <!-- Vide -->
      <div v-if="!mqtt.phone.notifications.length" class="ph-empty">
        <span class="ph-empty-ico">🎉</span>
        <span class="ph-empty-title">Aucune notification</span>
        <span class="ph-empty-sub">Tout est calme sur le front !</span>
      </div>

      <!-- Notifications groupées par app -->
      <div v-else class="ph-groups">
        <div v-for="group in groupedNotifs" :key="group.app" class="ph-group">

          <!-- Header app -->
          <div class="ph-group-header">
            <span class="ph-app-ico">{{ appEmoji(group.app) }}</span>
            <span class="ph-app-name">{{ group.app }}</span>
            <span class="ph-app-count">{{ group.items.length }}</span>
            <button class="ph-group-clear" @click="clearGroup(group.app)" title="Effacer ce groupe">
              <X :size="11" />
            </button>
          </div>

          <!-- Cards -->
          <div
            v-for="notif in group.items"
            :key="notif.id"
            class="ph-notif-card glass tile-sky"
          >
            <div class="ph-notif-body">
              <span class="ph-notif-title">{{ notif.title }}</span>
              <span class="ph-notif-text">{{ notif.text }}</span>
            </div>
            <div class="ph-notif-right">
              <span class="ph-notif-time">{{ relTime(notif.timestamp) }}</span>
              <button class="ph-dismiss" @click.stop="mqtt.removeNotification(notif.id)" title="Supprimer">
                <X :size="11" />
              </button>
            </div>
          </div>

        </div>
      </div>

    </div>

  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { X, Trash2 } from 'lucide-vue-next'
import { useMqttStore } from '@/stores/mqtt'
import type { PhoneNotification } from '@/types'

const mqtt = useMqttStore()

const activeApp = ref<string | null>(null)

const allApps = computed(() =>
  [...new Set(mqtt.phone.notifications.map(n => n.app))]
)

const filteredNotifs = computed(() =>
  activeApp.value
    ? mqtt.phone.notifications.filter(n => n.app === activeApp.value)
    : mqtt.phone.notifications
)

const groupedNotifs = computed(() => {
  const map = new Map<string, PhoneNotification[]>()
  for (const n of filteredNotifs.value) {
    if (!map.has(n.app)) map.set(n.app, [])
    map.get(n.app)!.push(n)
  }
  return Array.from(map.entries()).map(([app, items]) => ({ app, items }))
})

function clearGroup(app: string) {
  const ids = mqtt.phone.notifications.filter(n => n.app === app).map(n => n.id)
  ids.forEach(id => mqtt.removeNotification(id))
  if (activeApp.value === app) activeApp.value = null
}

function appEmoji(app: string): string {
  const name = app.toLowerCase()
  if (name.includes('whatsapp'))  return '💬'
  if (name.includes('telegram'))  return '✈️'
  if (name.includes('discord'))   return '🎮'
  if (name.includes('instagram')) return '📸'
  if (name.includes('twitter') || name.includes('x.com')) return '🐦'
  if (name.includes('gmail') || name.includes('mail'))    return '📧'
  if (name.includes('youtube'))   return '▶️'
  if (name.includes('spotify'))   return '🎵'
  if (name.includes('phone') || name.includes('appel'))   return '📞'
  if (name.includes('sms'))       return '💬'
  if (name.includes('chrome'))    return '🌐'
  return '🔔'
}

function battClass(v: number | null): string {
  if (v == null) return ''
  if (v <= 20) return 'danger'
  if (v <= 40) return 'warn'
  return 'ok'
}

function relTime(ts: number): string {
  const diff = Math.floor((Date.now() - ts) / 1000)
  if (diff < 60)    return 'À l\'instant'
  if (diff < 3600)  return `${Math.floor(diff / 60)} min`
  if (diff < 86400) return `${Math.floor(diff / 3600)} h`
  return new Date(ts).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}
</script>

<style scoped>
.phone-page {
  gap: 8px;
  overflow: hidden;
}

/* ── Header ── */
.ph-header {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: .75rem 1rem;
}
.ph-stat { display: flex; align-items: center; gap: .55rem; }
.ph-stat-ico { font-size: 1.4rem; }
.ph-stat-info { display: flex; flex-direction: column; }
.ph-stat-lbl { font-size: .65rem; color: var(--muted); text-transform: uppercase; letter-spacing: .06em; }
.ph-stat-val { font-size: 1rem; font-weight: 700; color: var(--ink); font-variant-numeric: tabular-nums; }
.ph-stat-val.ok     { color: var(--ok); }
.ph-stat-val.warn   { color: var(--warn); }
.ph-stat-val.danger { color: var(--danger); }

.ph-dot-wrap { display: flex; flex-direction: column; align-items: center; gap: 4px; }
.ph-dot {
  width: 10px; height: 10px; border-radius: 50%;
  background: var(--faint);
}
.ph-dot.live {
  background: var(--emerald);
  box-shadow: 0 0 8px rgba(15,212,107,.6);
  animation: dot-blink 2s ease-in-out infinite;
}
@keyframes dot-blink { 0%,100% { opacity: 1 } 50% { opacity: .5 } }
.ph-dot-lbl { font-size: .6rem; color: var(--muted); }

/* ── Toolbar ── */
.ph-toolbar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: .5rem;
  min-height: 0;
}

.ph-filters {
  flex: 1;
  display: flex;
  gap: .35rem;
  overflow-x: auto;
  scrollbar-width: none;
  min-width: 0;
}
.ph-filters::-webkit-scrollbar { display: none; }

.ph-filter-btn {
  flex-shrink: 0;
  padding: .28rem .65rem;
  border-radius: 20px;
  border: 1px solid rgba(255,255,255,.1);
  background: rgba(255,255,255,.05);
  color: var(--muted);
  font-size: .72rem; font-weight: 600;
  cursor: pointer; transition: all .15s;
  white-space: nowrap;
}
.ph-filter-btn:hover { background: rgba(255,255,255,.1); color: var(--ink); }
.ph-filter-btn.active {
  background: rgba(56,189,248,.12);
  border-color: rgba(56,189,248,.3);
  color: rgb(56,189,248);
}

.ph-clear-all {
  flex-shrink: 0;
  display: flex; align-items: center; gap: .3rem;
  padding: .28rem .65rem;
  border-radius: 20px;
  border: 1px solid rgba(239,68,68,.22);
  background: rgba(239,68,68,.08);
  color: #f87171;
  font-size: .72rem; font-weight: 600;
  cursor: pointer; transition: all .15s;
}
.ph-clear-all:hover { background: rgba(239,68,68,.18); }

/* ── Body ── */
.ph-body {
  flex: 1; min-height: 0;
  overflow-y: auto;
  display: flex; flex-direction: column;
}

/* Vide */
.ph-empty {
  flex: 1; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: .5rem;
  color: var(--muted);
}
.ph-empty-ico   { font-size: 2.5rem; }
.ph-empty-title { font-size: 1rem; font-weight: 700; color: var(--ink); }
.ph-empty-sub   { font-size: .8rem; color: var(--faint); }

/* Groups */
.ph-groups { display: flex; flex-direction: column; gap: .6rem; }

.ph-group-header {
  display: flex; align-items: center; gap: .45rem;
  padding: .15rem 0;
}
.ph-app-ico  { font-size: 1rem; }
.ph-app-name { font-size: .75rem; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: .05em; flex: 1; }
.ph-app-count {
  background: rgba(56,189,248,.15);
  border: 1px solid rgba(56,189,248,.25);
  color: rgb(var(--sky-rgb));
  font-size: .62rem; font-weight: 700;
  padding: .1rem .4rem; border-radius: 20px;
}
.ph-group-clear {
  width: 22px; height: 22px; border-radius: 50%;
  border: 1px solid rgba(239,68,68,.2);
  background: rgba(239,68,68,.08);
  color: #f87171;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: all .15s;
}
.ph-group-clear:hover { background: rgba(239,68,68,.2); }

.ph-notif-card {
  display: flex; align-items: flex-start;
  justify-content: space-between;
  gap: .6rem;
  padding: .6rem .75rem;
}
.ph-notif-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.ph-notif-title {
  font-size: .82rem; font-weight: 700; color: var(--ink);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.ph-notif-text {
  font-size: .74rem; color: var(--muted);
  display: -webkit-box; -webkit-line-clamp: 2;
  -webkit-box-orient: vertical; overflow: hidden;
  line-height: 1.35;
}
.ph-notif-right {
  display: flex; flex-direction: column; align-items: flex-end; gap: .3rem;
  flex-shrink: 0;
}
.ph-notif-time {
  font-size: .62rem; color: var(--faint);
  white-space: nowrap;
}
.ph-dismiss {
  width: 20px; height: 20px; border-radius: 50%;
  border: 1px solid rgba(255,255,255,.1);
  background: rgba(255,255,255,.05);
  color: var(--faint);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: all .15s;
}
.ph-dismiss:hover { background: rgba(239,68,68,.2); border-color: rgba(239,68,68,.3); color: #f87171; }
</style>
