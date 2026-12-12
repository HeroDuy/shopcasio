/**
 * CASIO HERO DUY - ADMIN DASHBOARD CLIENT (HARDENED)
 * QUAN TRỌNG: Thay ADMIN_API_URL bên dưới bằng URL /exec của dự án Apps Script Admin RIÊNG (Admin_Code.gs).
 * TUYỆT ĐỐI KHÔNG dùng chung URL với trang shopcasio.heroduy.id.vn.
 */
const ADMIN_API_URL = 'https://script.google.com/macros/s/AKfycbwSOBYqIxw9Wq3un9Jz06LTmBd_3V2g0MQWlVmnTs-wFOWIb1zNa_WxiOl6aJJ2ZQqO2w/exec';

const CATEGORY_LABELS = {
  'CAT_01': 'CAT_01 – CASIO FX-570',
  'CAT_02': 'CAT_02 – CASIO FX-580VN X',
  'CAT_03': 'CAT_03 – CASIO FX-880',
  'CAT_04': 'CAT_04 – FLEXIO 799VN',
  'CAT_05': 'CAT_05 – VINACAL',
  'CAT_06': 'CAT_06 – CÁC DÒNG MÁY KHÁC'
};

const ORDER_STATUSES = [
  'Mới tiếp nhận', 'Đang xác nhận', 'Đã xác nhận', 'Đang giao', 'Hoàn tất', 'Đã hủy'
];

const SETTING_KEYS = [
  'brand_name', 'brand_tagline', 'logo_url', 'hero_banner_url',
  'store_email', 'phone_number', 'zalo_phone', 'zalo_url', 'zalo_qr_url',
  'store_address', 'hero_description', 'about_text', 'buying_guide',
  'policy_warranty', 'policy_return', 'policy_shipping'
];

const adminState = {
  token: sessionStorage.getItem('CHD_ADMIN_TOKEN') || '',
  settings: {},
  products: [],
  tiers: [],
  orders: [],
  vouchers: []
};

document.addEventListener('DOMContentLoaded', () => {
  bindAdminEvents();
  if (adminState.token) {
    refreshAdminData();
  }
});

function bindAdminEvents() {
  document.getElementById('loginForm').addEventListener('submit', handleLogin);
  document.getElementById('refreshBtn').addEventListener('click', refreshAdminData);
  document.getElementById('logoutBtn').addEventListener('click', logoutAdmin);

  document.getElementById('tabsBar').addEventListener('click', (e) => {
    const btn = e.target.closest('.tab-btn');
    if (btn && btn.dataset.tab) switchTab(btn.dataset.tab, btn);
  });

  document.getElementById('resetProdBtn').addEventListener('click', resetProductForm);
  document.getElementById('productForm').addEventListener('submit', saveProductForm);
  document.getElementById('prodImgUrl').addEventListener('input', (e) => previewImage(e.target.value, 'prodImgPreview', 'prodImgStatus'));

  document.getElementById('resetTierBtn').addEventListener('click', resetTierForm);
  document.getElementById('tierForm').addEventListener('submit', saveTierForm);
  document.getElementById('tierImgUrl').addEventListener('input', (e) => previewImage(e.target.value, 'tierImgPreview', 'tierImgStatus'));
  document.getElementById('filterTierByProd').addEventListener('change', renderTiersAdmin);

  document.getElementById('filterOrderType').addEventListener('change', renderOrdersAdmin);

  document.getElementById('resetVoucherBtn').addEventListener('click', resetVoucherForm);
  document.getElementById('voucherForm').addEventListener('submit', saveVoucherForm);

  document.getElementById('exportBackupBtn').addEventListener('click', exportBackupJson);
  document.getElementById('settingsForm').addEventListener('submit', saveSettingsForm);
  document.getElementById('passwordForm').addEventListener('submit', changePasswordForm);
  document.getElementById('set_logo_url').addEventListener('input', (e) => previewImage(e.target.value, 'logoPreview', 'logoStatus'));
  document.getElementById('set_hero_banner_url').addEventListener('input', (e) => previewImage(e.target.value, 'bannerPreview', 'bannerStatus'));
  document.getElementById('set_zalo_qr_url').addEventListener('input', (e) => previewImage(e.target.value, 'qrPreview', 'qrStatus'));

  // Gắn sự kiện tải ảnh trực tiếp từ máy lên Google Drive cho cả 5 ô ảnh
  document.querySelectorAll('input[type="file"][data-upload-target]').forEach(fileInput => {
    fileInput.addEventListener('change', handleFileSelectUpload);
  });

  // Table delegations
  document.getElementById('adminProductsTable').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const id = btn.dataset.id;
    if (btn.dataset.act === 'quickTier') quickAddTierForProduct(id);
    if (btn.dataset.act === 'editProd') editProduct(id);
    if (btn.dataset.act === 'delProd') deleteProduct(id);
  });

  document.getElementById('adminTiersTable').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    if (btn.dataset.act === 'editTier') editTier(btn.dataset.id);
    if (btn.dataset.act === 'delTier') deleteTier(btn.dataset.id);
  });

  document.getElementById('adminOrdersTable').addEventListener('change', (e) => {
    const sel = e.target.closest('select[data-order-id]');
    if (sel) changeOrderStatus(sel.dataset.orderId, sel.value);
  });

  document.getElementById('adminVouchersTable').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    if (btn.dataset.act === 'editVoucher') editVoucher(btn.dataset.code);
    if (btn.dataset.act === 'delVoucher') deleteVoucher(btn.dataset.code);
  });
}

async function apiPost(payload) {
  if (!ADMIN_API_URL || ADMIN_API_URL.includes('DAN_URL_ADMIN_APPS_SCRIPT')) {
    throw new Error('Bạn chưa dán đường dẫn ADMIN_API_URL (từ Admin_Code.gs) vào file admin.js.');
  }
  const res = await fetch(ADMIN_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ ...payload, token: adminState.token })
  });
  const json = await res.json();
  if (json && json.unauthorized) {
    clearLocalSession();
  }
  return json;
}

async function handleLogin(e) {
  e.preventDefault();
  const pass = document.getElementById('adminPassword').value;
  const btn = document.getElementById('loginBtn');
  btn.disabled = true;
  btn.textContent = 'ĐANG XÁC THỰC...';
  try {
    const res = await apiPost({ action: 'adminLogin', password: pass });
    if (res.success && res.token) {
      adminState.token = res.token;
      sessionStorage.setItem('CHD_ADMIN_TOKEN', res.token);
      applyAdminData(res.data);
      document.getElementById('loginScreen').style.display = 'none';
      document.getElementById('adminWrapper').style.display = 'block';
      showToast('Đăng nhập hệ thống quản trị thành công.');
    } else {
      showToast(res.message || 'Mật khẩu không đúng.');
    }
  } catch (err) {
    showToast(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'ĐĂNG NHẬP HỆ THỐNG';
  }
}

async function logoutAdmin() {
  try {
    if (adminState.token) await apiPost({ action: 'adminLogout' });
  } catch (_) {}
  clearLocalSession();
}

function clearLocalSession() {
  adminState.token = '';
  sessionStorage.removeItem('CHD_ADMIN_TOKEN');
  document.getElementById('adminWrapper').style.display = 'none';
  document.getElementById('loginScreen').style.display = 'flex';
  document.getElementById('adminPassword').value = '';
}

async function refreshAdminData() {
  try {
    const res = await apiPost({ action: 'getAdminData' });
    if (res.success && res.data) {
      applyAdminData(res.data);
      document.getElementById('loginScreen').style.display = 'none';
      document.getElementById('adminWrapper').style.display = 'block';
    }
  } catch (err) {
    showToast(err.message);
  }
}

function applyAdminData(data) {
  adminState.settings = data.settings || {};
  adminState.products = Array.isArray(data.products) ? data.products : [];
  adminState.tiers = Array.isArray(data.tiers) ? data.tiers : [];
  adminState.orders = Array.isArray(data.orders) ? data.orders : [];
  adminState.vouchers = Array.isArray(data.vouchers) ? data.vouchers : [];

  renderDashboardMetrics();
  renderProductsAdmin();
  renderTiersAdmin();
  renderOrdersAdmin();
  renderVouchersAdmin();
  populateSettingsForm();
}

function renderDashboardMetrics() {
  document.getElementById('statTotalProducts').textContent = adminState.products.length;
  document.getElementById('statInStockTiers').textContent = adminState.tiers.filter(t => String(t.status || '').trim() === 'CON_HANG').length;
  document.getElementById('statOutStockTiers').textContent = adminState.tiers.filter(t => String(t.status || '').trim() === 'HET_HANG').length;
  document.getElementById('statNewOrders').textContent = adminState.orders.filter(o => String(o.order_status || '').trim() === 'Mới tiếp nhận').length;
}

function renderProductsAdmin() {
  const tbody = document.getElementById('adminProductsTable');
  const selectProd = document.getElementById('tierProductId');
  const filterSelect = document.getElementById('filterTierByProd');

  const prevSelectedProd = selectProd.value;
  const prevFilterProd = filterSelect.value || 'ALL';

  selectProd.innerHTML = adminState.products.map(p =>
    `<option value="${escapeAttr(String(p.product_id || '').trim())}">${escapeHtml(p.product_name)} (${escapeHtml(p.category_id)})</option>`
  ).join('');
  if (prevSelectedProd && adminState.products.some(p => String(p.product_id || '').trim() === prevSelectedProd)) {
    selectProd.value = prevSelectedProd;
  }

  filterSelect.innerHTML = `<option value="ALL">Tất cả dòng máy (${adminState.tiers.length} phân khúc)</option>` +
    adminState.products.map(p => {
      const pId = String(p.product_id || '').trim();
      const c = adminState.tiers.filter(t => String(t.product_id || '').trim() === pId).length;
      return `<option value="${escapeAttr(pId)}">${escapeHtml(p.product_name)} (${c})</option>`;
    }).join('');
  if (prevFilterProd === 'ALL' || adminState.products.some(p => String(p.product_id || '').trim() === prevFilterProd)) {
    filterSelect.value = prevFilterProd;
  }

  tbody.innerHTML = adminState.products.map(p => {
    const prodIdClean = String(p.product_id || '').trim();
    const catIdClean = String(p.category_id || '').trim();
    const countTiers = adminState.tiers.filter(t => String(t.product_id || '').trim() === prodIdClean).length;
    const isVis = String(p.is_visible).trim().toLowerCase() === 'true' || p.is_visible === true;
    const catDisplay = CATEGORY_LABELS[catIdClean] || catIdClean;

    return `
      <tr>
        <td>${p.display_order || 1}</td>
        <td><code>${escapeHtml(prodIdClean)}</code></td>
        <td><strong>${escapeHtml(p.product_name)}</strong></td>
        <td>${escapeHtml(catDisplay)}</td>
        <td><span class="badge ${countTiers > 0 ? 'badge-green' : 'badge-yellow'}">${countTiers} phân khúc</span></td>
        <td><span class="badge ${isVis ? 'badge-green' : 'badge-red'}">${isVis ? 'Đang hiện' : 'Đã ẩn'}</span></td>
        <td style="white-space: nowrap;">
          <button type="button" class="btn btn-success" data-act="quickTier" data-id="${escapeAttr(prodIdClean)}">+ Thêm phân khúc</button>
          <button type="button" class="btn btn-outline" data-act="editProd" data-id="${escapeAttr(prodIdClean)}">Sửa</button>
          <button type="button" class="btn btn-danger" data-act="delProd" data-id="${escapeAttr(prodIdClean)}">Xóa</button>
        </td>
      </tr>
    `;
  }).join('');
}

function quickAddTierForProduct(prodId) {
  switchTab('tabTiers', document.getElementById('tabBtnTiers'));
  resetTierForm();
  document.getElementById('tierProductId').value = prodId;
  document.getElementById('filterTierByProd').value = prodId;
  renderTiersAdmin();
  document.getElementById('tierName').focus();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function editProduct(prodId) {
  const p = adminState.products.find(x => String(x.product_id || '').trim() === prodId);
  if (!p) return;
  document.getElementById('prodId').value = prodId;
  document.getElementById('prodName').value = p.product_name || '';
  document.getElementById('prodCategory').value = String(p.category_id || 'CAT_01').trim();
  document.getElementById('prodOrder').value = p.display_order || 1;
  document.getElementById('prodVisible').value = (String(p.is_visible).trim().toLowerCase() === 'true' || p.is_visible === true) ? 'true' : 'false';
  document.getElementById('prodImgUrl').value = p.image_url || '';
  document.getElementById('prodDesc').value = p.description || '';
  previewImage(p.image_url || '', 'prodImgPreview', 'prodImgStatus');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function resetProductForm() {
  document.getElementById('prodId').value = '';
  document.getElementById('prodName').value = '';
  document.getElementById('prodCategory').value = 'CAT_01';
  document.getElementById('prodOrder').value = '1';
  document.getElementById('prodVisible').value = 'true';
  document.getElementById('prodImgUrl').value = '';
  document.getElementById('prodDesc').value = '';
  previewImage('', 'prodImgPreview', 'prodImgStatus');
}

async function saveProductForm(e) {
  e.preventDefault();
  const res = await apiPost({
    action: 'saveProduct',
    product: {
      product_id: document.getElementById('prodId').value.trim(),
      product_name: document.getElementById('prodName').value.trim(),
      category_id: document.getElementById('prodCategory').value.trim(),
      display_order: Number(document.getElementById('prodOrder').value || 1),
      is_visible: document.getElementById('prodVisible').value === 'true',
      image_url: document.getElementById('prodImgUrl').value.trim(),
      description: document.getElementById('prodDesc').value.trim()
    }
  });
  if (res.success) { applyAdminData(res.data); resetProductForm(); }
  showToast(res.message);
}

async function deleteProduct(prodId) {
  if (!confirm('Xác nhận xóa dòng máy này và toàn bộ phân khúc giá trực thuộc?')) return;
  const res = await apiPost({ action: 'deleteProduct', product_id: prodId });
  if (res.success) applyAdminData(res.data);
  showToast(res.message);
}

function renderTiersAdmin() {
  const tbody = document.getElementById('adminTiersTable');
  const selectedFilter = document.getElementById('filterTierByProd').value || 'ALL';
  const filteredTiers = selectedFilter === 'ALL'
    ? adminState.tiers
    : adminState.tiers.filter(t => String(t.product_id || '').trim() === selectedFilter);

  if (filteredTiers.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; padding: 24px; color: var(--text-secondary);">Chưa có phân khúc giá nào cho lựa chọn này.</td></tr>`;
    return;
  }

  tbody.innerHTML = filteredTiers.map(t => {
    const prod = adminState.products.find(p => String(p.product_id || '').trim() === String(t.product_id || '').trim());
    const prodName = prod ? prod.product_name : t.product_id;
    const st = String(t.status || 'CON_HANG').trim();
    const badgeClass = st === 'LIEN_HE' ? 'badge-yellow' : (st === 'HET_HANG' ? 'badge-red' : 'badge-green');
    const extraDetails = [t.condition, t.accessories, t.warranty].filter(Boolean).join(' • ');

    return `
      <tr>
        <td>${t.display_order || 1}</td>
        <td><strong>${escapeHtml(prodName)}</strong></td>
        <td>${escapeHtml(t.tier_name)}</td>
        <td style="font-weight:700; color:var(--navy);">${Number(t.price || 0).toLocaleString('vi-VN')}đ</td>
        <td><span class="badge ${badgeClass}">${escapeHtml(st)}</span></td>
        <td>${escapeHtml(extraDetails || 'Theo tiêu chuẩn shop')}</td>
        <td style="white-space: nowrap;">
          <button type="button" class="btn btn-outline" data-act="editTier" data-id="${escapeAttr(t.tier_id)}">Sửa</button>
          <button type="button" class="btn btn-danger" data-act="delTier" data-id="${escapeAttr(t.tier_id)}">Xóa</button>
        </td>
      </tr>
    `;
  }).join('');
}

function editTier(tierId) {
  const t = adminState.tiers.find(x => String(x.tier_id || '').trim() === tierId);
  if (!t) return;
  document.getElementById('tierId').value = tierId;
  document.getElementById('tierProductId').value = String(t.product_id || '').trim();
  document.getElementById('tierName').value = t.tier_name || '';
  document.getElementById('tierPrice').value = t.price || 0;
  document.getElementById('tierStatus').value = String(t.status || 'CON_HANG').trim();
  document.getElementById('tierDesc').value = t.description || '';
  document.getElementById('tierCondition').value = t.condition || '';
  document.getElementById('tierAccessories').value = t.accessories || '';
  document.getElementById('tierWarranty').value = t.warranty || '';
  document.getElementById('tierOrder').value = t.display_order || 1;
  document.getElementById('tierImgUrl').value = t.image_url || '';
  previewImage(t.image_url || '', 'tierImgPreview', 'tierImgStatus');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function resetTierForm() {
  ['tierId', 'tierName', 'tierPrice', 'tierDesc', 'tierCondition', 'tierAccessories', 'tierWarranty', 'tierImgUrl']
    .forEach(id => { document.getElementById(id).value = ''; });
  document.getElementById('tierStatus').value = 'CON_HANG';
  document.getElementById('tierOrder').value = '1';
  previewImage('', 'tierImgPreview', 'tierImgStatus');
}

async function saveTierForm(e) {
  e.preventDefault();
  const selectedProductId = document.getElementById('tierProductId').value.trim();
  const res = await apiPost({
    action: 'saveTier',
    tier: {
      tier_id: document.getElementById('tierId').value.trim(),
      product_id: selectedProductId,
      tier_name: document.getElementById('tierName').value.trim(),
      price: Number(document.getElementById('tierPrice').value || 0),
      status: document.getElementById('tierStatus').value.trim(),
      description: document.getElementById('tierDesc').value.trim(),
      condition: document.getElementById('tierCondition').value.trim(),
      accessories: document.getElementById('tierAccessories').value.trim(),
      warranty: document.getElementById('tierWarranty').value.trim(),
      display_order: Number(document.getElementById('tierOrder').value || 1),
      image_url: document.getElementById('tierImgUrl').value.trim()
    }
  });
  if (res.success) {
    applyAdminData(res.data);
    resetTierForm();
    document.getElementById('tierProductId').value = selectedProductId;
  }
  showToast(res.message);
}

async function deleteTier(tierId) {
  if (!confirm('Xác nhận xóa phân khúc giá này?')) return;
  const res = await apiPost({ action: 'deleteTier', tier_id: tierId });
  if (res.success) applyAdminData(res.data);
  showToast(res.message);
}

function renderOrdersAdmin() {
  const tbody = document.getElementById('adminOrdersTable');
  const filterType = document.getElementById('filterOrderType').value || 'ALL';
  const filteredOrders = adminState.orders.filter(o => {
    const isRental = String(o.order_id || '').startsWith('THUE-') || String(o.product_name || '').includes('[THUÊ]');
    if (filterType === 'RENT') return isRental;
    if (filterType === 'BUY') return !isRental;
    return true;
  });

  if (filteredOrders.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center; padding: 24px;">Chưa có yêu cầu nào phù hợp bộ lọc.</td></tr>`;
    return;
  }

  tbody.innerHTML = filteredOrders.map(o => {
    const isRental = String(o.order_id || '').startsWith('THUE-') || String(o.product_name || '').includes('[THUÊ]');
    const typeBadge = isRental
      ? `<div style="margin-top:4px;"><span class="badge badge-yellow">THUÊ MÁY</span></div>`
      : `<div style="margin-top:4px;"><span class="badge badge-green">MUA MÁY</span></div>`;
    const optionsHtml = ORDER_STATUSES.map(st =>
      `<option value="${escapeAttr(st)}" ${String(o.order_status || '').trim() === st ? 'selected' : ''}>${escapeHtml(st)}</option>`
    ).join('');

    return `
      <tr>
        <td><strong>${escapeHtml(o.order_id)}</strong>${typeBadge}</td>
        <td>${escapeHtml(o.created_at)}</td>
        <td><strong>${escapeHtml(o.customer_name)}</strong></td>
        <td><a href="tel:${escapeAttr(o.phone)}" style="color:var(--navy);font-weight:700;">${escapeHtml(o.phone)}</a></td>
        <td>${escapeHtml(o.address)}</td>
        <td>${escapeHtml(o.product_name)}<br/><small style="color:var(--text-secondary);">${escapeHtml(o.tier_name)}</small></td>
        <td>${o.quantity}</td>
        <td style="font-weight:700; color:var(--success);">${Number(o.total_amount || 0).toLocaleString('vi-VN')}đ</td>
        <td>
          <select class="form-control" style="padding: 6px; font-size:0.82rem;" data-order-id="${escapeAttr(o.order_id)}">${optionsHtml}</select>
        </td>
      </tr>
    `;
  }).join('');
}

async function changeOrderStatus(orderId, newStatus) {
  const res = await apiPost({ action: 'updateOrderStatus', order_id: orderId, order_status: newStatus });
  if (res.success) applyAdminData(res.data);
  showToast(res.message);
}

/* ================= VOUCHER MANAGEMENT ================= */
function renderVouchersAdmin() {
  const tbody = document.getElementById('adminVouchersTable');
  if (adminState.vouchers.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding: 24px;">Chưa có mã Voucher nào trên server.</td></tr>`;
    return;
  }
  tbody.innerHTML = adminState.vouchers.map(v => {
    const active = v.is_active === true || String(v.is_active).trim().toLowerCase() === 'true';
    const expStr = v.expires_at ? String(v.expires_at).slice(0, 10) : 'Không giới hạn';
    const pcts = `${v.rent_1d_pct || 0} / ${v.rent_3d_pct || 0} / ${v.rent_7d_pct || 0} / ${v.rent_30d_pct || 0} / ${v.rent_12m_pct || 0}`;
    return `
      <tr>
        <td><code><strong>${escapeHtml(v.code)}</strong></code></td>
        <td><span class="badge ${active ? 'badge-green' : 'badge-red'}">${active ? 'Đang bật' : 'Đã tắt'}</span></td>
        <td>${escapeHtml(pcts)}</td>
        <td>${Number(v.used_count || 0)} / ${Number(v.max_uses || 0) || '∞'}</td>
        <td>${escapeHtml(expStr)}</td>
        <td>${escapeHtml(v.note || '')}</td>
        <td style="white-space: nowrap;">
          <button type="button" class="btn btn-outline" data-act="editVoucher" data-code="${escapeAttr(v.code)}">Sửa</button>
          <button type="button" class="btn btn-danger" data-act="delVoucher" data-code="${escapeAttr(v.code)}">Xóa</button>
        </td>
      </tr>
    `;
  }).join('');
}

function editVoucher(code) {
  const v = adminState.vouchers.find(x => String(x.code || '').trim().toUpperCase() === code.toUpperCase());
  if (!v) return;
  document.getElementById('vCode').value = v.code || '';
  document.getElementById('vActive').value = (v.is_active === true || String(v.is_active).trim().toLowerCase() === 'true') ? 'true' : 'false';
  document.getElementById('v1d').value = v.rent_1d_pct || 0;
  document.getElementById('v3d').value = v.rent_3d_pct || 0;
  document.getElementById('v7d').value = v.rent_7d_pct || 0;
  document.getElementById('v30d').value = v.rent_30d_pct || 0;
  document.getElementById('v12m').value = v.rent_12m_pct || 0;
  document.getElementById('vMaxUses').value = v.max_uses || 0;
  document.getElementById('vExpires').value = v.expires_at ? String(v.expires_at).slice(0, 10) : '';
  document.getElementById('vNote').value = v.note || '';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function resetVoucherForm() {
  document.getElementById('vCode').value = '';
  document.getElementById('vActive').value = 'true';
  document.getElementById('v1d').value = 50;
  document.getElementById('v3d').value = 50;
  document.getElementById('v7d').value = 20;
  document.getElementById('v30d').value = 0;
  document.getElementById('v12m').value = 0;
  document.getElementById('vMaxUses').value = 50;
  document.getElementById('vExpires').value = '';
  document.getElementById('vNote').value = '';
}

async function saveVoucherForm(e) {
  e.preventDefault();
  const res = await apiPost({
    action: 'saveVoucher',
    voucher: {
      code: document.getElementById('vCode').value.trim().toUpperCase(),
      is_active: document.getElementById('vActive').value === 'true',
      rent_1d_pct: Number(document.getElementById('v1d').value || 0),
      rent_3d_pct: Number(document.getElementById('v3d').value || 0),
      rent_7d_pct: Number(document.getElementById('v7d').value || 0),
      rent_30d_pct: Number(document.getElementById('v30d').value || 0),
      rent_12m_pct: Number(document.getElementById('v12m').value || 0),
      max_uses: Number(document.getElementById('vMaxUses').value || 0),
      expires_at: document.getElementById('vExpires').value,
      note: document.getElementById('vNote').value.trim()
    }
  });
  if (res.success) { applyAdminData(res.data); resetVoucherForm(); }
  showToast(res.message);
}

async function deleteVoucher(code) {
  if (!confirm(`Xác nhận xóa mã Voucher "${code}"?`)) return;
  const res = await apiPost({ action: 'deleteVoucher', code: code });
  if (res.success) applyAdminData(res.data);
  showToast(res.message);
}

/* ================= SETTINGS & PASSWORD ================= */
function populateSettingsForm() {
  SETTING_KEYS.forEach(k => {
    const el = document.getElementById('set_' + k);
    if (el) el.value = adminState.settings[k] || '';
  });
  previewImage(adminState.settings.logo_url || '', 'logoPreview', 'logoStatus');
  previewImage(adminState.settings.hero_banner_url || '', 'bannerPreview', 'bannerStatus');
  previewImage(adminState.settings.zalo_qr_url || '', 'qrPreview', 'qrStatus');
}

async function saveSettingsForm(e) {
  e.preventDefault();
  const updated = {};
  SETTING_KEYS.forEach(k => {
    const el = document.getElementById('set_' + k);
    if (el) updated[k] = el.value.trim();
  });
  const res = await apiPost({ action: 'saveSettings', settings: updated });
  if (res.success) applyAdminData(res.data);
  showToast(res.message);
}

async function changePasswordForm(e) {
  e.preventDefault();
  const oldPassword = document.getElementById('oldAdminPass').value;
  const newPassword = document.getElementById('newAdminPass').value;
  const res = await apiPost({ action: 'changeAdminPassword', oldPassword, newPassword });
  if (res.success && res.token) {
    adminState.token = res.token;
    sessionStorage.setItem('CHD_ADMIN_TOKEN', res.token);
    document.getElementById('oldAdminPass').value = '';
    document.getElementById('newAdminPass').value = '';
  }
  showToast(res.message);
}

/* ================= TẢI ẢNH TRỰC TIẾP TỪ MÁY LÊN GOOGLE DRIVE ================= */
async function handleFileSelectUpload(e) {
  const input = e.target;
  const file = input.files && input.files[0];
  if (!file) return;

  const targetInputId = input.dataset.uploadTarget;
  const previewImgId = input.dataset.previewImg;
  const statusId = input.dataset.previewStatus;
  const btnId = input.dataset.uploadBtn;
  const prefix = input.dataset.uploadPrefix || 'img';

  const statusEl = document.getElementById(statusId);
  const btnEl = btnId ? document.getElementById(btnId) : null;
  const originalBtnText = btnEl ? btnEl.textContent : '';

  if (!file.type || !file.type.startsWith('image/')) {
    showToast('Vui lòng chọn tệp hình ảnh (JPG, PNG, WEBP...).');
    input.value = '';
    return;
  }
  if (file.size > 15 * 1024 * 1024) {
    showToast('Ảnh gốc quá lớn (vượt quá 15MB). Vui lòng chọn ảnh nhẹ hơn.');
    input.value = '';
    return;
  }

  try {
    if (btnEl) {
      btnEl.classList.add('uploading');
      btnEl.textContent = '⏳ Đang tải lên...';
    }
    if (statusEl) {
      statusEl.textContent = '⏳ Đang tối ưu kích thước và tải ảnh lên Google Drive...';
      statusEl.style.color = 'var(--navy)';
    }

    const prepared = await compressImageForUpload(file, prefix);
    const res = await apiPost({
      action: 'uploadImage',
      fileName: file.name,
      mimeType: prepared.mimeType,
      base64: prepared.base64,
      prefix: prefix
    });

    if (res && res.success && res.url) {
      const targetInput = document.getElementById(targetInputId);
      if (targetInput) {
        targetInput.value = res.url;
      }
      previewImage(res.url, previewImgId, statusId);
      showToast('Tải ảnh lên Google Drive thành công! Hãy bấm nút Lưu bên dưới để cập nhật.');
    } else {
      const msg = (res && res.message) || 'Không thể tải ảnh lên Google Drive.';
      if (statusEl) {
        statusEl.textContent = '✕ ' + msg;
        statusEl.style.color = 'var(--danger)';
      }
      showToast(msg);
    }
  } catch (err) {
    const errMsg = (err && err.message) ? err.message : 'Lỗi kết nối khi tải ảnh lên Drive.';
    if (statusEl) {
      statusEl.textContent = '✕ ' + errMsg;
      statusEl.style.color = 'var(--danger)';
    }
    showToast(errMsg);
  } finally {
    if (btnEl) {
      btnEl.classList.remove('uploading');
      btnEl.textContent = originalBtnText;
    }
    input.value = '';
  }
}

function compressImageForUpload(file, prefix) {
  return new Promise((resolve, reject) => {
    // Giữ nguyên định dạng PNG cho Logo / QR nhỏ để nét và giữ nền trong suốt
    const keepOriginalPng = (file.type === 'image/png' && (prefix === 'logo' || prefix === 'qr-zalo') && file.size <= 800 * 1024);
    const keepOriginalGif = (file.type === 'image/gif' && file.size <= 1500 * 1024);

    if (keepOriginalPng || keepOriginalGif) {
      const reader = new FileReader();
      reader.onload = () => resolve({ base64: String(reader.result || ''), mimeType: file.type });
      reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh từ máy.'));
      reader.readAsDataURL(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const maxSide = (prefix === 'banner') ? 1600 : 1280;
        let w = img.width;
        let h = img.height;
        if (w > maxSide || h > maxSide) {
          if (w >= h) {
            h = Math.round((h * maxSide) / w);
            w = maxSide;
          } else {
            w = Math.round((w * maxSide) / h);
            h = maxSide;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');

        // Logo/QR giữ PNG trong suốt; ảnh máy tính/banner xuất JPEG nhẹ
        const outMime = (file.type === 'image/png' && (prefix === 'logo' || prefix === 'qr-zalo'))
          ? 'image/png'
          : 'image/jpeg';

        if (outMime === 'image/jpeg') {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, w, h);
        }
        ctx.drawImage(img, 0, 0, w, h);

        const dataUrl = outMime === 'image/jpeg'
          ? canvas.toDataURL('image/jpeg', 0.84)
          : canvas.toDataURL('image/png');
        resolve({ base64: dataUrl, mimeType: outMime });
      };
      img.onerror = () => reject(new Error('Tệp ảnh bị lỗi hoặc trình duyệt không hỗ trợ định dạng này (nếu là HEIC trên iPhone hãy đổi sang JPG).'));
      img.src = ev.target.result;
    };
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh từ máy.'));
    reader.readAsDataURL(file);
  });
}

function previewImage(url, imgId, statusId) {
  const img = document.getElementById(imgId);
  const status = document.getElementById(statusId);
  const cleanUrl = String(url || '').trim();
  if (!cleanUrl) {
    img.style.display = 'none';
    status.textContent = 'Chưa có đường dẫn URL ảnh.';
    status.style.color = 'var(--text-secondary)';
    return;
  }
  img.src = cleanUrl;
  img.onload = () => {
    img.style.display = 'block';
    status.textContent = '✓ Đường dẫn ảnh hợp lệ.';
    status.style.color = 'var(--success)';
  };
  img.onerror = () => {
    img.style.display = 'none';
    status.textContent = '✕ Lỗi đường dẫn: Không thể tải hình ảnh từ URL này.';
    status.style.color = 'var(--danger)';
  };
}

function exportBackupJson() {
  const safeExport = {
    exported_at: new Date().toISOString(),
    settings: adminState.settings,
    products: adminState.products,
    tiers: adminState.tiers,
    orders: adminState.orders,
    vouchers: adminState.vouchers
  };
  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(safeExport, null, 2));
  const a = document.createElement('a');
  a.href = dataStr;
  a.download = 'casio-hero-duy-backup-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
}

function switchTab(tabId, btnEl) {
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(tabId).classList.add('active');
  if (btnEl) btnEl.classList.add('active');
}

function showToast(msg) {
  const t = document.getElementById('adminToast');
  t.textContent = msg;
  t.style.display = 'block';
  clearTimeout(window.__admToast);
  window.__admToast = setTimeout(() => { t.style.display = 'none'; }, 4000);
}

function escapeHtml(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function escapeAttr(str) { return escapeHtml(str).replace(/'/g, '&#39;'); }
