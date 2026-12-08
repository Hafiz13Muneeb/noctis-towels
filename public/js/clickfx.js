// ──────────────────────────────────────────────────────────────
// clickfx.js — tactile click feedback.
//   · A short WebAudio "tick" (triangle wave, 880 → 220 Hz).
//   · A small party-popper confetti burst at the click point.
//
// Party popper is behind ONE flag: set PARTY_POPPER_ENABLED to
// false to remove it completely (sound stays). Confetti is also
// skipped entirely under prefers-reduced-motion.
// ──────────────────────────────────────────────────────────────

import { REDUCED } from './animations.js';

/** Flip to false to drop the confetti burst, keep the click sound. */
export const PARTY_POPPER_ENABLED = true;

const SOUND_KEY = 'noctis_click_sound';

// Default ON (unmuted). Persisted so the choice survives reloads.
let soundMuted = (() => {
  try {
    return localStorage.getItem(SOUND_KEY) === 'off';
  } catch {
    return false;
  }
})();

export function isSoundMuted() {
  return soundMuted;
}

export function setSoundMuted(muted) {
  soundMuted = Boolean(muted);
  try {
    localStorage.setItem(SOUND_KEY, soundMuted ? 'off' : 'on');
  } catch {
    /* private mode — preference just won't persist */
  }
  return soundMuted;
}

export function toggleSound() {
  return setSoundMuted(!soundMuted);
}

const CONFETTI_COLORS = ['#a78bfa', '#c4b5fd', '#7c3aed', '#e9d5ff', '#8b5cf6'];

let audioCtx = null;

function ensureAudio() {
  if (audioCtx) return audioCtx;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  try {
    audioCtx = new Ctor();
  } catch {
    audioCtx = null;
  }
  return audioCtx;
}

/** One short mechanical click. */
function playClick() {
  if (soundMuted) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(880, now);
  osc.frequency.exponentialRampToValueAtTime(220, now + 0.09);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.12, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);

  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.11);
}

/** Party-popper confetti burst — transform-only, self-removing. */
function burst(x, y) {
  if (!PARTY_POPPER_ENABLED || REDUCED) return;
  if (typeof gsap === 'undefined') return;

  const layer = document.createElement('div');
  layer.className = 'clickfx-layer';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText =
    `position:fixed;left:${x}px;top:${y}px;width:0;height:0;z-index:80;pointer-events:none;`;

  const count = 10;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span');
    const angle = (Math.PI * 2 * i) / count + gsap.utils.random(-0.22, 0.22);
    const dist = gsap.utils.random(34, 84);
    const size = gsap.utils.random(4, 8);
    p.style.cssText =
      `position:absolute;width:${size}px;height:${size}px;` +
      `background:${CONFETTI_COLORS[i % CONFETTI_COLORS.length]};` +
      `border-radius:${i % 3 === 0 ? '50%' : '1px'};will-change:transform,opacity;`;
    layer.appendChild(p);

    gsap.set(p, { xPercent: -50, yPercent: -50, scale: 1, opacity: 1 });
    gsap.to(p, {
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist + gsap.utils.random(6, 22), // slight gravity
      rotation: gsap.utils.random(-220, 220),
      scale: gsap.utils.random(0.35, 0.75),
      opacity: 0,
      duration: gsap.utils.random(0.55, 0.85),
      ease: 'power2.out',
    });
  }

  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 1000);
}

function reflectSoundButton(btn) {
  const on = !soundMuted;
  btn.classList.toggle('is-muted', !on);
  btn.setAttribute('aria-pressed', String(!on));
  btn.setAttribute('aria-label', on ? 'Mute click sound' : 'Unmute click sound');
  btn.title = on ? 'Click sound: on' : 'Click sound: off';
  btn.querySelector('#soundOnIcon')?.classList.toggle('hidden', !on);
  btn.querySelector('#soundOffIcon')?.classList.toggle('hidden', on);
}

/**
 * Global, one-time. Desktop pointers only: on a phone every tap
 * producing a click + burst would be noise.
 */
export function initClickFx() {
  // The mute control is wired first so it reflects the stored state
  // even before any pointer interaction.
  const btn = document.getElementById('soundToggle');
  if (btn) {
    reflectSoundButton(btn);
    btn.addEventListener('click', () => {
      const muted = toggleSound();
      reflectSoundButton(btn);
      // Confirmation tick when switching back on
      if (!muted) playClick();
    });
  }

  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  let downX = 0;
  let downY = 0;
  let downAt = 0;

  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== undefined && e.button !== 0) return; // primary only
      downX = e.clientX;
      downY = e.clientY;
      downAt = performance.now();
      playClick();
    },
    { passive: true },
  );

  window.addEventListener(
    'pointerup',
    (e) => {
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      const held = performance.now() - downAt;
      // Tap, not a drag/hold → confetti
      if (moved < 8 && held < 700) burst(e.clientX, e.clientY);
    },
    { passive: true },
  );
}
