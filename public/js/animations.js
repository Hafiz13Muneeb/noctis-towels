// ──────────────────────────────────────────────────────────────
// animations.js — the GSAP/ScrollTrigger motion layer.
//
// Contract:
//  · All ScrollTriggers/tweens created here are registered in
//    `liveTriggers` / `liveTweens` (page-level) or the `liveScene*`
//    sets (product scene only).
//    Re-rendering the product display must call destroyProductScene()
//    so the static page animations (hero, parallax, craft, headings)
//    survive. destroyScene() is the full teardown for route changes.
//  · Transform/opacity only — no layout reads/writes per frame.
//  · `prefers-reduced-motion: reduce` disables every ambient
//    motion; CSS transitions remain functional but instant.
// ──────────────────────────────────────────────────────────────

const hasGsap = typeof gsap !== 'undefined';
const hasST = hasGsap && typeof ScrollTrigger !== 'undefined';
export const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let registered = false;
const liveTriggers = new Set();
const liveTweens = new Set();
// Product-scene animations — killed on every re-render of the collection.
const liveSceneTriggers = new Set();
const liveSceneTweens = new Set();

function ensureRegistration() {
  if (hasST && !registered) {
    gsap.registerPlugin(ScrollTrigger);
    registered = true;
  }
}

/** Wrap a ScrollTrigger creation so it lands in the right kill-list. */
function trackTrigger(factory, scene = false) {
  if (!hasST || REDUCED) return null;
  ensureRegistration();
  const trigger = factory();
  if (trigger) (scene ? liveSceneTriggers : liveTriggers).add(trigger);
  return trigger;
}

/** Wrap a tween creation so it lands in the right kill-list. */
function trackTween(factory, scene = false) {
  if (!hasGsap || REDUCED) return null;
  const tween = factory();
  if (tween) (scene ? liveSceneTweens : liveTweens).add(tween);
  return tween;
}

/**
 * Kill every animation this module created (page-level + product scene).
 * Use for full teardown / route changes.
 */
export function destroyScene() {
  for (const t of liveTriggers) { t.kill(); }
  for (const tw of liveTweens) { tw.kill(); }
  for (const t of liveSceneTriggers) { t.kill(); }
  for (const tw of liveSceneTweens) { tw.kill(); }
  liveTriggers.clear();
  liveTweens.clear();
  liveSceneTriggers.clear();
  liveSceneTweens.clear();
}

/**
 * Kill ONLY the product-scene animations. Static page animations
 * (hero, parallax, section headings, craft counters) stay alive when
 * the product grid/field re-renders after an image load or resize.
 */
export function destroyProductScene() {
  for (const t of liveSceneTriggers) { t.kill(); }
  for (const tw of liveSceneTweens) { tw.kill(); }
  liveSceneTriggers.clear();
  liveSceneTweens.clear();
}

// ── Ambient floating (3D-depth impression) ────────────────────
export function floatElement(el, { distance = 12, rotation = 1.6 } = {}, scene = false) {
  if (!hasGsap || REDUCED || !el) return null;
  return trackTween(
    () =>
      gsap.to(el, {
        y: () => gsap.utils.random(-distance, -distance / 2),
        rotation: () => gsap.utils.random(-rotation, rotation),
        duration: () => gsap.utils.random(2.6, 4.4),
        delay: () => gsap.utils.random(0, 1.2),
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1,
      }),
    scene,
  );
}

// ── Scroll parallax: background layers at different depths ────
export function initParallax() {
  trackTrigger(() =>
    gsap.to('.bg-orb--1', {
      yPercent: 42,
      ease: 'none',
      scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 1.2 },
    }),
  );
  trackTrigger(() =>
    gsap.to('.bg-orb--2', {
      yPercent: -28,
      ease: 'none',
      scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 1.6 },
    }),
  );
  trackTrigger(() =>
    gsap.to('.bg-orb--3', {
      yPercent: -18,
      ease: 'none',
      scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 0.8 },
    }),
  );
  trackTrigger(() =>
    gsap.to('.bg-grid', {
      yPercent: 14,
      ease: 'none',
      scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 1 },
    }),
  );
}

// ── Hero entrance + scroll drift ──────────────────────────────
export function initHero() {
  if (!hasGsap || REDUCED) return;

  trackTween(() =>
    gsap.from('.hero-fade', {
      y: 44,
      opacity: 0,
      duration: 1.1,
      stagger: 0.14,
      ease: 'power3.out',
      delay: 0.15,
    }),
  );

  document.querySelectorAll('[data-float]').forEach((el, i) => {
    floatElement(el, { distance: 16 + i * 4, rotation: 2 + i });
  });

  trackTrigger(() =>
    gsap.to('.hero-shapes', {
      yPercent: 22,
      opacity: 0.35,
      ease: 'none',
      scrollTrigger: { trigger: '.hero-shapes', start: 'top top', end: 'bottom top', scrub: 1 },
    }),
  );
}

// ── Product cards: high-elevation scroll transition ───────────
export function revealProductCards(grid) {
  if (!hasGsap || REDUCED || !grid) return;

  const cards = grid.querySelectorAll('.product-card');
  cards.forEach((card, i) => {
    trackTween(
      () =>
        gsap.from(card, {
          y: 130,
          opacity: 0,
          duration: 1.05,
          ease: 'power3.out',
          delay: (i % 3) * 0.12,
          scrollTrigger: { trigger: card, start: 'top 88%', once: true },
        }),
      true,
    );
    // Floating towel inside its geometric frame — depth impression.
    const frame = card.querySelector('.shape-frame');
    if (frame) floatElement(frame, { distance: 10, rotation: 1.2 }, true);
  });
}

// ── Craft section: ghost word + counters ──────────────────────
export function initCraft() {
  trackTrigger(() =>
    gsap.fromTo(
      '.craft-ghost',
      { xPercent: 8 },
      {
        xPercent: -12,
        ease: 'none',
        scrollTrigger: { trigger: '#craft', start: 'top bottom', end: 'bottom top', scrub: 1.2 },
      },
    ),
  );

  trackTrigger(() =>
    gsap.from('.stat-card', {
      y: 70,
      opacity: 0,
      stagger: 0.15,
      duration: 0.9,
      ease: 'power3.out',
      scrollTrigger: { trigger: '.stat-card', start: 'top 85%', once: true },
    }),
  );

  // Count-up numbers (once, on reveal)
  document.querySelectorAll('[data-count]').forEach((el) => {
    const target = Number(el.dataset.count) || 0;
    if (!hasST || REDUCED) {
      el.textContent = String(target);
      return;
    }
    ensureRegistration();
    const trigger = ScrollTrigger.create({
      trigger: el,
      start: 'top 85%',
      once: true,
      onEnter: () => {
        const tween = gsap.fromTo(
          el,
          { textContent: 0 },
          {
            textContent: target,
            duration: 1.6,
            ease: 'power2.out',
            snap: { textContent: 1 },
            onUpdate() {
              el.textContent = String(Math.round(Number(el.textContent)));
            },
          },
        );
        liveTweens.add(tween);
      },
    });
    liveTriggers.add(trigger);
  });
}

// ── Section headings reveal ────────────────────────────────────
export function initSectionHeadings() {
  trackTrigger(() =>
    gsap.from('#collection h2, #craft h2', {
      y: 60,
      opacity: 0,
      duration: 1,
      ease: 'power3.out',
      stagger: 0.1,
      scrollTrigger: { trigger: '#collection', start: 'top 75%', once: true },
    }),
  );
}

// ── Custom cursor FX: diamond "dummy" cursor + lagging glow ────
// The real OS cursor is hidden via `html.no-native-cursor`; this
// diamond takes its place. Global, one-time (not part of
// destroyScene — it belongs to the whole document).
export function initCursorFx() {
  if (!hasGsap || REDUCED) return;
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  const glow = document.querySelector('.cursor-glow');
  const dot = document.querySelector('.cursor-dot');
  if (!glow || !dot) return;

  // Hide the native cursor everywhere for the whole session
  document.documentElement.classList.add('no-native-cursor');

  gsap.set([glow, dot], { xPercent: -50, yPercent: -50 });
  const glowX = gsap.quickTo(glow, 'x', { duration: 0.6, ease: 'power3' });
  const glowY = gsap.quickTo(glow, 'y', { duration: 0.6, ease: 'power3' });
  // Snappy tracking — the diamond feels attached to the hand
  const dotX = gsap.quickTo(dot, 'x', { duration: 0.09, ease: 'power2' });
  const dotY = gsap.quickTo(dot, 'y', { duration: 0.09, ease: 'power2' });
  const dotScale = gsap.quickTo(dot, 'scale', { duration: 0.28, ease: 'power3' });

  // Slow perpetual spin — the diamond reads as a live gem
  gsap.to(dot, { rotation: 360, duration: 9, repeat: -1, ease: 'none' });

  window.addEventListener(
    'pointermove',
    (e) => {
      document.body.classList.add('cursor-active');
      glowX(e.clientX);
      glowY(e.clientY);
      dotX(e.clientX);
      dotY(e.clientY);
    },
    { passive: true },
  );

  // Grow over anything interactive
  const HOT = 'a, button, input, textarea, select, [role="button"], .shape-frame';
  document.addEventListener(
    'pointerover',
    (e) => {
      if (e.target.closest?.(HOT)) dotScale(2.1);
    },
    { passive: true },
  );
  document.addEventListener(
    'pointerout',
    (e) => {
      if (e.target.closest?.(HOT)) dotScale(1);
    },
    { passive: true },
  );

  document.documentElement.addEventListener('pointerleave', () => {
    document.body.classList.remove('cursor-active');
  });
}

// ── Pointer tilt (3D) for a card — hover par thora sa tilt ─────
export function makeTilt(el, { max = 9 } = {}) {
  if (!hasGsap || REDUCED || !el) return null;
  gsap.set(el, { transformPerspective: 720 });
  const rX = gsap.quickTo(el, 'rotationX', { duration: 0.45, ease: 'power2' });
  const rY = gsap.quickTo(el, 'rotationY', { duration: 0.45, ease: 'power2' });
  return {
    move(e) {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      rY(px * max * 2);
      rX(-py * max * 2);
    },
    reset() {
      rX(0);
      rY(0);
    },
  };
}

// ── Space field: items rise into view on scroll ────────────────
export function revealSpaceItems(field) {
  if (!hasGsap || REDUCED || !field) return;
  const items = field.querySelectorAll('.space-item');
  if (!items.length) return;
  const cards = field.querySelectorAll('.space-item .product-card');
  // Start when the field is properly in view and cap the stagger so a
  // large catalogue doesn't turn the entrance into a long queue.
  const stagger = Math.min(0.07, 0.5 / items.length);
  const start = { trigger: field, start: 'top 78%', once: true };

  trackTween(
    () => gsap.from(items, { opacity: 0, duration: 0.55, ease: 'power2.out', stagger, scrollTrigger: start }),
    true,
  );
  trackTween(
    () =>
      gsap.from(cards, {
        y: 56,
        scale: 0.94,
        duration: 0.8,
        ease: 'power3.out',
        stagger,
        scrollTrigger: { ...start },
      }),
    true,
  );
}

/**
 * Mouse parallax across the space field: every item drifts toward
 * the cursor proportionally to its depth factor (data-depth).
 * Returns a cleanup function that removes the listeners.
 */
export function attachPointerParallax(field) {
  if (!hasGsap || REDUCED || !field) return () => {};
  const layers = Array.from(field.querySelectorAll('.space-item')).map((el) => {
    const depth = Number(el.dataset.depth || 0.6);
    return {
      depth,
      qx: gsap.quickTo(el, 'x', { duration: 0.9, ease: 'power3' }),
      qy: gsap.quickTo(el, 'y', { duration: 0.9, ease: 'power3' }),
    };
  });

  const onMove = (e) => {
    const r = field.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width - 0.5;
    const ny = (e.clientY - r.top) / r.height - 0.5;
    for (const l of layers) {
      l.qx(nx * 46 * l.depth);
      l.qy(ny * 30 * l.depth);
    }
  };
  const onLeave = () => {
    for (const l of layers) {
      l.qx(0);
      l.qy(0);
    }
  };

  field.addEventListener('pointermove', onMove, { passive: true });
  field.addEventListener('pointerleave', onLeave);
  return () => {
    field.removeEventListener('pointermove', onMove);
    field.removeEventListener('pointerleave', onLeave);
  };
}
