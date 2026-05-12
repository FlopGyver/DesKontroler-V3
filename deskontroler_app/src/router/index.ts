import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

// ── Vues built-in (chargement lazy) ──────────────────────────
const views = {
  HomeView:     () => import('@/views/HomeView.vue'),
  MeteoView:    () => import('@/views/MeteoView.vue'),
  MediaView:    () => import('@/views/MediaView.vue'),
  TimerView:    () => import('@/views/TimerView.vue'),
  PrinterView:  () => import('@/views/PrinterView.vue'),
  SettingsView: () => import('@/views/SettingsView.vue'),
  GridView:     () => import('@/views/GridView.vue'),
  MaisonView:   () => import('@/views/MaisonView.vue'),
  ProxmoxView:     () => import('@/views/ProxmoxView.vue'),
  MonitoringView:  () => import('@/views/MonitoringView.vue'),
  TraktView:       () => import('@/views/TraktView.vue'),
}

// ── Routes statiques (toujours présentes) ────────────────────
const staticRoutes: RouteRecordRaw[] = [
  { path: '/',         component: views.HomeView     },
  { path: '/meteo',    component: views.MeteoView    },
  { path: '/media',    component: views.MediaView    },
  { path: '/timer',    component: views.TimerView    },
  { path: '/printer',  component: views.PrinterView  },
  { path: '/settings', component: views.SettingsView },
  { path: '/maison',   component: views.MaisonView   },
  { path: '/proxmox',    component: views.ProxmoxView    },
  { path: '/monitoring', component: views.MonitoringView },
  { path: '/trakt',      component: views.TraktView      },
  // Pages custom dynamiques
  { path: '/page/:id', component: views.GridView     },
  // Fallback
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

const router = createRouter({
  history: createWebHistory(),
  routes:  staticRoutes,
})

export default router
export { views }
