<template>
  <div class="pcm-overlay" @click.self="$emit('close')">
    <div class="pcm-box">

      <!-- ══════════ HEADER ══════════ -->
      <div class="pcm-head">
        <nav class="pcm-nav">
          <button v-for="t in TABS" :key="t.id"
            class="pcm-tab" :class="{ active: activeTab === t.id }"
            @click="activeTab = t.id">
            <component :is="t.icon" :size="12" />
            <span>{{ t.label }}</span>
          </button>
        </nav>
        <button class="pcm-close" @click="$emit('close')"><X :size="14" /></button>
      </div>

      <!-- ══════════ BOBINES ══════════ -->
      <div v-if="activeTab === 'spools'" class="pcm-body">

        <div class="active-row">
          <PackageCheck :size="13" class="active-ico" />
          <span class="active-lbl">Chargée</span>
          <select class="dk-select" :value="activeSpool"
            @change="setActive(($event.target as HTMLSelectElement).value)">
            <option value="">— Aucune bobine chargée —</option>
            <option v-for="s in spools" :key="s.id" :value="s.id">
              {{ s.brand }} {{ s.material.toUpperCase() }} — {{ s.colorName }} ({{ s.remaining_g }}g)
            </option>
          </select>
          <button class="btn-add" @click="openAddForm">
            <Plus :size="13" /><span>Ajouter</span>
          </button>
        </div>

        <div v-if="!spools.length" class="empty-state">
          <Package :size="36" />
          <span>Aucune bobine enregistrée</span>
          <p>Cliquez sur « Ajouter » pour enregistrer votre première bobine.</p>
        </div>
        <div v-else class="spool-grid">
          <div v-for="s in spools" :key="s.id" class="spool-card"
            :class="{ 'sc-active': s.id === activeSpool, 'sc-empty': s.empty }">
            <div v-if="s.id === activeSpool" class="sc-badge">ACTIF</div>
            <div class="sc-pastille-wrap">
              <div class="sc-pastille" :style="{ background: s.color }" />
              <div class="sc-glow"     :style="{ background: s.color }" />
            </div>
            <div class="sc-brand">{{ s.brand }}</div>
            <div class="sc-mat">{{ s.material.toUpperCase() }}</div>
            <div class="sc-color-name">{{ s.colorName }}</div>
            <div class="sc-weight-row">
              <span class="sc-rem">{{ s.remaining_g }}g</span>
              <span class="sc-sep">/</span>
              <span class="sc-tot">{{ s.weight_g }}g</span>
            </div>
            <div class="sc-bar-track">
              <div class="sc-bar-fill"
                :style="{ width: `${Math.min(100, s.weight_g > 0 ? (s.remaining_g / s.weight_g) * 100 : 0)}%`, background: s.color }" />
            </div>
            <div class="sc-actions">
              <button class="sc-btn" :class="{ 'sc-btn-active': s.id === activeSpool }"
                @click.stop="s.id === activeSpool ? setActive('') : setActive(s.id)">
                <component :is="s.id === activeSpool ? PackageX : PackageCheck" :size="12" />
              </button>
              <button class="sc-btn" @click.stop="openEditForm(s)"><Pencil :size="12" /></button>
              <button class="sc-btn sc-btn-danger" @click.stop="deleteSpool(s.id)"><Trash2 :size="12" /></button>
            </div>
          </div>
        </div>

        <Transition name="form-slide">
          <div v-if="showForm" class="spool-form">
            <div class="sf-title">{{ editId ? '✏️ Modifier la bobine' : '+ Nouvelle bobine' }}</div>
            <div class="sf-grid">
              <div class="sf-field">
                <label>Marque</label>
                <select class="dk-select" v-model="form.brand">
                  <option v-for="b in BRANDS" :key="b" :value="b">{{ b }}</option>
                </select>
              </div>
              <div class="sf-field">
                <label>Matériau</label>
                <select class="dk-select" v-model="form.material">
                  <option v-for="m in MATERIALS" :key="m" :value="m">{{ m.toUpperCase() }}</option>
                </select>
              </div>
              <div class="sf-field">
                <label>Nom couleur</label>
                <input class="dk-input" v-model="form.colorName" placeholder="ex: Rouge Vif" />
              </div>
              <div class="sf-field sf-field-color">
                <label>Couleur</label>
                <div class="color-wrap">
                  <input type="color" class="color-picker" v-model="form.color" />
                  <span class="color-swatch" :style="{ background: form.color }" />
                  <span class="color-hex">{{ form.color }}</span>
                </div>
              </div>
              <div class="sf-field">
                <label>Poids total (g)</label>
                <input class="dk-input" type="number" v-model.number="form.weight_g" min="0" step="250" />
              </div>
              <div class="sf-field">
                <label>Restant (g)</label>
                <input class="dk-input" type="number" v-model.number="form.remaining_g" min="0" />
              </div>
              <div class="sf-field">
                <label>Prix (€)</label>
                <input class="dk-input" type="number" v-model.number="form.price_eur" min="0" step="0.01" />
              </div>
              <div class="sf-field">
                <label>Acheté le</label>
                <input class="dk-input" type="date" v-model="form.purchased_at" />
              </div>
              <div class="sf-field sf-field-full">
                <label>Notes</label>
                <input class="dk-input" v-model="form.notes" placeholder="Optionnel…" />
              </div>
            </div>
            <div class="sf-actions">
              <button class="btn-ghost-sm" @click="closeForm">Annuler</button>
              <button class="btn-primary-sm" @click="saveSpool">
                {{ editId ? 'Enregistrer' : 'Créer la bobine' }}
              </button>
            </div>
          </div>
        </Transition>

        <div class="kwh-row">
          <Zap :size="12" class="kwh-ico" />
          <span class="kwh-lbl">Prix kWh</span>
          <input class="dk-input kwh-input" type="number" v-model.number="kwhPrice" step="0.001" min="0" />
          <span class="kwh-unit">€ / kWh</span>
          <button class="btn-ghost-sm" @click="saveKwh">Sauvegarder</button>
        </div>
      </div>

      <!-- ══════════ IMPRESSIONS ══════════ -->
      <div v-else-if="activeTab === 'history'" class="pcm-body">
        <div v-if="historyLoading" class="loading-state">
          <Activity :size="20" class="spin" /><span>Chargement…</span>
        </div>
        <div v-else-if="!history.length" class="empty-state">
          <History :size="36" /><span>Aucune impression trouvée</span>
        </div>
        <div v-else class="hist-list">
          <div v-for="j in history" :key="j.moonraker_id" class="hist-row">
            <div class="hist-head">
              <span class="hist-file">{{ j.filename }}</span>
              <span class="hist-date">{{ fmtDate(j.start_time) }}</span>
              <span class="hist-badge" :class="`hb-${j.status}`">{{ j.status }}</span>
            </div>
            <div class="hist-chips">
              <span class="hchip hchip-n">⏱ {{ fmtDur(j.print_duration) }}</span>
              <span v-if="j.filament_used_g != null" class="hchip hchip-n">🧵 {{ j.filament_used_g.toFixed(2) }}g</span>
              <span v-if="j.energy_kwh != null"       class="hchip hchip-e">⚡ {{ j.energy_kwh.toFixed(4) }} kWh</span>
              <span v-if="j.material_cost_eur != null" class="hchip hchip-m">Mat. {{ j.material_cost_eur.toFixed(4) }}€</span>
              <span v-if="j.energy_cost_eur != null"   class="hchip hchip-e">Élec. {{ j.energy_cost_eur.toFixed(4) }}€</span>
              <span v-if="j.total_cost_eur != null"    class="hchip hchip-t">Total {{ j.total_cost_eur.toFixed(4) }}€</span>
            </div>
            <div class="hist-assign">
              <span class="ha-lbl">Bobine :</span>
              <select class="dk-select dk-select-sm" :value="j.spool_id ?? ''"
                @change="assignSpool(j.moonraker_id, ($event.target as HTMLSelectElement).value)">
                <option value="">— Non assignée —</option>
                <option v-for="s in spools" :key="s.id" :value="s.id">
                  {{ s.brand }} {{ s.material.toUpperCase() }} — {{ s.colorName }}
                </option>
              </select>
            </div>
          </div>
        </div>
      </div>

      <!-- ══════════ MATÉRIAUX ══════════ -->
      <div v-else-if="activeTab === 'materials'" class="pcm-body">
        <div v-if="!materialStats.length" class="empty-state">
          <Layers :size="36" /><span>Aucun matériau enregistré</span>
        </div>
        <div v-else class="mat-grid">
          <div v-for="m in materialStats" :key="m.material" class="mat-card">
            <div class="mat-header">
              <span class="mat-name">{{ m.material.toUpperCase() }}</span>
              <span class="mat-count">{{ m.count }} bobine{{ m.count > 1 ? 's' : '' }}</span>
            </div>
            <div class="mat-kpis">
              <div class="mat-kpi">
                <span class="mk-val">{{ m.remaining_g.toFixed(0) }}<span class="mk-unit">g</span></span>
                <span class="mk-lbl">restants</span>
              </div>
              <div class="mat-kpi">
                <span class="mk-val">{{ m.used_g.toFixed(0) }}<span class="mk-unit">g</span></span>
                <span class="mk-lbl">utilisés</span>
              </div>
              <div class="mat-kpi mk-highlight">
                <span class="mk-val">{{ m.length_m.toFixed(0) }}<span class="mk-unit">m</span></span>
                <span class="mk-lbl">≈ restants</span>
              </div>
              <div class="mat-kpi">
                <span class="mk-val">{{ m.price_eur.toFixed(2) }}<span class="mk-unit">€</span></span>
                <span class="mk-lbl">valeur</span>
              </div>
            </div>
            <div class="mat-bar-wrap">
              <div class="mat-bar-track">
                <div class="mat-bar-rem"
                  :style="{ width: `${m.total_g > 0 ? (m.remaining_g / m.total_g) * 100 : 0}%` }" />
              </div>
              <div class="mat-bar-legend">
                <span>{{ m.remaining_g }}g restants</span>
                <span>{{ m.used_g }}g utilisés / {{ m.total_g }}g total</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ══════════ STATS ══════════ -->
      <div v-else-if="activeTab === 'stats'" class="pcm-body">

        <div class="kpi-row">
          <div class="kpi-card">
            <div class="kpi-icon kpi-icon-e"><Zap :size="15" /></div>
            <div class="kpi-num">{{ globalStats.totalKwh.toFixed(3) }}</div>
            <div class="kpi-unit">kWh</div>
            <div class="kpi-lbl">Énergie totale</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-icon kpi-icon-e"><TrendingUp :size="15" /></div>
            <div class="kpi-num">{{ globalStats.totalElecCost.toFixed(4) }}</div>
            <div class="kpi-unit">€</div>
            <div class="kpi-lbl">Coût électricité</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-icon kpi-icon-m"><Layers :size="15" /></div>
            <div class="kpi-num">{{ globalStats.totalMatCost.toFixed(4) }}</div>
            <div class="kpi-unit">€</div>
            <div class="kpi-lbl">Coût matière</div>
          </div>
          <div class="kpi-card kpi-card-total">
            <div class="kpi-icon kpi-icon-t"><DollarSign :size="15" /></div>
            <div class="kpi-num">{{ globalStats.totalCost.toFixed(4) }}</div>
            <div class="kpi-unit">€</div>
            <div class="kpi-lbl">Coût total</div>
          </div>
        </div>

        <div v-if="donutData.segments.length" class="donut-section">
          <div class="donut-wrap">
            <svg class="donut-svg" viewBox="0 0 160 160">
              <circle cx="80" cy="80" r="58" fill="none" stroke="rgba(255,255,255,.06)" stroke-width="20" />
              <g transform="rotate(-90 80 80)">
                <circle v-for="(seg, i) in donutData.segments" :key="i"
                  cx="80" cy="80" r="58" fill="none"
                  :stroke="seg.color"
                  stroke-width="20"
                  stroke-linecap="butt"
                  :stroke-dasharray="seg.dasharray"
                  :stroke-dashoffset="seg.dashoffset"
                />
              </g>
              <text x="80" y="74" text-anchor="middle" class="donut-val">{{ donutData.total }}g</text>
              <text x="80" y="91" text-anchor="middle" class="donut-sub">consommés</text>
            </svg>
          </div>
          <div class="donut-legend">
            <div v-for="seg in donutData.segments" :key="seg.label" class="dl-row">
              <span class="dl-dot" :style="{ background: seg.color }" />
              <div class="dl-info">
                <span class="dl-name">{{ seg.label }}</span>
                <span class="dl-sub">{{ seg.sublabel }}</span>
              </div>
              <div class="dl-vals">
                <span class="dl-g">{{ seg.value }}g</span>
                <span class="dl-pct">{{ (seg.pct * 100).toFixed(1) }}%</span>
              </div>
            </div>
          </div>
        </div>
        <div v-else class="empty-state">
          <BarChart3 :size="32" /><span>Aucune consommation enregistrée</span>
        </div>

        <div v-if="globalStats.printCount > 0" class="sec-stats">
          <div class="sec-stat">
            <span class="ss-val">{{ globalStats.printCount }}</span>
            <span class="ss-lbl">Impressions suivies</span>
          </div>
          <div class="sec-stat">
            <span class="ss-val">{{ globalStats.avgCost > 0 ? globalStats.avgCost.toFixed(4) + ' €' : '—' }}</span>
            <span class="ss-lbl">Coût moyen / print</span>
          </div>
          <div class="sec-stat">
            <span class="ss-val">{{ globalStats.topMaterial || '—' }}</span>
            <span class="ss-lbl">Matériau principal</span>
          </div>
        </div>
      </div>

      <!-- ══════════ ÉLECTRICITÉ ══════════ -->
      <div v-else-if="activeTab === 'electricity'" class="pcm-body">
        <div v-if="elecLoading" class="loading-state">
          <Activity :size="20" class="spin" /><span>Chargement…</span>
        </div>
        <div v-else-if="!elecMonths.length" class="empty-state">
          <Zap :size="36" />
          <span>Accumulation en cours…</span>
          <p>Le serveur snapshote la consommation mensuelle toutes les heures.<br>Les données s'accumulent mois après mois.</p>
        </div>
        <div v-else class="elec-content">
          <div class="elec-summary">
            <div class="elec-chip">
              <span class="ec-val">{{ elecTotal.kwh.toFixed(3) }} kWh</span>
              <span class="ec-lbl">Total {{ elecMonths.length }} mois</span>
            </div>
            <div class="elec-chip">
              <span class="ec-val">{{ elecTotal.cost.toFixed(2) }} €</span>
              <span class="ec-lbl">Coût total</span>
            </div>
            <div class="elec-chip">
              <span class="ec-val">{{ elecMonths.length > 0 ? (elecTotal.kwh / elecMonths.length).toFixed(3) : '—' }} kWh</span>
              <span class="ec-lbl">Moy. / mois</span>
            </div>
          </div>
          <div class="bar-chart">
            <div v-for="m in elecMonths" :key="m.month" class="bc-col">
              <span class="bc-cost">{{ m.cost.toFixed(2) }}€</span>
              <div class="bc-track">
                <div class="bc-fill" :style="{ height: `${elecMaxKwh > 0 ? (m.kwh / elecMaxKwh) * 100 : 0}%` }" />
              </div>
              <span class="bc-kwh">{{ m.kwh.toFixed(1) }}</span>
              <span class="bc-month">{{ m.month.slice(5) }}</span>
            </div>
          </div>
        </div>
      </div>

    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, markRaw } from 'vue'
import {
  X, Package, History, Zap, BarChart3, Layers, Pencil, Trash2,
  PackageCheck, PackageX, Plus, Flame, TrendingUp, DollarSign, Activity,
} from 'lucide-vue-next'

defineEmits<{ close: [] }>()

// ── Constants ──────────────────────────────────────────────────
const TABS = [
  { id: 'spools',      label: 'Bobines',     icon: markRaw(Package)   },
  { id: 'history',     label: 'Impressions', icon: markRaw(History)   },
  { id: 'materials',   label: 'Matériaux',   icon: markRaw(Layers)    },
  { id: 'stats',       label: 'Stats',       icon: markRaw(BarChart3) },
  { id: 'electricity', label: 'Élec.',       icon: markRaw(Zap)       },
]

const BRANDS = [
  'Rosa3D','Polymaker','Creality','Bambu Lab','eSUN','Prusament',
  'Fillamentum','ColorFabb','Sunlu','Hatchbox','Fiberlogy',
  'Extrudr','FormFutura','Das Filament','3DJake','Autre',
]
const MATERIALS = ['pla','hyper-pla','silk-pla','petg','tpu','mat-pla','fancy-pla','mat-petg','fancy-petg']
const DENSITIES: Record<string, number> = {
  'pla': 1.24, 'hyper-pla': 1.24, 'silk-pla': 1.24,
  'petg': 1.27, 'mat-petg': 1.27, 'fancy-petg': 1.27,
  'tpu': 1.20, 'mat-pla': 1.24, 'fancy-pla': 1.24,
}
const DONUT_R = 58
const DONUT_C = 2 * Math.PI * DONUT_R

// ── Types ──────────────────────────────────────────────────────
interface Spool {
  id: string; brand: string; material: string; colorName: string; color: string
  weight_g: number; remaining_g: number; price_eur: number; purchased_at: string; empty: boolean; notes: string
}
interface HistJob {
  moonraker_id: string; filename: string; print_duration: number; start_time: number; status: string
  spool_id: string | null; filament_used_g: number | null; energy_kwh: number | null
  material_cost_eur: number | null; energy_cost_eur: number | null; total_cost_eur: number | null
}
interface ElecMonth { month: string; kwh: number; cost: number }

// ── State ──────────────────────────────────────────────────────
const activeTab      = ref('spools')
const spools         = ref<Spool[]>([])
const activeSpool    = ref('')
const kwhPrice       = ref(0.20)
const history        = ref<HistJob[]>([])
const historyLoading = ref(false)
const elecMonths     = ref<ElecMonth[]>([])
const elecLoading    = ref(false)

// ── Form ───────────────────────────────────────────────────────
const showForm = ref(false)
const editId   = ref<string | null>(null)
const blankForm = () => ({
  brand: 'Creality', material: 'pla', colorName: '', color: '#6366f1',
  weight_g: 1000, remaining_g: 1000, price_eur: 0,
  purchased_at: new Date().toISOString().slice(0, 10), notes: '',
})
const form = ref(blankForm())

function openAddForm()    { editId.value = null; form.value = blankForm(); showForm.value = true }
function openEditForm(s: Spool) {
  editId.value = s.id
  form.value = { brand: s.brand, material: s.material, colorName: s.colorName, color: s.color,
    weight_g: s.weight_g, remaining_g: s.remaining_g, price_eur: s.price_eur,
    purchased_at: s.purchased_at, notes: s.notes }
  showForm.value = true
}
function closeForm() { showForm.value = false; editId.value = null; form.value = blankForm() }

// ── API ────────────────────────────────────────────────────────
async function loadSpools() {
  const r = await fetch('/api/spools')
  if (!r.ok) return
  const d = await r.json()
  spools.value      = d.spools ?? []
  activeSpool.value = d.active_spool_id ?? ''
  kwhPrice.value    = d.kwh_price ?? 0.20
}

async function setActive(id: string) {
  activeSpool.value = id
  await fetch('/api/spools/active', {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ spool_id: id || null }),
  })
}

async function saveSpool() {
  if (!form.value.colorName.trim()) return
  const url = editId.value ? `/api/spools/${editId.value}` : '/api/spools'
  await fetch(url, {
    method: editId.value ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(form.value),
  })
  closeForm(); await loadSpools()
}

async function deleteSpool(id: string) {
  await fetch(`/api/spools/${id}`, { method: 'DELETE' })
  await loadSpools()
}

async function saveKwh() {
  await fetch('/api/spools/settings', {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kwh_price: kwhPrice.value }),
  })
}

async function loadHistory() {
  historyLoading.value = true
  try {
    const r = await fetch('/api/spools/print-history')
    if (r.ok) {
      const d = await r.json()
      history.value = d.jobs ?? []
      if (d.spools?.length) spools.value = d.spools
    }
  } finally { historyLoading.value = false }
}

async function assignSpool(jobId: string, spoolId: string) {
  await fetch(`/api/spools/jobs/${jobId}/assign`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ spool_id: spoolId || null }),
  })
  await loadHistory(); await loadSpools()
}

async function loadElec() {
  elecLoading.value = true
  try {
    const r = await fetch('/api/spools/electricity')
    if (r.ok) {
      const d = await r.json()
      elecMonths.value = d.months ?? []
      if (d.kwh_price) kwhPrice.value = d.kwh_price
    }
  } finally { elecLoading.value = false }
}

// ── Helpers ────────────────────────────────────────────────────
function fmtDate(ts: number) {
  return new Date(ts * 1000).toLocaleDateString('fr-FR', {
    day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit',
  })
}
function fmtDur(s: number) {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60)
  return h > 0 ? `${h}h${String(m).padStart(2, '0')}` : `${m}min`
}
function gramsToMeters(g: number, mat: string) {
  const d = DENSITIES[mat.toLowerCase()] ?? 1.24
  return g / (d * Math.PI * 0.0875 * 0.0875 * 100)
}

// ── Computed ───────────────────────────────────────────────────
const materialStats = computed(() => {
  const map: Record<string, { material: string; count: number; total_g: number; remaining_g: number; used_g: number; price_eur: number; length_m: number }> = {}
  for (const s of spools.value) {
    if (!map[s.material]) map[s.material] = { material: s.material, count: 0, total_g: 0, remaining_g: 0, used_g: 0, price_eur: 0, length_m: 0 }
    const e = map[s.material]
    e.count++;  e.total_g += s.weight_g;  e.remaining_g += s.remaining_g
    e.used_g   += Math.max(0, s.weight_g - s.remaining_g)
    e.price_eur += s.price_eur
    e.length_m  += gramsToMeters(s.remaining_g, s.material)
  }
  return Object.values(map).sort((a, b) => b.total_g - a.total_g)
})

const globalStats = computed(() => {
  const js = history.value
  const totalKwh      = js.reduce((s, j) => s + (j.energy_kwh ?? 0), 0)
  const totalElecCost = js.reduce((s, j) => s + (j.energy_cost_eur ?? 0), 0)
  const totalMatCost  = js.reduce((s, j) => s + (j.material_cost_eur ?? 0), 0)
  const totalCost     = js.reduce((s, j) => s + (j.total_cost_eur ?? 0), 0)
  const withCost      = js.filter(j => j.total_cost_eur != null)
  const avgCost       = withCost.length ? totalCost / withCost.length : 0
  const matUsage: Record<string, number> = {}
  for (const s of spools.value) matUsage[s.material] = (matUsage[s.material] ?? 0) + Math.max(0, s.weight_g - s.remaining_g)
  const topMaterial   = Object.entries(matUsage).sort(([,a],[,b]) => b - a)[0]?.[0]?.toUpperCase() ?? ''
  return { totalKwh, totalElecCost, totalMatCost, totalCost, printCount: js.length, avgCost, topMaterial }
})

const donutData = computed(() => {
  const items = spools.value
    .map(s => ({ label: `${s.brand} ${s.material.toUpperCase()}`, sublabel: s.colorName, color: s.color || '#6366f1', value: Math.max(0, s.weight_g - s.remaining_g) }))
    .filter(i => i.value > 0).sort((a, b) => b.value - a.value).slice(0, 7)
  const total = items.reduce((s, i) => s + i.value, 0)
  if (!total) return { segments: [], total: 0 }
  let cum = 0
  const segments = items.map(item => {
    const pct = item.value / total
    const seg = { ...item, pct, dasharray: `${pct * DONUT_C} ${DONUT_C - pct * DONUT_C}`, dashoffset: -(cum * DONUT_C) }
    cum += pct; return seg
  })
  return { segments, total }
})

const elecTotal  = computed(() => ({ kwh: elecMonths.value.reduce((s, m) => s + m.kwh, 0), cost: elecMonths.value.reduce((s, m) => s + m.cost, 0) }))
const elecMaxKwh = computed(() => Math.max(...elecMonths.value.map(m => m.kwh), 1))

onMounted(async () => { await loadSpools(); loadHistory(); loadElec() })
</script>

<style scoped>
/* ══════════════════════════════════════════════════
   OVERLAY + BOX
══════════════════════════════════════════════════ */
.pcm-overlay {
  position: fixed; inset: 0; z-index: 9000;
  background: rgba(0,0,0,.82);
  display: flex; align-items: center; justify-content: center;
  backdrop-filter: blur(4px);
}
.pcm-box {
  width: 740px; max-width: 96vw; max-height: 88vh;
  display: flex; flex-direction: column;
  border-radius: 20px;
  background: rgba(10,12,22,.97);
  border: 1px solid rgba(255,255,255,.1);
  box-shadow: 0 40px 120px rgba(0,0,0,.95), inset 0 1px 0 rgba(255,255,255,.07);
  overflow: hidden;
}

/* ══════════════════════════════════════════════════
   HEADER / TABS
══════════════════════════════════════════════════ */
.pcm-head {
  display: flex; align-items: stretch;
  border-bottom: 1px solid rgba(255,255,255,.07);
  flex-shrink: 0;
}
.pcm-nav { display: flex; flex: 1; }
.pcm-tab {
  display: flex; align-items: center; gap: .32rem;
  padding: .6rem .9rem; font-size: .72rem; font-weight: 600;
  color: var(--muted); border: none; background: none; cursor: pointer;
  border-bottom: 2px solid transparent; margin-bottom: -1px;
  transition: color .15s, border-color .15s; white-space: nowrap;
}
.pcm-tab:hover { color: var(--ink); }
.pcm-tab.active { color: rgb(var(--violet-rgb)); border-bottom-color: rgb(var(--violet-rgb)); }
.pcm-close {
  width: 44px; display: flex; align-items: center; justify-content: center;
  border-left: 1px solid rgba(255,255,255,.06); color: var(--muted);
  cursor: pointer; background: none; border-top: none; border-right: none; border-bottom: none;
  transition: color .12s; flex-shrink: 0;
}
.pcm-close:hover { color: var(--ink); background: rgba(255,255,255,.05); }

/* ══════════════════════════════════════════════════
   BODY
══════════════════════════════════════════════════ */
.pcm-body {
  flex: 1; min-height: 0; overflow-y: auto;
  padding: .85rem .9rem;
  display: flex; flex-direction: column; gap: .7rem;
}
.pcm-body::-webkit-scrollbar { width: 4px; }
.pcm-body::-webkit-scrollbar-track { background: transparent; }
.pcm-body::-webkit-scrollbar-thumb { background: rgba(255,255,255,.1); border-radius: 2px; }

/* ══════════════════════════════════════════════════
   FORM CONTROLS
══════════════════════════════════════════════════ */
.dk-select, .dk-input {
  background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.1);
  color: #e2e8f0; border-radius: 8px; padding: .38rem .6rem;
  font-size: .78rem; font-family: inherit; color-scheme: dark;
  transition: border-color .15s;
}
.dk-select { cursor: pointer; }
.dk-select:focus, .dk-input:focus { outline: none; border-color: rgba(var(--violet-rgb),.5); }
.dk-select option { background: #0f1120; color: #e2e8f0; }
.dk-select-sm { font-size: .7rem; padding: .28rem .5rem; }

/* ══════════════════════════════════════════════════
   BOBINES — Active row
══════════════════════════════════════════════════ */
.active-row {
  display: flex; align-items: center; gap: .5rem;
  padding: .5rem .6rem; border-radius: 10px;
  background: rgba(var(--violet-rgb),.06); border: 1px solid rgba(var(--violet-rgb),.15);
  flex-shrink: 0;
}
.active-ico { color: rgb(var(--violet-rgb)); flex-shrink: 0; }
.active-lbl { font-size: .7rem; font-weight: 700; color: rgb(var(--violet-rgb)); white-space: nowrap; }
.active-row .dk-select { flex: 1; }

.btn-add {
  display: flex; align-items: center; gap: .3rem;
  padding: .38rem .75rem; border-radius: 8px;
  background: rgba(var(--violet-rgb),.18); border: 1px solid rgba(var(--violet-rgb),.35);
  color: rgb(var(--violet-rgb)); font-size: .75rem; font-weight: 700;
  cursor: pointer; flex-shrink: 0; transition: all .15s;
}
.btn-add:hover { background: rgba(var(--violet-rgb),.28); }

/* ══════════════════════════════════════════════════
   BOBINES — Spool grid
══════════════════════════════════════════════════ */
.spool-grid {
  display: grid; grid-template-columns: repeat(3, 1fr);
  gap: .6rem;
}
.spool-card {
  position: relative; border-radius: 14px;
  background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.08);
  padding: .8rem .65rem .55rem;
  display: flex; flex-direction: column; align-items: center; gap: .25rem;
  transition: border-color .15s, box-shadow .15s;
  cursor: default;
}
.spool-card:hover { border-color: rgba(255,255,255,.16); }
.sc-active {
  border-color: rgba(var(--violet-rgb),.45) !important;
  box-shadow: 0 0 16px rgba(var(--violet-rgb),.18), inset 0 0 0 1px rgba(var(--violet-rgb),.1);
}
.sc-empty { opacity: .45; }

.sc-badge {
  position: absolute; top: .45rem; right: .45rem;
  font-size: .52rem; font-weight: 800; letter-spacing: .08em;
  padding: .1rem .38rem; border-radius: 20px;
  background: rgba(var(--violet-rgb),.25); color: rgb(var(--violet-rgb));
  border: 1px solid rgba(var(--violet-rgb),.35);
}

.sc-pastille-wrap { position: relative; margin-bottom: .25rem; }
.sc-pastille {
  width: 36px; height: 36px; border-radius: 50%;
  border: 2px solid rgba(255,255,255,.2); flex-shrink: 0;
}
.sc-glow {
  position: absolute; inset: -4px; border-radius: 50%;
  opacity: .25; filter: blur(8px); pointer-events: none;
}

.sc-brand     { font-size: .7rem; font-weight: 700; color: var(--ink); text-align: center; line-height: 1.2; }
.sc-mat       { font-size: .8rem; font-weight: 900; color: var(--ink); text-align: center; letter-spacing: .03em; }
.sc-color-name { font-size: .62rem; color: var(--muted); text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; width: 100%; }

.sc-weight-row { display: flex; align-items: baseline; gap: .2rem; margin-top: .1rem; }
.sc-rem  { font-size: .82rem; font-weight: 800; color: var(--ink); font-variant-numeric: tabular-nums; }
.sc-sep  { font-size: .65rem; color: var(--faint); }
.sc-tot  { font-size: .65rem; color: var(--muted); font-variant-numeric: tabular-nums; }

.sc-bar-track {
  width: 100%; height: 3px; border-radius: 2px;
  background: rgba(255,255,255,.07); overflow: hidden; margin-top: .18rem;
}
.sc-bar-fill { height: 100%; border-radius: 2px; transition: width .4s ease; opacity: .9; }

.sc-actions { display: flex; gap: .28rem; margin-top: .4rem; }
.sc-btn {
  width: 28px; height: 28px; border-radius: 7px;
  border: 1px solid rgba(255,255,255,.08); background: rgba(255,255,255,.05);
  display: flex; align-items: center; justify-content: center;
  color: var(--muted); cursor: pointer; transition: all .12s;
}
.sc-btn:hover { background: rgba(255,255,255,.12); color: var(--ink); }
.sc-btn-active { background: rgba(var(--violet-rgb),.15); border-color: rgba(var(--violet-rgb),.3); color: rgb(var(--violet-rgb)); }
.sc-btn-danger:hover { background: rgba(239,68,68,.18); border-color: rgba(239,68,68,.35); color: #f87171; }

/* ══════════════════════════════════════════════════
   BOBINES — Form slide
══════════════════════════════════════════════════ */
.spool-form {
  border: 1px solid rgba(var(--violet-rgb),.2); border-radius: 14px;
  padding: .8rem .85rem;
  background: rgba(var(--violet-rgb),.04);
}
.sf-title { font-size: .78rem; font-weight: 700; color: rgb(var(--violet-rgb)); margin-bottom: .6rem; }
.sf-grid  { display: grid; grid-template-columns: 1fr 1fr; gap: .45rem .65rem; }
.sf-field { display: flex; flex-direction: column; gap: .2rem; }
.sf-field-full { grid-column: 1 / -1; }
.sf-field label { font-size: .62rem; font-weight: 600; color: var(--faint); }
.sf-field .dk-select, .sf-field .dk-input { width: 100%; }

.sf-field-color .dk-select,
.sf-field-color .dk-input { width: auto; }
.color-wrap { display: flex; align-items: center; gap: .4rem; }
.color-picker { width: 34px; height: 30px; padding: 2px; border-radius: 6px; border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.06); cursor: pointer; }
.color-swatch { width: 18px; height: 18px; border-radius: 50%; border: 1px solid rgba(255,255,255,.2); flex-shrink: 0; }
.color-hex { font-size: .7rem; color: var(--muted); font-family: monospace; }

.sf-actions { display: flex; gap: .4rem; justify-content: flex-end; margin-top: .6rem; }

.form-slide-enter-active { transition: all .25s cubic-bezier(.34,1.56,.64,1); }
.form-slide-leave-active { transition: all .18s ease; }
.form-slide-enter-from   { opacity: 0; transform: translateY(-8px) scaleY(.97); }
.form-slide-leave-to     { opacity: 0; transform: translateY(-6px); }

/* ══════════════════════════════════════════════════
   BOBINES — kWh row
══════════════════════════════════════════════════ */
.kwh-row {
  display: flex; align-items: center; gap: .5rem;
  padding: .45rem .6rem; border-radius: 9px;
  background: rgba(255,255,255,.03); border: 1px solid rgba(255,255,255,.07);
  flex-shrink: 0;
}
.kwh-ico  { color: rgb(var(--amber-rgb)); flex-shrink: 0; }
.kwh-lbl  { font-size: .72rem; font-weight: 600; color: var(--muted); flex: 1; }
.kwh-input { width: 80px; text-align: right; }
.kwh-unit { font-size: .7rem; color: var(--faint); white-space: nowrap; }

/* ══════════════════════════════════════════════════
   IMPRESSIONS
══════════════════════════════════════════════════ */
.hist-list { display: flex; flex-direction: column; gap: .45rem; }
.hist-row {
  display: flex; flex-direction: column; gap: .32rem;
  padding: .6rem .7rem; border-radius: 11px;
  background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.07);
}
.hist-head { display: flex; align-items: center; gap: .5rem; min-width: 0; }
.hist-file { font-size: .78rem; font-weight: 600; color: var(--ink); flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.hist-date { font-size: .63rem; color: var(--muted); white-space: nowrap; flex-shrink: 0; }
.hist-badge {
  font-size: .6rem; font-weight: 700; padding: .1rem .42rem; border-radius: 20px;
  text-transform: uppercase; letter-spacing: .04em; flex-shrink: 0;
}
.hb-completed { background: rgba(15,212,107,.15); color: var(--emerald); }
.hb-cancelled { background: rgba(var(--rose-rgb),.12); color: rgb(var(--rose-rgb)); }
.hb-error     { background: rgba(var(--amber-rgb),.12); color: rgb(var(--amber-rgb)); }

.hist-chips { display: flex; flex-wrap: wrap; gap: .28rem; }
.hchip {
  font-size: .68rem; padding: .1rem .45rem; border-radius: 20px;
  border: 1px solid rgba(255,255,255,.08); font-variant-numeric: tabular-nums;
}
.hchip-n { background: rgba(255,255,255,.05); color: var(--muted); }
.hchip-e { background: rgba(var(--amber-rgb),.08); border-color: rgba(var(--amber-rgb),.2); color: rgb(var(--amber-rgb)); }
.hchip-m { background: rgba(var(--violet-rgb),.08); border-color: rgba(var(--violet-rgb),.2); color: rgb(var(--violet-rgb)); }
.hchip-t { background: rgba(15,212,107,.08); border-color: rgba(15,212,107,.2); color: var(--emerald); font-weight: 700; }

.hist-assign { display: flex; align-items: center; gap: .4rem; }
.ha-lbl { font-size: .63rem; color: var(--faint); flex-shrink: 0; }
.hist-assign .dk-select { flex: 1; }

/* ══════════════════════════════════════════════════
   MATÉRIAUX
══════════════════════════════════════════════════ */
.mat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: .6rem; }
.mat-card {
  padding: .8rem .85rem; border-radius: 14px;
  background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.08);
  display: flex; flex-direction: column; gap: .5rem;
}
.mat-header { display: flex; align-items: baseline; justify-content: space-between; }
.mat-name  { font-size: 1.1rem; font-weight: 900; color: var(--ink); letter-spacing: .02em; }
.mat-count { font-size: .68rem; color: var(--muted); }

.mat-kpis { display: grid; grid-template-columns: 1fr 1fr 1fr 1fr; gap: .3rem; }
.mat-kpi  { display: flex; flex-direction: column; align-items: center; gap: .1rem; padding: .3rem .2rem; border-radius: 8px; background: rgba(255,255,255,.04); }
.mk-highlight { background: rgba(var(--violet-rgb),.08); border: 1px solid rgba(var(--violet-rgb),.15); }
.mk-val  { font-size: .82rem; font-weight: 800; color: var(--ink); font-variant-numeric: tabular-nums; line-height: 1; }
.mk-unit { font-size: .6rem; font-weight: 600; color: var(--muted); margin-left: .05rem; }
.mk-lbl  { font-size: .58rem; color: var(--faint); }

.mat-bar-wrap { display: flex; flex-direction: column; gap: .22rem; }
.mat-bar-track {
  height: 4px; border-radius: 2px; background: rgba(255,255,255,.07); overflow: hidden;
}
.mat-bar-rem {
  height: 100%; border-radius: 2px;
  background: linear-gradient(to right, rgba(var(--violet-rgb),.6), rgb(var(--violet-rgb)));
  transition: width .5s ease;
}
.mat-bar-legend { display: flex; justify-content: space-between; font-size: .6rem; color: var(--faint); }

/* ══════════════════════════════════════════════════
   STATS — KPI
══════════════════════════════════════════════════ */
.kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: .55rem; flex-shrink: 0; }
.kpi-card {
  display: flex; flex-direction: column; align-items: center; gap: .2rem;
  padding: .75rem .5rem; border-radius: 13px;
  background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.08);
  text-align: center;
}
.kpi-card-total {
  background: rgba(var(--violet-rgb),.06);
  border-color: rgba(var(--violet-rgb),.2);
}
.kpi-icon {
  width: 30px; height: 30px; border-radius: 8px;
  display: flex; align-items: center; justify-content: center; margin-bottom: .1rem;
}
.kpi-icon-e { background: rgba(var(--amber-rgb),.12); color: rgb(var(--amber-rgb)); }
.kpi-icon-m { background: rgba(var(--violet-rgb),.12); color: rgb(var(--violet-rgb)); }
.kpi-icon-t { background: rgba(15,212,107,.12); color: var(--emerald); }
.kpi-num  { font-size: 1.15rem; font-weight: 900; color: var(--ink); font-variant-numeric: tabular-nums; line-height: 1; }
.kpi-unit { font-size: .65rem; font-weight: 600; color: var(--muted); margin-top: -.1rem; }
.kpi-lbl  { font-size: .62rem; color: var(--faint); }

/* ══════════════════════════════════════════════════
   STATS — Donut
══════════════════════════════════════════════════ */
.donut-section {
  display: flex; align-items: center; gap: 1.2rem;
  padding: .7rem .8rem; border-radius: 14px;
  background: rgba(255,255,255,.03); border: 1px solid rgba(255,255,255,.07);
}
.donut-wrap { flex-shrink: 0; }
.donut-svg  { width: 160px; height: 160px; }
.donut-val  { font-size: 18px; font-weight: 900; fill: var(--ink, #f1f5f9); font-variant-numeric: tabular-nums; }
.donut-sub  { font-size: 10px; font-weight: 500; fill: var(--muted, #94a3b8); }

.donut-legend { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: .35rem; }
.dl-row { display: flex; align-items: center; gap: .5rem; }
.dl-dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
.dl-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: .05rem; }
.dl-name { font-size: .72rem; font-weight: 700; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dl-sub  { font-size: .62rem; color: var(--muted); }
.dl-vals { display: flex; flex-direction: column; align-items: flex-end; flex-shrink: 0; }
.dl-g    { font-size: .72rem; font-weight: 700; color: var(--ink); font-variant-numeric: tabular-nums; }
.dl-pct  { font-size: .6rem; color: var(--muted); font-variant-numeric: tabular-nums; }

/* ══════════════════════════════════════════════════
   STATS — Secondary
══════════════════════════════════════════════════ */
.sec-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: .5rem; }
.sec-stat {
  display: flex; flex-direction: column; align-items: center; gap: .15rem;
  padding: .6rem .4rem; border-radius: 10px;
  background: rgba(255,255,255,.03); border: 1px solid rgba(255,255,255,.07);
  text-align: center;
}
.ss-val { font-size: 1rem; font-weight: 800; color: var(--ink); font-variant-numeric: tabular-nums; }
.ss-lbl { font-size: .62rem; color: var(--muted); }

/* ══════════════════════════════════════════════════
   ÉLECTRICITÉ
══════════════════════════════════════════════════ */
.elec-content { display: flex; flex-direction: column; gap: .7rem; flex: 1; }
.elec-summary { display: flex; gap: .55rem; flex-shrink: 0; }
.elec-chip {
  flex: 1; display: flex; flex-direction: column; align-items: center; gap: .12rem;
  padding: .6rem .4rem; border-radius: 11px;
  background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.08);
}
.ec-val { font-size: 1.05rem; font-weight: 800; color: var(--ink); font-variant-numeric: tabular-nums; }
.ec-lbl { font-size: .63rem; color: var(--muted); }

.bar-chart {
  display: flex; align-items: flex-end; gap: .4rem;
  height: 180px; padding: 0 .2rem; overflow-x: auto;
  flex: 1;
}
.bc-col { display: flex; flex-direction: column; align-items: center; gap: .15rem; flex: 1; min-width: 32px; }
.bc-cost  { font-size: .58rem; color: var(--emerald); font-weight: 700; white-space: nowrap; }
.bc-track { flex: 1; width: 100%; display: flex; align-items: flex-end; }
.bc-fill  {
  width: 100%; border-radius: 5px 5px 0 0; min-height: 3px;
  background: linear-gradient(to top, rgba(var(--violet-rgb),.8), rgba(var(--violet-rgb),.35));
  box-shadow: 0 0 10px rgba(var(--violet-rgb),.25);
  transition: height .5s cubic-bezier(.34,1.56,.64,1);
}
.bc-kwh   { font-size: .58rem; color: var(--muted); font-variant-numeric: tabular-nums; }
.bc-month { font-size: .62rem; font-weight: 700; color: var(--faint); }

/* ══════════════════════════════════════════════════
   BUTTONS
══════════════════════════════════════════════════ */
.btn-primary-sm {
  padding: .38rem .9rem; border-radius: 8px; border: none;
  background: rgb(var(--violet-rgb)); color: #fff;
  font-size: .76rem; font-weight: 700; cursor: pointer;
  transition: opacity .15s, transform .1s;
}
.btn-primary-sm:hover  { opacity: .88; }
.btn-primary-sm:active { transform: scale(.97); }
.btn-ghost-sm {
  padding: .38rem .9rem; border-radius: 8px;
  border: 1px solid rgba(255,255,255,.12); background: rgba(255,255,255,.06);
  color: var(--muted); font-size: .76rem; font-weight: 600; cursor: pointer;
  transition: all .15s;
}
.btn-ghost-sm:hover { background: rgba(255,255,255,.12); color: var(--ink); }

/* ══════════════════════════════════════════════════
   SHARED
══════════════════════════════════════════════════ */
.empty-state {
  flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: .55rem; padding: 2.5rem 1rem; color: var(--faint);
  text-align: center;
}
.empty-state span { font-size: .88rem; font-weight: 600; }
.empty-state p    { font-size: .76rem; color: var(--faint); line-height: 1.5; max-width: 340px; margin: 0; }
.loading-state {
  flex: 1; display: flex; align-items: center; justify-content: center; gap: .6rem;
  color: var(--muted); font-size: .84rem; padding: 2rem;
}
@keyframes spin { to { transform: rotate(360deg); } }
.spin { animation: spin 1s linear infinite; }
</style>
