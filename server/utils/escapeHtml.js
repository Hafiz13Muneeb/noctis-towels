// XSS-hardening helper for values echoed inside JSON payloads.
// The frontend also renders with textContent, but defense in depth is cheap.
export function escapeHtml(value) {
  if (typeof value !== 'string') return value;
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return value.replace(/[&<>"']/g, (ch) => map[ch]);
}
