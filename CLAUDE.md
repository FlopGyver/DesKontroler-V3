# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Layout

All application code lives in `deskontroler_app/`. The repo root also contains `D1 mini/` (IoT firmware), `VueJS/` (legacy projects), and `cue-sdk-python-master/` (external lib).

```
deskontroler_app/
├── src/               # Vue 3 frontend
│   ├── views/         # Page-level components (one per route)
│   ├── components/    # Reusable components (widgets/, modals/)
│   ├── stores/        # Pinia stores — primary app logic
│   ├── router/        # Vue Router (index.ts — 8 static routes)
│   └── types/         # Centralized TypeScript types (index.ts)
├── server/            # Express backend (port 3001)
│   └── routes/        # API route modules (config, weather, ha, rss, media)
└── chrome-extension/  # Manifest V3 extension — media bridge
```

## Commands

All commands run from `deskontroler_app/`.

```bash
npm run dev           # Vite dev server (port 5173, proxies /api → :3001)
npm run dev:server    # Express backend with hot-reload (tsx watch)
npm run build         # Type-check + Vite production build → dist/
npm run preview       # Preview production build
npm run start         # Run production server (serves dist/ + API on :3001)
```

No test runner is configured.

## Architecture

### Two-Process Dev Setup

- **Frontend**: Vite (`:5173`) — Vue 3 SPA, proxies `/api` and `/ws` to the backend
- **Backend**: Express (`:3001`) — API proxy layer + WebSocket relay; in production also serves `dist/`

Both must run simultaneously in development (`npm run dev` + `npm run dev:server` in separate terminals).

### State Management (Pinia Stores)

Stores are the core of the app — they own all real-time connections and business logic:

| Store | Responsibility |
|-------|---------------|
| `config.ts` | Load/save `config.json` from backend; all user settings & page definitions |
| `mqtt.ts` | MQTT client lifecycle; phone/peripherals battery & notifications; handler registry for other stores |
| `media.ts` | YouTube Music / YouTube / Twitch state via Chrome extension polling |
| `ha.ts` | Home Assistant WebSocket; entity state; JWT auth; auto-reconnect |
| `weather.ts` | OpenWeatherMap polling every 10 min (via server proxy) |
| `printer.ts` | Moonraker WebSocket; GCode commands; print progress |
| `timer.ts` | Timer state persisted to `localStorage` (`desk-timer-v1`) |
| `ui.ts` | UI-only state (e.g., home edit mode toggle) |

Stores communicate through shared config and cross-subscriptions. Each store manages its own WebSocket/polling lifecycle. Config is loaded from the backend on startup; timer state uses localStorage.

### Real-Time Communication Pattern

- **MQTT** (`mqtt.ts`): Central pub/sub bus for IoT devices. Other stores register handlers via the MQTT store's handler registry. Topics use `+`/`#` wildcards.
- **Home Assistant** (`ha.ts`): WebSocket with HA's JSON-RPC protocol; auto-reconnects every 5s.
- **Printer** (`printer.ts`): Direct Moonraker WebSocket; auto-reconnects every 5s.
- **Twitch** (`server/index.ts`): WebSocket relay — Chrome extension connects as `/ws/twitch-source`, dashboard subscribes as `/ws/twitch-view`.
- **Chrome Extension** → Backend: HTTP polling at `/api/media/chrome/status` + commands via `/api/media/chrome/command` (POST).

### Backend API Surface

| Route | Purpose |
|-------|---------|
| `GET /api/config` | Read `config/config.json` |
| `POST /api/config` | Write `config/config.json` |
| `GET /api/weather` | Proxy to OpenWeatherMap (key stored server-side) |
| `GET /api/health` | Health check |
| `POST /api/open-url` | Open a URL in the local browser |
| `/api/media/*` | Chrome extension command/status relay |
| `/ws/twitch-source` | Chrome extension WebSocket input |
| `/ws/twitch-view` | Dashboard WebSocket output |

### Chrome Extension

MV3 extension in `chrome-extension/`. Four content scripts inject into YouTube Music, YouTube, Twitch, and the dashboard itself. The background service worker bridges commands between the extension and the backend HTTP API. Load unpacked in Chrome for development — no build step required.

### Grid/Widget System

The home page uses GridStack for a drag-and-drop widget grid. Widget definitions (type, position, size, config) are stored in `config.json` under each page. The `GridView` route (`/page/:id`) renders custom user-created pages with the same widget system. Edit mode is toggled via `useUiStore`.

## Key Defaults (embedded in `stores/config.ts`)

```
MQTT broker:   192.168.1.44:9001 (WebSocket)
Home Assistant: http://192.168.1.180:8123
Media bridge:  http://192.168.1.27:8080
Weather city:  Saint-Just-Malmont, FR
```

## TypeScript Notes

- `tsconfig.app.json` disables `noUnusedLocals` and `noUnusedParameters` — unused vars are not errors.
- Path alias `@` maps to `src/`.
- Server code uses `tsx` for direct TypeScript execution (no compile step for dev).
