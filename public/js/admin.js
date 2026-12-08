// ──────────────────────────────────────────────────────────────
// admin.js — store owner console controller.
// Login (JWT in sessionStorage) → dashboard with full CRUD:
// create / read / update / delete towels, images to Cloudinary.
// ──────────────────────────────────────────────────────────────

import { api, ApiError, token } from './api.js';
import { showToast } from './toast.js';

const $ = (id) => document.getElementById(id);

const views = {
  login: $('loginView'),
  dashboard: $('dashboardView'),
};

const productModal = $('productModal');
const deleteModal = $('deleteModal');

let products = [];
let editingId = null;
let deleteTargetId = null;
let imageDirty = false; // true when a new file was chosen/URL changed
let brandingLogoDirty = false; // new logo chosen → upload on save

// ── Tabs ──────────────────────────────────────────────────────
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

function switchTab(name) {
  for (const panel of document.querySelectorAll('.tab-panel')) {
    panel.classList.toggle('hidden', panel.id !== `tab-${name}`);
  }
  document.querySelectorAll('.tab-btn').forEach((b) => {
    const active = b.dataset.tab === name;
    b.classList.toggle('border-violet-500/40', active);
    b.classList.toggle('bg-violet-500/15', active);
    b.classList.toggle('text-lavender', active);
    b.classList.toggle('font-medium', active);
    b.classList.toggle('text-fog', !active);
  });
}

// ── Auth ──────────────────────────────────────────────────────
async function requireSessionOrLogin() {
  if (!token.get()) return false;
  try {
    const me = await api.get('/api/auth/me');
    $('adminEmail').textContent = me.email;
    return true;
  } catch {
    token.set(null);
    return false;
  }
}

function showView(name) {
  for (const [key, el] of Object.entries(views)) {
    el.classList.toggle('hidden', key !== name);
  }
}

$('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const submit = $('loginSubmit');
  const errorBox = $('loginError');
  errorBox.classList.add('hidden');
  submit.disabled = true;
  submit.textContent = 'Verifying…';

  try {
    const data = await api.post('/api/auth/login', {
      email: $('loginEmail').value.trim(),
      password: $('loginPassword').value,
    });
    token.set(data.token);
    $('adminEmail').textContent = data.admin.email;
    showToast('Welcome back to the void', { type: 'success' });
    await enterDashboard();
  } catch (err) {
    errorBox.textContent = err instanceof ApiError ? err.message : 'Login failed. Try again.';
    errorBox.classList.remove('hidden');
  } finally {
    submit.disabled = false;
    submit.textContent = 'Enter the console';
  }
});

$('logoutBtn').addEventListener('click', () => {
  token.set(null);
  showView('login');
  showToast('Logged out', { type: 'info' });
});

// ── Dashboard data ────────────────────────────────────────────
async function enterDashboard() {
  showView('dashboard');
  $('adminEmail').textContent = (await getSessionEmail()) || '';
  $('aCurrentEmail').textContent = $('adminEmail').textContent;
  switchTab('towels');
  await loadProducts();
  await loadBranding();
}

// /api/auth/me returns the verified admin email for the stored token.
async function getSessionEmail() {
  try {
    const me = await api.get('/api/auth/me');
    return me.email;
  } catch {
    return null;
  }
}

async function loadProducts() {
  try {
    products = await api.get('/api/products-all');
    renderTable();
    renderStats();
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      token.set(null);
      showView('login');
      return;
    }
    showToast(err.message, { type: 'error' });
  }
}

function renderStats() {
  $('statCount').textContent = String(products.length);
  $('statActive').textContent = String(products.filter((p) => p.isActive).length);
  const avg = products.length
    ? products.reduce((sum, p) => sum + Number(p.price), 0) / products.length
    : null;
  $('statAvg').textContent = avg === null ? '—' : `$${avg.toFixed(2)}`;
}

function renderTable() {
  const body = $('productTableBody');
  body.innerHTML = '';
  $('tableEmpty').classList.toggle('hidden', products.length > 0);

  for (const p of products) {
    const tr = document.createElement('tr');
    tr.className = 'hover:bg-white/[0.03] transition-colors';

    // Product cell (thumb + title)
    const tdProduct = document.createElement('td');
    tdProduct.className = 'px-6 py-4';
    const wrap = document.createElement('div');
    wrap.className = 'flex items-center gap-3 min-w-0';

    const thumb = document.createElement('img');
    thumb.src = p.imageUrl;
    thumb.alt = '';
    thumb.className = 'size-11 rounded-xl object-cover border border-white/10 shrink-0';
    thumb.loading = 'lazy';

    const nameBox = document.createElement('div');
    nameBox.className = 'min-w-0';
    const name = document.createElement('p');
    name.className = 'font-medium truncate';
    name.textContent = p.title;
    const desc = document.createElement('p');
    desc.className = 'text-xs text-fog truncate max-w-[220px]';
    desc.textContent = p.description;
    nameBox.append(name, desc);

    wrap.append(thumb, nameBox);
    tdProduct.appendChild(wrap);

    // Price
    const tdPrice = document.createElement('td');
    tdPrice.className = 'px-4 py-4 text-lavender whitespace-nowrap';
    tdPrice.textContent = `$${Number(p.price).toFixed(2)}`;

    // Material
    const tdMaterial = document.createElement('td');
    tdMaterial.className = 'px-4 py-4 text-fog hidden md:table-cell max-w-[220px]';
    const materialText = document.createElement('p');
    materialText.className = 'truncate';
    materialText.textContent = p.material;
    tdMaterial.appendChild(materialText);

    // Status
    const tdStatus = document.createElement('td');
    tdStatus.className = 'px-4 py-4';
    const badge = document.createElement('span');
    badge.className = p.isActive
      ? 'inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-[11px] text-emerald-300'
      : 'inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] text-fog';
    badge.textContent = p.isActive ? '● Live' : '○ Hidden';
    tdStatus.appendChild(badge);

    // Actions
    const tdActions = document.createElement('td');
    tdActions.className = 'px-6 py-4 text-right whitespace-nowrap';
    const editBtn = document.createElement('button');
    editBtn.className = 'rounded-lg border border-white/10 bg-white/5 px-3.5 py-2 text-xs text-fog hover:text-text hover:border-violet-500/40 transition-colors';
    editBtn.textContent = 'Edit';
    editBtn.addEventListener('click', () => openProductModal(p));

    const delBtn = document.createElement('button');
    delBtn.className = 'ml-2 rounded-lg border border-white/10 bg-white/5 px-3.5 py-2 text-xs text-fog hover:text-rose-300 hover:border-rose-400/40 transition-colors';
    delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', () => openDeleteModal(p));

    tdActions.append(editBtn, delBtn);

    tr.append(tdProduct, tdPrice, tdMaterial, tdStatus, tdActions);
    body.appendChild(tr);
  }
}

// ── Product modal (create / edit) ─────────────────────────────
function openProductModal(product = null) {
  editingId = product?.id ?? null;
  imageDirty = false;

  $('productModalMode').textContent = product ? 'Edit drop' : 'New drop';
  $('productModalTitle').textContent = product ? 'Edit towel' : 'Add towel';
  $('productId').value = product?.id ?? '';
  $('productTitle').value = product?.title ?? '';
  $('productPrice').value = product ? Number(product.price).toFixed(2) : '';
  $('productMaterial').value = product?.material ?? '';
  $('productDescription').value = product?.description ?? '';
  $('productImageUrl').value = product?.imageUrl ?? '';
  $('productActive').checked = product?.isActive ?? true;
  $('productImage').value = '';

  const preview = $('imagePreview');
  if (product?.imageUrl) {
    preview.src = product.imageUrl;
    preview.classList.remove('hidden');
  } else {
    preview.src = '';
    preview.classList.add('hidden');
  }

  productModal
    .querySelectorAll('.field-error')
    .forEach((el) => { el.classList.add('hidden'); el.textContent = ''; });

  productModal.classList.remove('hidden');
  requestAnimationFrame(() => productModal.classList.add('is-open'));
  document.body.style.overflow = 'hidden';
  setTimeout(() => $('productTitle').focus(), 100);
}

function closeProductModal() {
  productModal.classList.remove('is-open');
  document.body.style.overflow = '';
  setTimeout(() => productModal.classList.add('hidden'), 300);
  editingId = null;
}

$('addProductBtn').addEventListener('click', () => openProductModal());
$('productModalClose').addEventListener('click', closeProductModal);
productModal.querySelectorAll('[data-close-product-modal]').forEach((el) =>
  el.addEventListener('click', closeProductModal),
);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!productModal.classList.contains('hidden')) closeProductModal();
    if (!deleteModal.classList.contains('hidden')) closeDeleteModal();
  }
});

// Image chosen → preview locally
$('productImage').addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    setFieldError('productImage', 'Image exceeds the 5 MB limit.');
    e.target.value = '';
    return;
  }
  imageDirty = true;
  const preview = $('imagePreview');
  preview.src = URL.createObjectURL(file);
  preview.classList.remove('hidden');
});

function setFieldError(id, message) {
  const input = $(id);
  if (!input) return;
  // The error element may sit beside the input or one level up (e.g.
  // the brand-logo file wrapper), so check parent, then grandparent.
  const errorEl =
    input.parentElement?.querySelector('.field-error') ||
    input.parentElement?.parentElement?.querySelector('.field-error');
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

// Client-side validation mirroring server rules
function validateProductForm() {
  let ok = true;
  const title = $('productTitle').value.trim();
  const price = Number($('productPrice').value);
  const material = $('productMaterial').value.trim();
  const description = $('productDescription').value.trim();
  const imageUrl = $('productImageUrl').value.trim();
  // A freshly chosen file counts as an image — it is uploaded on save.
  const hasImage = Boolean(imageUrl) || imageDirty;

  setFieldError('productTitle', title.length < 2 ? 'Title must be at least 2 characters.' : '');
  setFieldError('productPrice', !(price > 0) ? 'Price must be greater than 0.' : '');
  setFieldError('productMaterial', material.length < 3 ? 'Material must be at least 3 characters.' : '');
  setFieldError('productDescription', description.length < 10 ? 'Description must be at least 10 characters.' : '');
  setFieldError('productImage', hasImage ? '' : 'An image is required.');

  for (const [id, field] of [
    ['productTitle', title.length >= 2],
    ['productPrice', price > 0],
    ['productMaterial', material.length >= 3],
    ['productDescription', description.length >= 10],
    ['productImage', hasImage],
  ]) {
    if (!field) ok = false;
  }
  return { ok, title, price, material, description, imageUrl };
}

// ── Save (create or update) ───────────────────────────────────
$('productForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const submit = $('productSubmit');
  const { ok, title, price, material, description, imageUrl } = validateProductForm();
  if (!ok) return;

  submit.disabled = true;
  submit.textContent = 'Saving…';

  try {
    let finalUrl = imageUrl;

    // 1) Upload new image to Cloudinary (if a new file was chosen)
    const file = $('productImage').files?.[0];
    if (file && imageDirty) {
      const formData = new FormData();
      formData.append('image', file);
      const uploaded = await api.upload('/api/uploads', formData);
      finalUrl = uploaded.url;
      $('productImageUrl').value = finalUrl;
      showToast('Image uploaded to Cloudinary', { type: 'success' });
    }

    // 2) Persist product to Neon
    const payload = {
      title,
      price,
      material,
      description,
      imageUrl: finalUrl,
      isActive: $('productActive').checked,
    };

    if (editingId) {
      await api.put(`/api/products/${editingId}`, payload);
      showToast('Towel updated', { type: 'success' });
    } else {
      await api.post('/api/products', payload);
      showToast('Towel launched into the void', { type: 'success' });
    }

    closeProductModal();
    await loadProducts();
  } catch (err) {
    const message = err instanceof ApiError ? err.message : 'Save failed.';
    // Map server validation details onto fields when available
    if (err instanceof ApiError && Array.isArray(err.details)) {
      for (const detail of err.details) {
        const map = { title: 'productTitle', price: 'productPrice', material: 'productMaterial', description: 'productDescription', imageUrl: 'productImage' };
        if (map[detail.field]) setFieldError(map[detail.field], detail.message);
      }
    } else {
      showToast(message, { type: 'error' });
    }
  } finally {
    submit.disabled = false;
    submit.textContent = 'Save towel';
  }
});

// ── Delete ────────────────────────────────────────────────────
function openDeleteModal(product) {
  deleteTargetId = product.id;
  $('deleteModalText').textContent =
    `“${product.title}” will be removed from Neon and the storefront. This cannot be undone.`;
  deleteModal.classList.remove('hidden');
  requestAnimationFrame(() => deleteModal.classList.add('is-open'));
  document.body.style.overflow = 'hidden';
}

function closeDeleteModal() {
  deleteModal.classList.remove('is-open');
  document.body.style.overflow = '';
  setTimeout(() => deleteModal.classList.add('hidden'), 300);
  deleteTargetId = null;
}

$('deleteCancel').addEventListener('click', closeDeleteModal);
deleteModal.querySelector('[data-close-delete]')?.addEventListener('click', closeDeleteModal);

// ── Branding tab ──────────────────────────────────────────────
async function loadBranding() {
  try {
    const s = await api.get('/api/settings');
    $('bBrandName').value = s.brandName ?? '';
    $('bTagline').value = s.tagline ?? '';
    $('bHeroTop').value = s.heroTitleTop ?? '';
    $('bHeroBottom').value = s.heroTitleBottom ?? '';
    $('bHeroSubtitle').value = s.heroSubtitle ?? '';
    $('bWhatsApp').value = s.whatsappNumber ?? '';
    $('bContactEmail').value = s.contactEmail ?? '';
    $('bFooterText').value = s.footerText ?? '';
    $('bLogoUrl').value = s.logoUrl ?? '';
    brandingLogoDirty = false;
    const preview = $('bLogoPreview');
    if (s.logoUrl) {
      preview.src = s.logoUrl;
      preview.classList.remove('hidden');
    } else {
      preview.src = '';
      preview.classList.add('hidden');
    }
    $('brandingForm').querySelectorAll('.field-error').forEach((el) => el.classList.add('hidden'));
  } catch (err) {
    showToast(err instanceof ApiError ? err.message : 'Could not load branding.', { type: 'error' });
  }
}

$('bLogo').addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    setFieldError('bLogo', 'Image exceeds the 5 MB limit.');
    e.target.value = '';
    return;
  }
  brandingLogoDirty = true;
  const preview = $('bLogoPreview');
  preview.src = URL.createObjectURL(file);
  preview.classList.remove('hidden');
});

$('brandingForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const save = $('bSave');
  save.disabled = true;
  save.textContent = 'Saving…';

  try {
    let logoUrl = $('bLogoUrl').value.trim();

    // Upload new logo to Cloudinary first
    const file = $('bLogo').files?.[0];
    if (file && brandingLogoDirty) {
      const formData = new FormData();
      formData.append('image', file);
      const uploaded = await api.upload('/api/uploads', formData);
      logoUrl = uploaded.url;
      $('bLogoUrl').value = logoUrl;
    }

    const payload = {
      brandName: $('bBrandName').value.trim(),
      logoUrl: logoUrl || '',
      tagline: $('bTagline').value.trim(),
      heroTitleTop: $('bHeroTop').value.trim(),
      heroTitleBottom: $('bHeroBottom').value.trim(),
      heroSubtitle: $('bHeroSubtitle').value.trim(),
      whatsappNumber: $('bWhatsApp').value.trim(),
      contactEmail: $('bContactEmail').value.trim(),
      footerText: $('bFooterText').value.trim(),
    };

    const saved = await api.put('/api/settings', payload);
    $('bLogoUrl').value = saved.logoUrl ?? '';
    brandingLogoDirty = false;
    $('bLogo').value = '';
    showToast('Branding saved — refresh the storefront to see it live', { type: 'success' });
  } catch (err) {
    if (err instanceof ApiError && Array.isArray(err.details)) {
      const map = {
        brandName: 'bBrandName', tagline: 'bTagline', heroTitleTop: 'bHeroTop',
        heroTitleBottom: 'bHeroBottom', heroSubtitle: 'bHeroSubtitle',
        whatsappNumber: 'bWhatsApp', contactEmail: 'bContactEmail', footerText: 'bFooterText', logoUrl: 'bLogo',
      };
      for (const d of err.details) {
        if (map[d.field]) setFieldError(map[d.field], d.message);
      }
    } else {
      showToast(err instanceof ApiError ? err.message : 'Save failed.', { type: 'error' });
    }
  } finally {
    save.disabled = false;
    save.textContent = 'Save branding';
  }
});

// ── Account tab: change email / password ──────────────────────
$('accountForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const currentPassword = $('aCurrentPassword').value;
  const newEmail = $('aNewEmail').value.trim();
  const newPassword = $('aNewPassword').value;
  const confirmPassword = $('aConfirmPassword').value;

  let ok = true;
  if (!currentPassword) {
    setFieldError('aCurrentPassword', 'Current password is required.');
    ok = false;
  } else setFieldError('aCurrentPassword', '');

  if (newEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(newEmail)) {
    setFieldError('aNewEmail', 'Enter a valid email address.');
    ok = false;
  } else setFieldError('aNewEmail', '');

  if (newPassword && newPassword.length < 8) {
    setFieldError('aNewPassword', 'New password must be at least 8 characters.');
    ok = false;
  } else setFieldError('aNewPassword', '');

  if (newPassword && newPassword !== confirmPassword) {
    setFieldError('aConfirmPassword', 'Passwords do not match.');
    ok = false;
  } else setFieldError('aConfirmPassword', '');

  if (!newEmail && !newPassword) {
    setFieldError('aNewPassword', 'Provide a new email or a new password.');
    ok = false;
  }
  if (!ok) return;

  const save = $('aSave');
  save.disabled = true;
  save.textContent = 'Updating…';

  try {
    const result = await api.put('/api/admin/credentials', {
      currentPassword,
      newEmail: newEmail || undefined,
      newPassword: newPassword || undefined,
    });
    $('aCurrentPassword').value = '';
    $('aNewEmail').value = '';
    $('aNewPassword').value = '';
    $('aConfirmPassword').value = '';
    $('adminEmail').textContent = result.email;
    $('aCurrentEmail').textContent = result.email;
    showToast('Account updated — persists in the database', { type: 'success' });
  } catch (err) {
    if (err instanceof ApiError && Array.isArray(err.details)) {
      const map = { currentPassword: 'aCurrentPassword', newEmail: 'aNewEmail', newPassword: 'aNewPassword' };
      for (const d of err.details) {
        if (map[d.field]) setFieldError(map[d.field], d.message);
        else showToast(d.message, { type: 'error' });
      }
    } else {
      showToast(err instanceof ApiError ? err.message : 'Update failed.', { type: 'error' });
    }
  } finally {
    save.disabled = false;
    save.textContent = 'Update account';
  }
});
$('deleteConfirm').addEventListener('click', async () => {
  if (!deleteTargetId) return;
  const id = deleteTargetId;
  $('deleteConfirm').disabled = true;
  try {
    await api.del(`/api/products/${id}`);
    showToast('Towel deleted', { type: 'success' });
    closeDeleteModal();
    await loadProducts();
  } catch (err) {
    showToast(err instanceof ApiError ? err.message : 'Delete failed.', { type: 'error' });
  } finally {
    $('deleteConfirm').disabled = false;
  }
});

// ── Boot ──────────────────────────────────────────────────────
(async function boot() {
  if (await requireSessionOrLogin()) {
    await enterDashboard();
  } else {
    showView('login');
    setTimeout(() => $('loginEmail').focus(), 100);
  }
})();
