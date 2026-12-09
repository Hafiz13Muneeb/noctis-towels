// ──────────────────────────────────────────────────────────────
// storefront.js — dynamic product display, two modes:
//   · Desktop (≥1024px): "space field" — towels scattered across
//     the void, floating constantly, reacting to the cursor,
//     draggable with an elastic snap back home, 3D tilt on hover.
//   · Mobile / narrow: asymmetric grid (still floating + tilt).
// Every re-render destroys the previous animation scene first.
// ──────────────────────────────────────────────────────────────

import { api, ApiError } from './api.js';
import { showToast } from './toast.js';
import { orderModal, setSessionUser } from './orderModal.js';
import { initClickFx } from './clickfx.js';
import {
  REDUCED,
  destroyProductScene,
  floatElement,
  makeTilt,
  initParallax,
  initHero,
  initCraft,
  initCursorFx,
  initSectionHeadings,
  revealProductCards,
  revealSpaceItems,
  attachPointerParallax,
} from './animations.js';

// Polygon hover-overlay variants — cycled so neighbours never match.
const OVERLAY_SHAPES = ['go-shard', 'go-cut', 'go-blade', 'go-notch'];

const grid = document.getElementById('productGrid');
const field = document.getElementById('productField');
const fieldHint = document.getElementById('fieldHint');
const stateBox = document.getElementById('productsState');
const stateText = document.getElementById('productsStateText');
const footerWhatsApp = document.getElementById('footerWhatsApp');
const fieldProgress = document.getElementById('fieldProgress');
const fieldProgressFill = document.getElementById('fieldProgressFill');
const fieldProgressThumb = document.getElementById('fieldProgressThumb');

// Auth / branding elements
const signInBtn = document.getElementById('signInBtn');
const heroSignIn = document.getElementById('heroSignIn');
const userMenu = document.getElementById('userMenu');
const userMenuBtn = document.getElementById('userMenuBtn');
const userDropdown = document.getElementById('userDropdown');
const userAvatar = document.getElementById('userAvatar');
const userAvatarFallback = document.getElementById('userAvatarFallback');
const userName = document.getElementById('userName');
const myOrdersBtn = document.getElementById('myOrdersBtn');
const signOutBtn = document.getElementById('signOutBtn');

const desktopMQ = window.matchMedia('(min-width: 1024px)');

let products = [];
let sessionUser = null; // { name, email, avatarUrl } | null
let googleEnabled = false; // set from /api/config
let draggables = [];
let parallaxCleanup = () => {};

// ── States ────────────────────────────────────────────────────
function showState(text) {
  stateText.textContent = text;
  stateBox.classList.remove('hidden');
}
function hideState() {
  stateBox.classList.add('hidden');
}

// ── Card builder (shared by grid + space scene) ───────────────
function buildCard(product, index, { withMeta = true, canOpen = null } = {}) {
  const card = document.createElement('article');
  card.className = 'product-card';
  card.dataset.id = product.id;

  const frame = document.createElement('button');
  frame.type = 'button';
  frame.className = 'shape-frame group';
  frame.setAttribute(
    'aria-label',
    `Order ${product.title}, $${Number(product.price).toFixed(2)}`,
  );

  const halo = document.createElement('span');
  halo.className = 'shape-halo';

  // Transparent-PNG friendly: no shape class on the inner box —
  // fixed size only, images float free with a drop-shadow glow.
  const inner = document.createElement('span');
  inner.className = 'shape-inner';
  const img = document.createElement('img');
  img.src = product.imageUrl;
  img.alt = product.title;
  img.loading = 'lazy';
  img.decoding = 'async';
  img.draggable = false;
  inner.appendChild(img);

  // Polygon hover-reveal overlay — a distinct shard per product
  const overlay = document.createElement('span');
  overlay.className = `glass-overlay ${OVERLAY_SHAPES[index % OVERLAY_SHAPES.length]}`;

  const accent = document.createElement('span');
  accent.className = 'overlay-accent';

  const name = document.createElement('span');
  name.className = 'block font-display font-semibold text-base sm:text-lg leading-snug';
  name.textContent = product.title;

  const price = document.createElement('span');
  price.className = 'block text-lavender font-medium text-sm mt-1';
  price.textContent = `$${Number(product.price).toFixed(2)}`;

  const material = document.createElement('span');
  material.className = 'block text-fog text-xs mt-1.5 leading-relaxed';
  material.textContent = product.material;

  const cta = document.createElement('span');
  cta.className =
    'mt-3 inline-flex items-center gap-2 rounded-lg border border-violet-500/40 bg-violet-500/15 ' +
    'px-3 py-1.5 text-[11px] font-medium text-lavender transition-colors group-hover:bg-violet-500/30';
  cta.textContent = 'Order via WhatsApp →';

  overlay.append(accent, name, price, material, cta);
  frame.append(halo, inner, overlay);
  card.appendChild(frame);

  // Pointer tilt (3D) — applies to both modes
  const tilt = makeTilt(frame, { max: 9 });
  if (tilt) {
    frame.addEventListener('pointermove', tilt.move);
    frame.addEventListener('pointerleave', tilt.reset);
    frame.addEventListener('blur', tilt.reset);
  }

  // Click → WhatsApp order confirmation modal
  frame.addEventListener('click', () => {
    if (canOpen && !canOpen()) return; // e.g. just-finished drag
    orderModal.open(product);
  });

  if (withMeta) {
    const meta = document.createElement('div');
    meta.className = 'mt-5 flex items-center justify-between gap-3 px-1';
    const metaName = document.createElement('h3');
    metaName.className = 'font-display font-semibold text-sm truncate';
    metaName.textContent = product.title;
    const metaPrice = document.createElement('p');
    metaPrice.className = 'text-lavender text-sm font-medium shrink-0';
    metaPrice.textContent = `$${Number(product.price).toFixed(2)}`;
    meta.append(metaName, metaPrice);
    card.appendChild(meta);
  }

  return card;
}

// ── Mode A: asymmetric grid (mobile / narrow) ─────────────────
function renderGrid(list) {
  field.classList.add('hidden');
  fieldHint.classList.add('hidden');
  fieldProgress?.classList.add('hidden');
  // Drop the previous desktop scene so stale nodes/tweens never linger
  // after a breakpoint change (destroyProductScene already killed them).
  field.innerHTML = '';
  field.scrollLeft = 0;
  grid.classList.remove('hidden');
  grid.innerHTML = '';

  const fragment = document.createDocumentFragment();
  list.forEach((product, i) => fragment.appendChild(buildCard(product, i)));
  grid.appendChild(fragment);

  revealProductCards(grid);
}

// ── Mode B: horizontal space corridor (desktop) ───────────────
// Items live inside a real-width inner track (.space-track), so the
// field viewport scrolls naturally no matter how many products exist.
// Positions are pixel-based and every card gets the same stride, which
// guarantees consistent spacing and prevents cards stacking at the end.
const CARD_MIN_W = 220;
const CARD_MAX_W = 290;
const CARD_GAP = 72; // horizontal breathing room between cards
const CARD_PAD_Y = 40;

function computeSpaceLayout(count, trackH) {
  const cardW = Math.max(
    CARD_MIN_W,
    Math.min(CARD_MAX_W, Math.round(trackH * 0.36)),
  );
  const cardH = Math.round((cardW * 5) / 4); // matches .shape-frame aspect-ratio 4/5
  const padX = Math.max(56, Math.round(cardW * 0.3));
  const stride = cardW + CARD_GAP;
  const availableH = Math.max(120, trackH - cardH - CARD_PAD_Y * 2);
  // Staggered vertical slots so the corridor reads as a scattered field,
  // but never so high that a card clips at the top/bottom.
  const ySlots = [0.16, 0.78, 0.34, 0.92, 0.52, 0.86, 0.24, 0.68, 0.42, 0.95];

  const items = [];
  for (let i = 0; i < count; i++) {
    const y = CARD_PAD_Y + Math.round(ySlots[i % ySlots.length] * availableH);
    items.push({ x: padX + i * stride, y, w: cardW });
  }

  const totalW = count === 0 ? 0 : padX + (count - 1) * stride + cardW + padX;
  return { items, totalW };
}

function renderSpaceScene(list) {
  grid.classList.add('hidden');
  grid.innerHTML = '';
  field.classList.remove('hidden');
  fieldHint.classList.remove('hidden');
  field.innerHTML = '';
  field.scrollLeft = 0;

  // The field is the scroll viewport; the track is the real content width.
  const track = document.createElement('div');
  track.className = 'space-track';
  field.appendChild(track);

  const trackH = track.clientHeight || Math.round(window.innerHeight * 0.72);
  const layout = computeSpaceLayout(list.length, trackH);
  // Centre small catalogues; long ones stay left-aligned and scroll.
  const shift =
    layout.totalW < field.clientWidth
      ? Math.round((field.clientWidth - layout.totalW) / 2)
      : 0;
  spaceLayoutKey = `${list.length}:${layout.items[0]?.w || 0}:${
    shift ? field.clientWidth : 0
  }`;
  track.style.width = `${Math.max(layout.totalW, field.clientWidth)}px`;

  list.forEach((product, i) => {
    const pos = layout.items[i];

    // Outer layer: cursor parallax (data-depth read by animations.js)
    const item = document.createElement('div');
    item.className = 'space-item';
    item.style.left = `${pos.x + shift}px`;
    item.style.top = `${pos.y}px`;
    item.style.width = `${pos.w}px`;
    item.style.zIndex = String(10 + (i % 6));
    item.dataset.depth = String(0.35 + (i % 4) * 0.18);

    // Middle layer: drag surface (x/y owned by Draggable)
    const dragLayer = document.createElement('div');
    dragLayer.className = 'space-drag';

    // Drag-vs-click state must exist BEFORE the card is built,
    // so the card's click handler can consult it via canOpen.
    let dragged = false;

    const card = buildCard(product, i, { withMeta: false, canOpen: () => !dragged });
    dragLayer.appendChild(card);
    item.appendChild(dragLayer);
    track.appendChild(item);

    // Constant ambient float — gentle, on the frame only.
    floatElement(card.querySelector('.shape-frame'), { distance: 8, rotation: 1.1 }, true);

    // Drag with elastic snap back home. Bounds use the track (full content),
    // not the viewport, so off-screen items never get clamped into a pile.
    if (typeof Draggable !== 'undefined' && !REDUCED) {
      const d = Draggable.create(dragLayer, {
        type: 'x,y',
        bounds: track,
        edgeResistance: 0.82,
        onPress() {
          gsap.killTweensOf(dragLayer); // stop any return tween
        },
        onDragStart() {
          dragged = true;
        },
        onRelease() {
          // Drop → elastic effect → back to its own place
          gsap.to(dragLayer, {
            x: 0,
            y: 0,
            duration: 0.9,
            ease: 'elastic.out(1, 0.45)',
            overwrite: 'auto',
          });
          setTimeout(() => {
            dragged = false;
          }, 140);
        },
      })[0];
      draggables.push(d);
    }
  });

  revealSpaceItems(field);
  updateFieldProgress();
  parallaxCleanup();
  parallaxCleanup = attachPointerParallax(field);
}

// ── Horizontal corridor progress bar ──────────────────────────
function updateFieldProgress() {
  if (!fieldProgress) return;
  const maxScroll = field.scrollWidth - field.clientWidth;
  const canScroll =
    maxScroll > 4 && desktopMQ.matches && !field.classList.contains('hidden');
  fieldProgress.classList.toggle('hidden', !canScroll);
  if (!canScroll) return;
  const ratio = maxScroll > 0 ? field.scrollLeft / maxScroll : 0;
  const pct = Math.min(100, Math.max(0, ratio * 100));
  if (fieldProgressFill) fieldProgressFill.style.width = `${pct}%`;
  if (fieldProgressThumb) fieldProgressThumb.style.left = `${pct}%`;
}

field.addEventListener('scroll', updateFieldProgress, { passive: true });

// Recompute the corridor on resize (debounced) so spacing stays consistent
// at every desktop width. Re-render only when the card size actually changes,
// so a width-only resize never resets the visitor's scroll position.
let resizeTimer = null;
let spaceLayoutKey = '';
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    updateFieldProgress();
    if (!desktopMQ.matches || !products.length || field.classList.contains('hidden')) return;
    const next = computeSpaceLayout(products.length, field.clientHeight);
    const nextKey = `${products.length}:${next.items[0]?.w || 0}:${
      next.totalW < field.clientWidth ? field.clientWidth : 0
    }`;
    if (nextKey === spaceLayoutKey) return;
    renderCurrent();
  }, 180);
});

// Drag-to-pan on the empty field background (cards keep their own drag).
let fieldPan = null;
field.addEventListener('pointerdown', (e) => {
  if (!desktopMQ.matches || e.button !== 0) return;
  if (e.target.closest('.space-drag, .shape-frame, button, a, input')) return;
  fieldPan = { x: e.clientX, scrollLeft: field.scrollLeft, id: e.pointerId };
  field.classList.add('is-panning');
  field.setPointerCapture(e.pointerId);
});
field.addEventListener('pointermove', (e) => {
  if (!fieldPan || fieldPan.id !== e.pointerId) return;
  field.scrollLeft = fieldPan.scrollLeft - (e.clientX - fieldPan.x);
});
function endFieldPan(e) {
  if (!fieldPan || (e && fieldPan.id !== e.pointerId)) return;
  fieldPan = null;
  field.classList.remove('is-panning');
}
field.addEventListener('pointerup', endFieldPan);
field.addEventListener('pointercancel', endFieldPan);

// Vertical mouse-wheel → horizontal corridor scroll, but ONLY while
// the corridor itself can still scroll; at either end the page takes
// over so normal scrolling never gets trapped.
field.addEventListener(
  'wheel',
  (e) => {
    if (!desktopMQ.matches) return;
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return; // horizontal trackpad already fine
    const maxScroll = field.scrollWidth - field.clientWidth;
    if (maxScroll <= 4) return; // single screen — let the page scroll
    const atStart = field.scrollLeft <= 0 && e.deltaY < 0;
    const atEnd = field.scrollLeft >= maxScroll - 1 && e.deltaY > 0;
    if (atStart || atEnd) return; // release to page scroll at the edges
    e.preventDefault();
    field.scrollLeft += e.deltaY;
  },
  { passive: false },
);

// ── Mode switch ───────────────────────────────────────────────
function renderCurrent() {
  // Animation-layer cleanup before ANY re-render (ScrollTrigger hygiene)
  // Only the product scene is rebuilt, so page-level animations survive.
  destroyProductScene();
  for (const d of draggables) d.kill();
  draggables = [];
  parallaxCleanup();
  parallaxCleanup = () => {};

  if (!products.length) return;
  if (desktopMQ.matches) renderSpaceScene(products);
  else renderGrid(products);
}

// ── Branding (admin-panel controlled) ─────────────────────────
function setText(id, value) {
  const el = document.getElementById(id);
  if (el && value) el.textContent = value;
}

// Avatar with a graceful initials fallback (blocked image, no picture, offline)
function showAvatarFallback() {
  userAvatar?.classList.add('hidden');
  userAvatarFallback?.classList.remove('hidden');
}

function renderUserAvatar(user) {
  const initial =
    (user?.name || user?.email || '?').trim().charAt(0).toUpperCase() || '?';
  if (userAvatarFallback) userAvatarFallback.textContent = initial;
  if (!userAvatar) return;

  userAvatar.onerror = showAvatarFallback;

  const url = user?.avatarUrl;
  if (!url) {
    userAvatar.removeAttribute('src');
    showAvatarFallback();
    return;
  }
  userAvatar.src = url;
  userAvatar.classList.remove('hidden');
  userAvatarFallback?.classList.add('hidden');
}

function applyBranding(config) {
  setText('brandNameNav', config.brand);
  setText('brandNameFooter', config.brand);
  setText('heroTagline', config.tagline);
  setText('heroTitleTop', config.heroTitleTop);
  setText('heroTitleBottom', config.heroTitleBottom);
  setText('heroSubtitle', config.heroSubtitle);
  setText('footerText', config.footerText);
  document.title = `${config.brand} — ${config.tagline}`;

  if (config.logoUrl) {
    for (const [imgId, markId] of [['brandLogo', 'brandMarkDefault'], ['brandLogoFooter', 'brandMarkDefaultFooter']]) {
      const img = document.getElementById(imgId);
      const mark = document.getElementById(markId);
      if (img && mark) {
        img.src = config.logoUrl;
        img.classList.remove('hidden');
        mark.classList.add('hidden');
      }
    }
  }

  if (config.contactEmail) {
    const box = document.getElementById('footerContactEmail');
    const link = document.getElementById('footerContactEmailLink');
    if (box && link) {
      link.textContent = config.contactEmail;
      link.href = `mailto:${config.contactEmail}`;
      box.classList.remove('hidden');
    }
  }

  // Customer sign-in is ALWAYS visible (Google-only). When Google
  // credentials are not configured yet, clicking explains the setup.
  renderAuthState();
}

// Auth visibility depends only on the session — keep it independent
// of the /api/config response so sign-in still works if config fails.
function renderAuthState() {
  const showSignIn = !sessionUser;
  signInBtn?.classList.toggle('hidden', !showSignIn);
  heroSignIn?.classList.toggle('hidden', !showSignIn);
  userMenu?.classList.toggle('hidden', !sessionUser);
  if (sessionUser) {
    if (userName) userName.textContent = sessionUser.name;
    renderUserAvatar(sessionUser);
  }
}

// ── Auth (Google-only) ────────────────────────────────────────
function goSignIn() {
  if (!googleEnabled) {
    showToast('Google sign-in is being set up — the owner needs to add GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET in .env', { type: 'info', duration: 5000 });
    return;
  }
  window.location.href = '/api/auth/google';
}

signInBtn?.addEventListener('click', goSignIn);
heroSignIn?.addEventListener('click', goSignIn);
signOutBtn?.addEventListener('click', async () => {
  try { await api.post('/api/auth/logout', {}); } catch { /* cookie clear best-effort */ }
  window.location.href = '/';
});
userMenuBtn?.addEventListener('click', () => userDropdown.classList.toggle('hidden'));
document.addEventListener('click', (e) => {
  if (userMenu && !userMenu.contains(e.target)) userDropdown.classList.add('hidden');
});

// ── My Orders ─────────────────────────────────────────────────
const myOrdersModal = document.getElementById('myOrdersModal');
myOrdersBtn?.addEventListener('click', () => {
  userDropdown.classList.add('hidden');
  openMyOrders();
});
document.getElementById('myOrdersClose')?.addEventListener('click', closeMyOrders);
myOrdersModal?.querySelector('.modal-backdrop')?.addEventListener('click', closeMyOrders);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && myOrdersModal?.classList.contains('is-open')) {
    closeMyOrders();
  }
});

async function openMyOrders() {
  myOrdersModal.classList.remove('hidden');
  requestAnimationFrame(() => myOrdersModal.classList.add('is-open'));
  document.body.style.overflow = 'hidden';

  const list = document.getElementById('myOrdersList');
  const empty = document.getElementById('myOrdersEmpty');
  list.innerHTML = '';
  empty.classList.add('hidden');

  try {
    const orders = await api.get('/api/my/orders');
    if (!orders.length) {
      empty.classList.remove('hidden');
      return;
    }
    for (const o of orders) {
      const row = document.createElement('div');
      row.className = 'flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3';
      const left = document.createElement('div');
      left.className = 'min-w-0';
      const title = document.createElement('p');
      title.className = 'font-medium text-sm truncate';
      title.textContent = o.productTitle;
      const meta = document.createElement('p');
      meta.className = 'text-xs text-fog mt-0.5';
      meta.textContent = new Date(o.createdAt).toLocaleString();
      left.append(title, meta);
      const price = document.createElement('p');
      price.className = 'text-lavender text-sm font-medium shrink-0';
      price.textContent = `$${Number(o.productPrice).toFixed(2)}`;
      row.append(left, price);
      list.appendChild(row);
    }
  } catch (err) {
    showToast(err.message || 'Could not load orders', { type: 'error' });
    closeMyOrders();
  }
}

function closeMyOrders() {
  myOrdersModal.classList.remove('is-open');
  document.body.style.overflow = '';
  setTimeout(() => myOrdersModal.classList.add('hidden'), 300);
}

// ── Boot ──────────────────────────────────────────────────────
async function boot() {
  document.getElementById('year').textContent = String(new Date().getFullYear());

  // Ambient + scroll animations (static sections)
  initParallax();
  initHero();
  initSectionHeadings();
  initCraft();
  initCursorFx();
  initClickFx();

  // Fetch config (branding + WhatsApp + google flag), session, and products
  const [configRes, sessionRes, productsRes] = await Promise.allSettled([
    api.get('/api/config'),
    api.get('/api/auth/session'),
    api.get('/api/products'),
  ]);

  // Session is independent of config: resolve the signed-in user and
  // wire the order modal's "My Orders" button immediately.
  if (sessionRes.status === 'fulfilled') {
    sessionUser = sessionRes.value?.user || null;
  }
  setSessionUser(sessionUser);
  renderAuthState();

  if (configRes.status === 'fulfilled') {
    googleEnabled = Boolean(configRes.value.googleEnabled);
    applyBranding(configRes.value);
    orderModal.setConfig({ whatsappNumber: configRes.value.whatsappNumber });
    if (footerWhatsApp) {
      footerWhatsApp.href = `https://wa.me/${configRes.value.whatsappNumber}`;
      footerWhatsApp.target = '_blank';
      footerWhatsApp.rel = 'noopener noreferrer';
    }
    // URL feedback from the Google OAuth round-trip
    const params = new URLSearchParams(window.location.search);
    if (params.get('signedIn')) {
      showToast(`Welcome to the void, ${sessionUser?.name || 'traveller'}`, { type: 'success' });
      history.replaceState({}, '', '/');
    } else if (params.get('authError')) {
      const map = {
        google_not_configured: 'Google sign-in is not configured yet — add credentials in .env.',
        google_state_mismatch: 'Sign-in session expired. Please try again.',
        google_failed: 'Google sign-in failed. Please try again.',
      };
      showToast(map[params.get('authError')] || 'Sign-in failed.', { type: 'error' });
      history.replaceState({}, '', '/');
    }
  } else {
    console.warn('[storefront] config fetch failed:', configRes.reason);
  }

  if (productsRes.status === 'fulfilled') {
    products = productsRes.value;
    if (!products.length) {
      showState('The collection is being curated — first drop is imminent.');
    } else {
      hideState();
      renderCurrent();
      desktopMQ.addEventListener('change', renderCurrent);
    }
  } else {
    const reason = productsRes.reason;
    showState(
      reason instanceof ApiError && reason.status === 0
        ? 'Cannot reach the NOCTIS server — please refresh in a moment.'
        : 'The collection could not be loaded. Please refresh.',
    );
    showToast('Failed to load products', { type: 'error' });
  }
}

// Reduced motion: still render everything, just without drift/tilt.
if (REDUCED) console.info('[NOCTIS] Reduced motion preferred — ambient animation disabled.');

boot();
