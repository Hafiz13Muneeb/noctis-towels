// ──────────────────────────────────────────────────────────────
// orderModal.js — WhatsApp order flow.
// Open modal → validate → build pre-formatted message →
// open https://wa.me/<number>?text=<encoded> so the customer
// only presses send. Business number comes from /api/config.
// Signed-in customers also get the order saved to "My Orders".
// ──────────────────────────────────────────────────────────────

import { api } from './api.js';
import { showToast } from './toast.js';

const els = {
  root: document.getElementById('orderModal'),
  backdrop: document.querySelector('#orderModal .modal-backdrop'),
  close: document.getElementById('orderModalClose'),
  thumb: document.getElementById('orderThumb'),
  thumbWrap: document.getElementById('orderThumbWrap'),
  title: document.getElementById('orderModalTitle'),
  price: document.getElementById('orderPrice'),
  form: document.getElementById('orderForm'),
  name: document.getElementById('orderName'),
  phone: document.getElementById('orderPhone'),
  address: document.getElementById('orderAddress'),
  submit: document.getElementById('orderSubmit'),
};

let currentProduct = null;
let whatsappNumber = null;
let sessionUser = null; // { name, email, avatarUrl } | null
let lastFocused = null;

/** Called by storefront after the session check. */
export function setSessionUser(user) {
  sessionUser = user;
}

// ── Field validation (client mirrors of the server rules) ─────
const validators = {
  name: (v) => {
    const clean = v.trim();
    if (clean.length < 2) return 'Please enter your full name (at least 2 characters).';
    if (clean.length > 80) return 'Name is too long.';
    return '';
  },
  phone: (v) => {
    const digits = v.replace(/[^\d]/g, '');
    if (digits.length < 7 || digits.length > 15) {
      return 'Enter a valid phone number (7–15 digits).';
    }
    return '';
  },
  address: (v) => {
    const clean = v.trim();
    if (clean.length < 10) return 'Please enter a complete delivery address (at least 10 characters).';
    if (clean.length > 400) return 'Address is too long.';
    return '';
  },
};

function setFieldError(input, message) {
  const errorEl = input.parentElement.querySelector('.field-error');
  if (!errorEl) return;
  if (message) {
    errorEl.textContent = message;
    errorEl.classList.remove('hidden');
    input.classList.add('border-rose-400/50');
  } else {
    errorEl.textContent = '';
    errorEl.classList.add('hidden');
    input.classList.remove('border-rose-400/50');
  }
}

// Clear errors while typing
['name', 'phone', 'address'].forEach((field) => {
  els[field].addEventListener('input', () => setFieldError(els[field], ''));
});

// ── Modal open/close ──────────────────────────────────────────
export const orderModal = {
  setConfig({ whatsappNumber: number }) {
    whatsappNumber = number;
  },

  open(product) {
    currentProduct = product;
    lastFocused = document.activeElement;

    // Product summary (textContent everywhere — XSS-safe)
    els.title.textContent = product.title;
    els.price.textContent = `$${Number(product.price).toFixed(2)}`;
    els.thumb.src = product.imageUrl;
    els.thumb.alt = product.title;

    els.form.reset();
    els.form.querySelectorAll('.field-error').forEach((e) => e.classList.add('hidden'));
    els.form.querySelectorAll('.border-rose-400\\/50').forEach((e) => e.classList.remove('border-rose-400/50'));

    // Signed-in customers: prefill the name
    if (sessionUser?.name) els.name.value = sessionUser.name;

    els.root.classList.remove('hidden');
    requestAnimationFrame(() => els.root.classList.add('is-open'));
    document.body.style.overflow = 'hidden';
    setTimeout(() => els.name.focus(), 120);
  },

  close() {
    els.root.classList.remove('is-open');
    document.body.style.overflow = '';
    setTimeout(() => els.root.classList.add('hidden'), 320);
    if (lastFocused?.focus) lastFocused.focus();
  },

  isOpen: () => els.root.classList.contains('is-open'),
};

// ── Wire events ───────────────────────────────────────────────
els.close.addEventListener('click', () => orderModal.close());
els.backdrop.addEventListener('click', () => orderModal.close());
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (orderModal.isOpen()) orderModal.close();
    if (fu.root.classList.contains('is-open')) closeFollowUp();
  }
});

// Basic focus trap inside the modal
els.root.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab') return;
  const focusables = els.root.querySelectorAll('button, input, textarea, [href]');
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
});

// ── Submit → build message → wa.me → follow-up ────────────────
els.form.addEventListener('submit', (e) => {
  e.preventDefault();
  let firstBad = null;
  for (const field of ['name', 'phone', 'address']) {
    const message = validators[field](els[field].value);
    setFieldError(els[field], message);
    if (message && !firstBad) firstBad = els[field];
  }
  if (firstBad) {
    firstBad.focus();
    return;
  }
  if (!whatsappNumber) {
    alert('Order channel is not configured yet. Please try again shortly.');
    return;
  }

  const p = currentProduct;
  const name = els.name.value.trim();
  const phone = els.phone.value.trim();
  const address = els.address.value.trim();

  const message =
    `✦ *NOCTIS — NEW ORDER*\n` +
    `────────────────\n` +
    `▪ *Product:* ${p.title}\n` +
    `▪ *Price:* $${Number(p.price).toFixed(2)}\n` +
    `▪ *Material:* ${p.material}\n` +
    `────────────────\n` +
    `▪ *Name:* ${name}\n` +
    `▪ *Phone:* ${phone}\n` +
    `▪ *Delivery Address:* ${address}\n` +
    `────────────────\n` +
    `Sent from the NOCTIS void 🌌`;

  const url = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;

  // Signed-in customers: persist the order for "My Orders" (best-effort,
  // never blocks the WhatsApp handoff).
  if (sessionUser) {
    api
      .post('/api/orders', {
        productId: p.id || null,
        productTitle: p.title,
        productPrice: Number(p.price),
        customerName: name,
        customerPhone: phone,
        address,
      })
      .catch((err) => console.warn('[orderModal] order save failed:', err?.message));
  }

  window.open(url, '_blank', 'noopener,noreferrer');

  orderModal.close();
  // After the handoff: ask — only this towel, or keep browsing?
  setTimeout(() => openFollowUp(p.title), 380);
});

// ── Follow-up dialog: only this one, or browse more? ──────────
const fu = {
  root: document.getElementById('followUpModal'),
  text: document.getElementById('followUpText'),
  done: document.getElementById('followUpDone'),
  browse: document.getElementById('followUpBrowse'),
};

function openFollowUp(title) {
  fu.text.textContent = `Your order for “${title}” is ready in WhatsApp — just press send there. Is this the only towel, or would you like to keep browsing?`;
  fu.root.classList.remove('hidden');
  requestAnimationFrame(() => fu.root.classList.add('is-open'));
  document.body.style.overflow = 'hidden';
}

function closeFollowUp() {
  fu.root.classList.remove('is-open');
  document.body.style.overflow = '';
  setTimeout(() => fu.root.classList.add('hidden'), 300);
}

fu.done.addEventListener('click', closeFollowUp);
fu.browse.addEventListener('click', () => {
  closeFollowUp();
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById('collection')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  showToast('The void awaits — drag any towel to start a new order', { type: 'info' });
});

// Live phone digits count hint (soft UX, no nagging)
els.phone.addEventListener('input', () => {
  const digits = els.phone.value.replace(/[^\d]/g, '').length;
  // The form uses novalidate, so setCustomValidity would never surface;
  // the inline field-error from submit is the real feedback path.
  els.phone.dataset.digits = String(digits);
});
