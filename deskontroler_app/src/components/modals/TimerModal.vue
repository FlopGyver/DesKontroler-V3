<template>
  <Teleport to="body">
    <div class="tm-overlay">
      <div class="tm-box">
        <div class="tm-icon">⏰</div>
        <h2 class="tm-title">Temps écoulé !</h2>
        <div class="tm-actions">
          <button class="tm-btn tm-extend" @click="addFive">
            <span class="tm-n">+5</span>
            <span class="tm-lbl">min</span>
          </button>
          <button class="tm-btn tm-stop" @click="stop">
            <span class="tm-n">✕</span>
            <span class="tm-lbl">Arrêter</span>
          </button>
          <button class="tm-btn tm-goto" @click="goToTimer">
            <span class="tm-n">↗</span>
            <span class="tm-lbl">Voir</span>
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { useTimerStore } from '@/stores/timer'
import { useRouter } from 'vue-router'
const timer  = useTimerStore()
const router = useRouter()
function addFive()    { if (timer.modalId !== null) timer.extendTimer(timer.modalId, 5); else timer.dismissModal() }
function stop()       { if (timer.modalId !== null) timer.removeTimer(timer.modalId); else timer.dismissModal() }
function goToTimer()  { timer.dismissModal(); router.push('/timer') }
</script>

<style scoped>
.tm-overlay {
  position: fixed; inset: 0; z-index: 9999;
  display: flex; align-items: center; justify-content: center;
  background: rgba(0,0,0,.78);
  animation: tm-in .25s ease;
}
@keyframes tm-in { from { opacity: 0 } to { opacity: 1 } }

.tm-box {
  display: flex; flex-direction: column; align-items: center; gap: 1.2rem;
  background: rgba(10, 14, 12, 0.97);
  border: 1px solid rgba(255,255,255,.12);
  border-radius: 22px; padding: 2.2rem 1.8rem 1.8rem;
  width: min(340px, 88vw);
  box-shadow: 0 24px 60px rgba(0,0,0,.55);
  animation: tm-up .25s cubic-bezier(.22,1,.36,1);
}
@keyframes tm-up {
  from { transform: translateY(20px) scale(.97); opacity: 0 }
  to   { transform: none; opacity: 1 }
}

.tm-icon  { font-size: 3.2rem; line-height: 1; }
.tm-title { font-size: 1.5rem; font-weight: 800; color: var(--ink); letter-spacing: -.02em; margin: 0; }

.tm-actions { display: flex; gap: .6rem; width: 100%; }
.tm-btn {
  flex: 1; display: flex; flex-direction: column; align-items: center; gap: .2rem;
  padding: .9rem .4rem; border: none; border-radius: 14px; cursor: pointer; transition: all .15s;
}
.tm-btn:active { transform: scale(.95); }
.tm-n   { font-size: 1.3rem; font-weight: 800; line-height: 1; }
.tm-lbl { font-size: .65rem; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; }

.tm-extend { background: rgba(15,212,107,.12); border: 1px solid rgba(15,212,107,.28); color: var(--emerald); }
.tm-extend:hover { background: rgba(15,212,107,.2); }
.tm-stop   { background: rgba(239,68,68,.1);    border: 1px solid rgba(239,68,68,.22);  color: var(--danger); }
.tm-stop:hover { background: rgba(239,68,68,.18); }
.tm-goto   { background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.11); color: var(--muted); }
.tm-goto:hover { background: rgba(255,255,255,.12); color: var(--ink); }
</style>
