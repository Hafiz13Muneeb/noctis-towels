// ──────────────────────────────────────────────────────────────
// toast.js — tiny toast notifications shared by storefront & admin.
// ──────────────────────────────────────────────────────────────

let host = null;

function ensureHost() {
  if (!host) {
    // Reuse the static toast that ships inside index.html when present.
    host = document.getElementById('toast');
  }
  if (!host) {
    host = document.createElement('div');
    host.id = 'toast';
    host.className =
      'pointer-events-none fixed bottom-6 left-1/2 z-[80] -translate-x-1/2 translate-y-3 opacity-0 ' +
      'transition-all duration-300 will-change-transform';
    host.innerHTML = '<div class="rounded-xl border border-white/10 bg-surface/95 px-5 py-3 text-sm shadow-[0_16px_50px_rgba(0,0,0,0.5)] backdrop-blur-xl"></div>';
    document.body.appendChild(host);
  }
  return host;
}

export function showToast(message, { type = 'info', duration = 3200 } = {}) {
  const root = ensureHost();
  const bubble = root.firstElementChild;

  const accent =
    type === 'error'
      ? 'text-rose-300 border-rose-400/30'
      : type === 'success'
        ? 'text-violet-300 border-violet-400/30'
        : 'text-text border-white/10';

  bubble.className = `rounded-xl px-5 py-3 text-sm shadow-[0_16px_50px_rgba(0,0,0,0.5)] backdrop-blur-xl bg-surface/95 border ${accent}`;
  bubble.textContent = message; // textContent — XSS-safe

  // restart transition
  root.style.transition = 'none';
  root.style.opacity = '0';
  root.style.transform = 'translateX(-50%) translateY(12px)';
  requestAnimationFrame(() => {
    root.style.transition = 'opacity .3s ease, transform .3s ease';
    root.style.opacity = '1';
    root.style.transform = 'translateX(-50%) translateY(0)';
  });

  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => {
    root.style.opacity = '0';
    root.style.transform = 'translateX(-50%) translateY(12px)';
  }, duration);
}
