/**
 * CASIO HERO DUY - STOREFRONT CLIENT (HARDENED VERSION)
 * - Tách rời khỏi HTML để hỗ trợ Content-Security-Policy chặt (script-src 'self').
 * - Xóa hoàn toàn bảng Voucher phía client (xác thực qua server).
 * - Không gửi số tiền tính ở trình duyệt làm căn cứ chốt đơn (server tự tính lại).
 * - Tích hợp Cloudflare Turnstile chống bot & spam đơn hàng.
 */

const API_URL = 'https://script.google.com/macros/s/AKfycbwx8CtdX26l16FzHmSlgVB7P0uL9tijjhXhJKc8mPndYFKzKVvJWZfN0xtML0IAlfar/exec';

// Dán Site Key lấy từ Cloudflare Turnstile vào đây (để trống nếu bạn chưa kịp tạo widget)
const TURNSTILE_SITE_KEY = '0x4AAAAAAGrRRfawXMfjPvIv';

const FIXED_CATEGORIES = [
  { id: 'CAT_01', code: 'FX-570 SERIES', name: 'CASIO FX-570', desc: 'Bao gồm các phiên bản FX-570VN Plus, FX-570ES Plus mà cửa hàng kinh doanh.' },
  { id: 'CAT_02', code: 'FX-580VN X',    name: 'CASIO FX-580VN X', desc: 'Bao gồm nhiều phân khúc giá, tình trạng và lựa chọn ngoại hình sản phẩm.' },
  { id: 'CAT_03', code: 'FX-880 SERIES', name: 'CASIO FX-880', desc: 'Bao gồm FX-880BTG, FX-880 Plus và các phiên bản liên quan tại cửa hàng.' },
  { id: 'CAT_04', code: 'FLEXIO 799VN',  name: 'FLEXIO 799VN', desc: 'Bao gồm các phiên bản FLEXIO 799VN 2024, 2025 và 2026.' },
  { id: 'CAT_05', code: 'VINACAL',       name: 'VINACAL', desc: 'Bao gồm dòng máy VINACAL 680EX Plus III và các phiên bản Vinacal chuyên dụng.' },
  { id: 'CAT_06', code: 'DÒNG MÁY KHÁC', name: 'CÁC DÒNG MÁY KHÁC', desc: 'Bao gồm các dòng máy tính học tập khác và phụ kiện liên quan tại cửa hàng.' }
];

// Bảng giá hiển thị dự kiến trên giao diện (giá chốt cuối cùng LUÔN do server tính lại)
const RENTAL_PACKAGES_UI = {
  RENT_1D:  { id: 'RENT_1D',  name: 'Thuê chớp nhoáng 1 ngày',          price: 69000,  shipNote: 'Chưa gồm phí ship' },
  RENT_3D:  { id: 'RENT_3D',  name: 'Theo ngày (từ 3 ngày trở lên)',    price: 89000,  shipNote: 'Chưa gồm phí ship' },
  RENT_7D:  { id: 'RENT_7D',  name: 'Theo tuần (7 ngày)',               price: 129000, shipNote: 'Miễn phí ship chiều về' },
  RENT_30D: { id: 'RENT_30D', name: 'Theo tháng',                       price: 179000, shipNote: 'Miễn phí ship 2 chiều đi & về' },
  RENT_12M: { id: 'RENT_12M', name: 'Combo 12 tháng (Siêu tiết kiệm)',  price: 249000, shipNote: 'Miễn phí ship 2 chiều (~700đ/ngày)' }
};

const FALLBACK_DATA = {
  settings: {
    brand_name: 'CASIO HERO DUY',
    brand_tagline: 'Chính hãng – Giá rẻ – Uy tín.',
    hero_description: 'Chuyên cung cấp máy tính học tập, máy tính khoa học và các phụ kiện dành cho học sinh, sinh viên. Đặt cái tâm trong từng sản phẩm, luôn hướng đến trải nghiệm mua sắm thuận tiện và đáng tin cậy.',
    logo_url: '',
    hero_banner_url: '',
    phone_number: '077 6767 179',
    zalo_phone: '058 723 1800',
    zalo_url: 'https://zalo.me/0587231800',
    zalo_qr_url: '',
    store_address: '308 Trương Thị Hoa, P. Tân Thới Hiệp, Q.12, TP.HCM',
    about_text: 'Casio Hero Duy chuyên cung cấp các dòng máy tính khoa học phục vụ học tập và thi cử cho học sinh, sinh viên. Mọi sản phẩm trước khi đến tay khách hàng đều được kiểm tra kỹ lưỡng về bo mạch, màn hình hiển thị và độ nhạy phím bấm.',
    policy_warranty: 'Chờ cập nhật nội dung chính sách bảo hành chính thức từ cửa hàng.',
    policy_return: 'Hỗ trợ kiểm tra hàng trước khi thanh toán. Chi tiết đổi trả được áp dụng theo từng phân khúc sản phẩm cụ thể khi tư vấn qua Zalo.',
    policy_shipping: 'Giao hàng toàn quốc. Khách hàng được kiểm tra ngoại hình và thử các phép tính cơ bản trước khi nhận máy.',
    buying_guide: 'Bước 1: Chọn dòng máy và phân khúc giá phù hợp ngân sách.\nBước 2: Điền biểu mẫu yêu cầu đặt hàng trên website.\nBước 3: Kết nối Zalo với cửa hàng để xem hình ảnh/video máy thực tế và xác nhận đơn hàng.'
  },
  products: [],
  tiers: []
};

const storeState = {
  settings: {},
  products: [],
  tiers: [],
  activeCategory: 'ALL'
};

let verifiedVoucher = {
  code: '',
  packageId: '',
  discountPercent: 0
};

let latestOrderZaloText = '';
let orderWidgetId = null;
let rentalWidgetId = null;
let orderTurnstileToken = '';
let rentalTurnstileToken = '';

function getClientSessionId() {
  let cid = sessionStorage.getItem('CHD_CLIENT_ID');
  if (!cid) {
    cid = (window.crypto && crypto.randomUUID)
      ? crypto.randomUUID()
      : ('cid_' + Date.now() + '_' + Math.random().toString(36).slice(2, 10));
    sessionStorage.setItem('CHD_CLIENT_ID', cid);
  }
  return cid;
}

document.addEventListener('DOMContentLoaded', () => {
  const yearEl = document.getElementById('copyrightYear');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  bindStaticEvents();
  loadStoreData();
});

function bindStaticEvents() {
  document.getElementById('hamburgerBtn').addEventListener('click', toggleMobileNav);
  document.querySelectorAll('[data-close-nav]').forEach(el => {
    el.addEventListener('click', closeMobileNav);
  });

  document.getElementById('resetFilterBtn').addEventListener('click', () => selectCategory('ALL'));

  document.querySelectorAll('[data-select-cat]').forEach(el => {
    el.addEventListener('click', () => selectCategory(el.dataset.selectCat));
  });

  document.querySelectorAll('[data-open-rental]').forEach(btn => {
    btn.addEventListener('click', () => openRentalModal(btn.dataset.openRental));
  });

  // Hero banner & QR lightbox
  ['heroBannerImg', 'contactZaloQrImg'].forEach(id => {
    const img = document.getElementById(id);
    if (img) {
      img.addEventListener('click', () => {
        if (img.src) openImageLightbox(img.src, img.dataset.lightboxCaption || 'CASIO HERO DUY');
      });
    }
  });

  // Delegation cho Danh mục
  document.getElementById('categoriesGrid').addEventListener('click', (e) => {
    const card = e.target.closest('.cat-card');
    if (card && card.dataset.catId) {
      selectCategory(card.dataset.catId);
    }
  });

  // Delegation cho Sản phẩm, Phân khúc & Phóng to ảnh
  document.getElementById('productsContainer').addEventListener('click', (e) => {
    const orderBtn = e.target.closest('[data-order-tier]');
    if (orderBtn) {
      openOrderModal(orderBtn.dataset.orderProd, orderBtn.dataset.orderTier);
      return;
    }
    const zoomTarget = e.target.closest('[data-zoom-src]');
    if (zoomTarget) {
      openImageLightbox(zoomTarget.dataset.zoomSrc, zoomTarget.dataset.zoomCaption);
    }
  });

  // Modal controls
  document.getElementById('closeOrderModalBtn').addEventListener('click', closeOrderModal);
  document.getElementById('closeRentalModalBtn').addEventListener('click', closeRentalModal);
  document.getElementById('closeSuccessModalBtn').addEventListener('click', closeSuccessModal);
  document.getElementById('closeSuccessFooterBtn').addEventListener('click', closeSuccessModal);
  document.getElementById('closeLightboxBtn').addEventListener('click', closeImageLightbox);
  document.getElementById('imageLightbox').addEventListener('click', closeImageLightbox);
  document.getElementById('lightboxInner').addEventListener('click', (e) => e.stopPropagation());

  document.getElementById('successZaloBtn').addEventListener('click', () => copyOrderToClipboard(false));
  document.getElementById('recopyOrderBtn').addEventListener('click', () => copyOrderToClipboard(true));

  // Forms & Inputs
  document.getElementById('orderQuantity').addEventListener('input', updateEstimatedTotal);
  document.getElementById('orderForm').addEventListener('submit', submitOrderForm);

  document.getElementById('rentalPackageSelect').addEventListener('change', onRentalPackageChange);
  document.getElementById('rentalQuantity').addEventListener('input', renderRentalPriceUI);
  document.getElementById('applyVoucherBtn').addEventListener('click', applyRentalVoucher);
  document.getElementById('rentalForm').addEventListener('submit', submitRentalForm);

  // ESC key
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeImageLightbox();
      closeOrderModal();
      closeRentalModal();
      closeSuccessModal();
    }
  });
}

/* ================= CLOUDFLARE TURNSTILE ================= */
function renderTurnstileWidget(type) {
  if (!TURNSTILE_SITE_KEY || typeof window.turnstile === 'undefined') return;

  if (type === 'order') {
    orderTurnstileToken = '';
    const box = document.getElementById('orderTurnstileBox');
    if (orderWidgetId !== null) {
      window.turnstile.reset(orderWidgetId);
      return;
    }
    box.innerHTML = '';
    orderWidgetId = window.turnstile.render(box, {
      sitekey: TURNSTILE_SITE_KEY,
      theme: 'light',
      callback: (token) => { orderTurnstileToken = token; },
      'expired-callback': () => { orderTurnstileToken = ''; },
      'error-callback': () => { orderTurnstileToken = ''; }
    });
  } else if (type === 'rental') {
    rentalTurnstileToken = '';
    const box = document.getElementById('rentalTurnstileBox');
    if (rentalWidgetId !== null) {
      window.turnstile.reset(rentalWidgetId);
      return;
    }
    box.innerHTML = '';
    rentalWidgetId = window.turnstile.render(box, {
      sitekey: TURNSTILE_SITE_KEY,
      theme: 'light',
      callback: (token) => { rentalTurnstileToken = token; },
      'expired-callback': () => { rentalTurnstileToken = ''; },
      'error-callback': () => { rentalTurnstileToken = ''; }
    });
  }
}

/* ================= TẢI DỮ LIỆU CỬA HÀNG ================= */
async function loadStoreData() {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(API_URL + '?action=getPublicData', { signal: controller.signal });
    clearTimeout(timeoutId);
    const json = await res.json();
    if (json && json.success && json.data) {
      applyStoreData(json.data);
    } else {
      applyStoreData(FALLBACK_DATA);
      showToast('Không tải được dữ liệu mới nhất. Vui lòng thử lại sau.');
    }
  } catch (err) {
    clearTimeout(timeoutId);
    applyStoreData(FALLBACK_DATA);
    showToast('Kết nối máy chủ chậm, hệ thống đang hiển thị dữ liệu dự phòng.');
  }
}

function applyStoreData(data) {
  storeState.settings = data.settings || FALLBACK_DATA.settings;
  storeState.products = Array.isArray(data.products) ? data.products : [];
  storeState.tiers = Array.isArray(data.tiers) ? data.tiers : [];

  renderSettings();
  renderCategories();
  renderProducts();
}

function renderSettings() {
  const s = storeState.settings;
  const brandName = s.brand_name || 'CASIO HERO DUY';
  document.getElementById('headerBrandName').textContent = brandName;
  document.getElementById('heroBrandTitle').textContent = brandName;
  document.getElementById('footerBrandName').textContent = brandName;

  if (s.brand_tagline) document.getElementById('heroTagline').textContent = s.brand_tagline;
  if (s.hero_description) document.getElementById('heroDescription').textContent = s.hero_description;
  if (s.about_text) document.getElementById('aboutLeadText').textContent = s.about_text;

  const logoImg = document.getElementById('headerLogoImg');
  if (s.logo_url && String(s.logo_url).trim() !== '') {
    logoImg.src = String(s.logo_url).trim();
    logoImg.style.display = 'block';
    logoImg.onerror = () => { logoImg.style.display = 'none'; };
  } else {
    logoImg.style.display = 'none';
  }

  const bannerImg = document.getElementById('heroBannerImg');
  const bannerPlaceholder = document.getElementById('heroBannerPlaceholder');
  if (s.hero_banner_url && String(s.hero_banner_url).trim() !== '') {
    bannerImg.src = String(s.hero_banner_url).trim();
    bannerImg.onload = () => {
      bannerImg.style.display = 'block';
      bannerPlaceholder.style.display = 'none';
    };
    bannerImg.onerror = () => {
      bannerImg.style.display = 'none';
      bannerPlaceholder.style.display = 'block';
    };
  }

  document.getElementById('policyBuyingGuide').textContent = s.buying_guide || 'Đang cập nhật.';
  document.getElementById('policyWarranty').textContent = s.policy_warranty || 'Đang cập nhật.';
  document.getElementById('policyReturn').textContent = s.policy_return || 'Đang cập nhật.';
  document.getElementById('policyShipping').textContent = s.policy_shipping || 'Đang cập nhật.';

  const zaloUrl = (s.zalo_url && String(s.zalo_url).trim() !== '') ? String(s.zalo_url).trim() : 'https://zalo.me/0587231800';
  document.getElementById('headerZaloBtn').href = zaloUrl;
  document.getElementById('contactZaloBtn').href = zaloUrl;
  document.getElementById('footerZaloLink').href = zaloUrl;
  document.getElementById('successZaloBtn').href = zaloUrl;

  document.getElementById('contactAddress').textContent = s.store_address || '308 Trương Thị Hoa, P. Tân Thới Hiệp, Q.12, TP.HCM';
  document.getElementById('contactPhone').textContent = s.phone_number || '077 6767 179';
  document.getElementById('contactZalo').textContent = s.zalo_phone || '058 723 1800';

  document.getElementById('footerAddress').textContent = 'Đ/c: ' + (s.store_address || '308 Trương Thị Hoa, P. Tân Thới Hiệp, Q.12, TP.HCM');
  document.getElementById('footerPhone').textContent = 'SĐT: ' + (s.phone_number || '077 6767 179');
  document.getElementById('footerZalo').textContent = 'Zalo: ' + (s.zalo_phone || '058 723 1800');

  const qrImg = document.getElementById('contactZaloQrImg');
  const qrPlaceholder = document.getElementById('contactZaloQrPlaceholder');
  const successQrWrap = document.getElementById('successQrWrap');
  const successQrImg = document.getElementById('successZaloQrImg');

  if (s.zalo_qr_url && String(s.zalo_qr_url).trim() !== '') {
    qrImg.src = String(s.zalo_qr_url).trim();
    successQrImg.src = String(s.zalo_qr_url).trim();
    qrImg.onload = () => {
      qrImg.style.display = 'block';
      qrPlaceholder.style.display = 'none';
      successQrWrap.style.display = 'block';
    };
    qrImg.onerror = () => {
      qrImg.style.display = 'none';
      qrPlaceholder.style.display = 'block';
      successQrWrap.style.display = 'none';
    };
  }
}

function renderCategories() {
  const grid = document.getElementById('categoriesGrid');
  grid.innerHTML = FIXED_CATEGORIES.map(cat => {
    const productsInCat = storeState.products.filter(p => String(p.category_id || '').trim() === cat.id);
    const productIds = productsInCat.map(p => String(p.product_id || '').trim());
    const tiersInCat = storeState.tiers.filter(t => productIds.includes(String(t.product_id || '').trim()));
    const firstImgProduct = productsInCat.find(p => p.image_url && String(p.image_url).trim() !== '');
    const isActive = storeState.activeCategory === cat.id;

    const thumbHtml = firstImgProduct
      ? `<img src="${escapeAttr(firstImgProduct.image_url)}" alt="${escapeAttr(cat.name)}" class="js-safe-img" />`
      : `<div class="cat-code-badge">${escapeHtml(cat.code)}</div>`;

    return `
      <div class="cat-card ${isActive ? 'active' : ''}" data-cat-id="${escapeAttr(cat.id)}">
        <div>
          <div class="cat-thumb">${thumbHtml}</div>
          <h3 class="cat-name">${escapeHtml(cat.name)}</h3>
          <p class="cat-desc">${escapeHtml(cat.desc)}</p>
        </div>
        <div class="cat-footer">
          <span>${tiersInCat.length > 0 ? tiersInCat.length + ' phân khúc giá' : productsInCat.length + ' dòng máy'}</span>
          <span>${isActive ? 'Đang chọn ✓' : 'Xem giá ↓'}</span>
        </div>
      </div>
    `;
  }).join('');

  grid.querySelectorAll('.js-safe-img').forEach(img => {
    img.addEventListener('error', () => { img.style.display = 'none'; });
  });
}

function selectCategory(catId) {
  storeState.activeCategory = (catId !== 'ALL' && storeState.activeCategory === catId) ? 'ALL' : catId;
  renderCategories();
  renderProducts();

  const statusEl = document.getElementById('filterStatusText');
  if (storeState.activeCategory === 'ALL') {
    statusEl.textContent = 'Đang hiển thị: Tất cả 6 danh mục sản phẩm';
  } else {
    const found = FIXED_CATEGORIES.find(c => c.id === storeState.activeCategory);
    statusEl.textContent = 'Đang lọc theo danh mục: ' + (found ? found.name : storeState.activeCategory);
    const filterBar = document.getElementById('filterBarSection');
    if (filterBar) {
      setTimeout(() => filterBar.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    }
  }
}

function renderProducts() {
  const container = document.getElementById('productsContainer');
  const filteredProducts = storeState.activeCategory === 'ALL'
    ? storeState.products
    : storeState.products.filter(p => String(p.category_id || '').trim() === storeState.activeCategory);

  if (filteredProducts.length === 0) {
    container.innerHTML = `
      <div style="background: var(--white); border: 1px solid var(--border); border-radius: 12px; padding: 40px; text-align: center;">
        <h3 style="color: var(--navy); margin-bottom: 8px;">Danh mục này đang cập nhật sản phẩm</h3>
        <p style="color: var(--text-secondary); font-size: 0.92rem; margin-bottom: 16px;">Vui lòng kết nối Zalo với Casio Hero Duy để được báo giá và gửi hình ảnh máy thực tế trong kho.</p>
        <a href="${escapeAttr(storeState.settings.zalo_url || 'https://zalo.me/0587231800')}" target="_blank" rel="noopener noreferrer" class="btn-primary">Liên hệ Zalo tư vấn</a>
      </div>
    `;
    return;
  }

  container.innerHTML = filteredProducts.map(prod => {
    const catInfo = FIXED_CATEGORIES.find(c => c.id === String(prod.category_id || '').trim());
    const catLabel = catInfo ? catInfo.name : 'SẢN PHẨM CASIO HERO DUY';
    const prodIdClean = String(prod.product_id || '').trim();
    const prodTiers = storeState.tiers.filter(t => String(t.product_id || '').trim() === prodIdClean);
    const cleanProdImg = prod.image_url ? String(prod.image_url).trim() : '';

    const prodImgFrameHtml = cleanProdImg
      ? `
        <div class="product-img-frame zoomable" data-zoom-src="${escapeAttr(cleanProdImg)}" data-zoom-caption="${escapeAttr(prod.product_name)}">
          <img src="${escapeAttr(cleanProdImg)}" alt="${escapeAttr(prod.product_name)}" class="js-prod-img" />
          <span class="zoom-hint-badge">🔍 Nhấn phóng to</span>
        </div>
      `
      : `
        <div class="product-img-frame">
          <div class="img-empty-box"><strong>${escapeHtml(prod.product_name)}</strong><br/>(Đang chờ cập nhật URL ảnh thực tế)</div>
        </div>
      `;

    const tiersHtml = prodTiers.length > 0
      ? `<div class="tiers-grid">${prodTiers.map(tier => renderTierCard(prod, tier)).join('')}</div>`
      : `<div style="background: var(--white); border: 1px dashed var(--border); border-radius: 8px; padding: 20px; text-align: center; color: var(--text-secondary); font-size: 0.9rem;">
          Hiện đang cập nhật các phân khúc giá cho dòng máy <strong>${escapeHtml(prod.product_name)}</strong>.
          <a href="${escapeAttr(storeState.settings.zalo_url || 'https://zalo.me/0587231800')}" target="_blank" rel="noopener noreferrer" style="color: var(--navy); font-weight: 700; text-decoration: underline; margin-left: 6px;">Nhấn để hỏi qua Zalo</a>
         </div>`;

    return `
      <article class="product-block">
        <div class="product-top">
          ${prodImgFrameHtml}
          <div>
            <span class="product-meta-cat">${escapeHtml(catLabel)}</span>
            <h3 class="product-name">${escapeHtml(prod.product_name)}</h3>
            <p class="product-desc">${escapeHtml(prod.description || 'Đang cập nhật mô tả riêng cho dòng máy này.')}</p>
            <div class="product-note">
              Mỗi phân khúc giá bên dưới tương ứng với tình trạng ngoại hình và phụ kiện đi kèm riêng biệt. Bạn có thể <strong>nhấn trực tiếp vào ảnh</strong> để phóng to xem chi tiết máy và chọn phân khúc <strong>Còn hàng</strong> để đặt mua.
            </div>
          </div>
        </div>
        <div class="tiers-container">
          <div class="tiers-heading">
            <span>Các Lựa Chọn Phân Khúc Giá (${prodTiers.length})</span>
            <span style="font-size: 0.8rem; font-weight: 500; text-transform: none; color: var(--text-secondary);">🔍 Nhấn vào hình ảnh từng phân khúc để xem ảnh lớn</span>
          </div>
          ${tiersHtml}
        </div>
      </article>
    `;
  }).join('');

  container.querySelectorAll('.js-prod-img').forEach(img => {
    img.addEventListener('error', () => {
      const parent = img.parentElement;
      if (parent) {
        parent.classList.remove('zoomable');
        delete parent.dataset.zoomSrc;
        parent.innerHTML = '<div class="img-empty-box">Ảnh minh họa đang cập nhật</div>';
      }
    });
  });

  container.querySelectorAll('.js-tier-img').forEach(img => {
    img.addEventListener('error', () => {
      if (img.parentElement) img.parentElement.style.display = 'none';
    });
  });
}

function renderTierCard(prod, tier) {
  const status = String(tier.status || 'CON_HANG').trim();
  let badgeLabel = 'Còn hàng';
  if (status === 'LIEN_HE') badgeLabel = 'Liên hệ thêm';
  if (status === 'HET_HANG') badgeLabel = 'Hết hàng';

  const priceFormatted = Number(tier.price || 0).toLocaleString('vi-VN') + 'đ';
  const cleanTierImg = tier.image_url ? String(tier.image_url).trim() : '';
  const lightboxCaption = `${prod.product_name} — ${tier.tier_name} (${priceFormatted})`;

  const tierImgHtml = cleanTierImg
    ? `
      <div class="tier-thumb zoomable" data-zoom-src="${escapeAttr(cleanTierImg)}" data-zoom-caption="${escapeAttr(lightboxCaption)}">
        <img src="${escapeAttr(cleanTierImg)}" alt="${escapeAttr(tier.tier_name)}" class="js-tier-img" />
        <span class="zoom-hint-badge">🔍 Phóng to</span>
      </div>
    `
    : '';

  const specs = [];
  if (tier.condition) specs.push(`<div class="tier-spec-row"><strong>Ngoại hình:</strong> ${escapeHtml(tier.condition)}</div>`);
  if (tier.description) specs.push(`<div class="tier-spec-row"><strong>Mô tả:</strong> ${escapeHtml(tier.description)}</div>`);
  if (tier.accessories) specs.push(`<div class="tier-spec-row"><strong>Phụ kiện:</strong> ${escapeHtml(tier.accessories)}</div>`);
  if (tier.warranty) specs.push(`<div class="tier-spec-row"><strong>Bảo hành:</strong> ${escapeHtml(tier.warranty)}</div>`);

  let actionButtonHtml = '';
  if (status === 'CON_HANG') {
    actionButtonHtml = `
      <button type="button" class="btn-tier-order" data-order-prod="${escapeAttr(prod.product_id)}" data-order-tier="${escapeAttr(tier.tier_id)}">
        Chọn đặt phân khúc này
      </button>
    `;
  } else if (status === 'LIEN_HE') {
    const zaloLink = storeState.settings.zalo_url || 'https://zalo.me/0587231800';
    actionButtonHtml = `
      <a href="${escapeAttr(zaloLink)}" target="_blank" rel="noopener noreferrer" class="btn-tier-zalo">
        Liên hệ Zalo tư vấn
      </a>
    `;
  } else {
    actionButtonHtml = `<button type="button" class="btn-tier-disabled" disabled>Tạm hết hàng</button>`;
  }

  return `
    <div class="tier-card">
      <div>
        <div class="tier-top-bar">
          <div class="tier-name">${escapeHtml(tier.tier_name)}</div>
          <span class="status-badge status-${escapeAttr(status)}">${badgeLabel}</span>
        </div>
        <div class="tier-price">${priceFormatted}</div>
        ${tierImgHtml}
        <div class="tier-specs">${specs.join('')}</div>
      </div>
      <div>${actionButtonHtml}</div>
    </div>
  `;
}

/* ================= LIGHTBOX ================= */
function openImageLightbox(imgUrl, captionText) {
  const cleanUrl = String(imgUrl || '').trim();
  if (!cleanUrl) return;
  document.getElementById('lightboxImgEl').src = cleanUrl;
  document.getElementById('lightboxCaptionEl').textContent = captionText || 'CASIO HERO DUY';
  document.getElementById('imageLightbox').classList.add('open');
}

function closeImageLightbox() {
  const modal = document.getElementById('imageLightbox');
  const imgEl = document.getElementById('lightboxImgEl');
  modal.classList.remove('open');
  setTimeout(() => {
    if (!modal.classList.contains('open')) imgEl.src = '';
  }, 150);
}

/* ================= ĐẶT MUA HÀNG ================= */
function openOrderModal(productId, tierId) {
  const prod = storeState.products.find(p => String(p.product_id || '').trim() === String(productId || '').trim());
  const tier = storeState.tiers.find(t => String(t.tier_id || '').trim() === String(tierId || '').trim());

  if (!prod || !tier) {
    showToast('Không tìm thấy thông tin phân khúc đã chọn.');
    return;
  }
  if (String(tier.status || '').trim() !== 'CON_HANG') {
    showToast('Phân khúc này hiện không thể đặt trực tiếp.');
    return;
  }

  document.getElementById('orderProductId').value = prod.product_id;
  document.getElementById('orderTierId').value = tier.tier_id;
  document.getElementById('orderUnitPriceRaw').value = Number(tier.price || 0);

  document.getElementById('summaryProductName').textContent = prod.product_name;
  document.getElementById('summaryTierName').textContent = tier.tier_name + ' — ' + Number(tier.price || 0).toLocaleString('vi-VN') + 'đ';

  document.getElementById('orderProductName').value = prod.product_name;
  document.getElementById('orderTierName').value = tier.tier_name;
  document.getElementById('orderPriceDisplay').value = Number(tier.price || 0).toLocaleString('vi-VN') + 'đ';
  document.getElementById('orderQuantity').value = 1;
  document.getElementById('orderConfirmCheck').checked = false;
  document.getElementById('orderPrivacyConsent').checked = false;

  updateEstimatedTotal();
  document.getElementById('orderModal').classList.add('open');
  renderTurnstileWidget('order');
}

function closeOrderModal() {
  document.getElementById('orderModal').classList.remove('open');
}

function closeSuccessModal() {
  document.getElementById('successModal').classList.remove('open');
}

function updateEstimatedTotal() {
  const unitPrice = Number(document.getElementById('orderUnitPriceRaw').value || 0);
  const qty = Math.max(1, parseInt(document.getElementById('orderQuantity').value || '1', 10));
  document.getElementById('orderTotalDisplay').value = (unitPrice * qty).toLocaleString('vi-VN') + 'đ';
}

async function submitOrderForm(e) {
  e.preventDefault();

  const customerName = document.getElementById('customerName').value.trim();
  const customerPhone = document.getElementById('customerPhone').value.trim().replace(/\s+/g, '');
  const customerCity = document.getElementById('customerCity').value.trim();
  const customerWard = document.getElementById('customerWard').value.trim();
  const customerStreet = document.getElementById('customerStreet').value.trim();
  const quantity = parseInt(document.getElementById('orderQuantity').value, 10);
  const confirmed = document.getElementById('orderConfirmCheck').checked;
  const privacyOk = document.getElementById('orderPrivacyConsent').checked;

  if (!customerCity || !customerWard || !customerStreet) {
    showToast('Vui lòng nhập đầy đủ Thành phố, Phường/Xã và Địa chỉ nhà chi tiết.');
    return;
  }
  if (!/^0\d{9,10}$/.test(customerPhone)) {
    showToast('Vui lòng nhập số điện thoại hợp lệ (10-11 chữ số bắt đầu bằng số 0).');
    return;
  }
  if (!confirmed || !privacyOk) {
    showToast('Vui lòng xác nhận thông tin và đồng ý với Chính sách bảo mật.');
    return;
  }
  if (TURNSTILE_SITE_KEY && !orderTurnstileToken) {
    showToast('Vui lòng hoàn thành xác minh chống bot trước khi gửi đơn.');
    return;
  }

  const customerAddress = `${customerStreet}, ${customerWard}, ${customerCity}`;
  const submitBtn = document.getElementById('submitOrderBtn');
  const originalBtnText = submitBtn.textContent;
  submitBtn.disabled = true;
  submitBtn.textContent = 'ĐANG GỬI YÊU CẦU...';

  try {
    const payload = {
      action: 'submitOrder',
      cf_token: orderTurnstileToken,
      order: {
        customer_name: customerName,
        phone: customerPhone,
        address: customerAddress,
        product_id: document.getElementById('orderProductId').value,
        tier_id: document.getElementById('orderTierId').value,
        quantity: quantity,
        privacy_consent: true
      }
    };

    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });

    const result = await response.json();
    if (result && result.success && result.order) {
      const ord = result.order;
      const totalFormatted = Number(ord.total_amount || 0).toLocaleString('vi-VN') + 'đ';

      latestOrderZaloText =
        `Chào Casio Hero Duy, mình vừa đặt hàng trên website:\n` +
        `- Mã đơn: ${ord.order_id}\n` +
        `- Sản phẩm: ${ord.product_name}\n` +
        `- Phân khúc: ${ord.tier_name}\n` +
        `- Số lượng: ${ord.quantity}\n` +
        `- Tổng tiền: ${totalFormatted}\n` +
        `- Người nhận: ${customerName} (${customerPhone})\n` +
        `- Địa chỉ: ${customerAddress}\n` +
        `Shop kiểm tra và gửi hình ảnh máy thực tế giúp mình nhé!`;

      document.getElementById('zaloOrderPreviewText').textContent = latestOrderZaloText;
      closeOrderModal();
      document.getElementById('orderForm').reset();
      document.getElementById('successOrderId').textContent = ord.order_id;
      document.getElementById('successModal').classList.add('open');
      copyOrderToClipboard(false);
    } else {
      showToast((result && result.message) || 'Không thể gửi yêu cầu đặt hàng. Vui lòng thử lại hoặc nhắn Zalo.');
      renderTurnstileWidget('order');
    }
  } catch (_) {
    showToast('Lỗi kết nối máy chủ. Vui lòng kiểm tra mạng hoặc liên hệ Zalo cửa hàng.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = originalBtnText;
  }
}

/* ================= ĐĂNG KÝ THUÊ MÁY & VOUCHER SERVER-SIDE ================= */
function openRentalModal(packageId) {
  const selectEl = document.getElementById('rentalPackageSelect');
  if (packageId && RENTAL_PACKAGES_UI[packageId]) {
    selectEl.value = packageId;
  }

  const dateInput = document.getElementById('rentalDeliveryDate');
  const todayStr = new Date().toISOString().split('T')[0];
  dateInput.min = todayStr;
  if (!dateInput.value) dateInput.value = todayStr;

  document.getElementById('rentalQuantity').value = 1;
  document.getElementById('rentalConfirmCheck').checked = false;
  document.getElementById('rentalPrivacyConsent').checked = false;

  verifiedVoucher = { code: '', packageId: '', discountPercent: 0 };
  document.getElementById('rentalVoucherInput').value = '';
  document.getElementById('rentalVoucherMsg').textContent = '';
  document.getElementById('rentalVoucherMsg').className = 'voucher-msg';

  renderRentalPriceUI();
  document.getElementById('rentalModal').classList.add('open');
  renderTurnstileWidget('rental');
}

function closeRentalModal() {
  document.getElementById('rentalModal').classList.remove('open');
}

function onRentalPackageChange() {
  const currentPkg = document.getElementById('rentalPackageSelect').value;
  if (verifiedVoucher.code && verifiedVoucher.packageId !== currentPkg) {
    verifiedVoucher = { code: '', packageId: '', discountPercent: 0 };
    const msgEl = document.getElementById('rentalVoucherMsg');
    msgEl.textContent = 'Bạn vừa đổi gói thuê — vui lòng nhấn "Áp dụng" lại để kiểm tra mã ưu đãi cho gói mới.';
    msgEl.className = 'voucher-msg err';
  }
  renderRentalPriceUI();
}

async function applyRentalVoucher() {
  const inputEl = document.getElementById('rentalVoucherInput');
  const msgEl = document.getElementById('rentalVoucherMsg');
  const btn = document.getElementById('applyVoucherBtn');
  const code = inputEl.value.trim().toUpperCase();
  const packageId = document.getElementById('rentalPackageSelect').value;

  if (!code) {
    verifiedVoucher = { code: '', packageId: '', discountPercent: 0 };
    msgEl.textContent = '';
    msgEl.className = 'voucher-msg';
    renderRentalPriceUI();
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Đang kiểm tra...';
  msgEl.textContent = '';

  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'checkVoucher',
        code: code,
        package_id: packageId,
        client_id: getClientSessionId()
      })
    });
    const json = await res.json();
    if (json && json.valid) {
      verifiedVoucher = {
        code: json.code || code,
        packageId: packageId,
        discountPercent: Number(json.discount_percent || 0)
      };
      msgEl.textContent = '✓ ' + (json.message || `Đã áp dụng mã "${code}"`);
      msgEl.className = 'voucher-msg ok';
    } else {
      verifiedVoucher = { code: '', packageId: '', discountPercent: 0 };
      msgEl.textContent = '✕ ' + ((json && json.message) || 'Mã ưu đãi không hợp lệ.');
      msgEl.className = 'voucher-msg err';
    }
  } catch (_) {
    verifiedVoucher = { code: '', packageId: '', discountPercent: 0 };
    msgEl.textContent = '✕ Không thể kiểm tra mã lúc này. Vui lòng thử lại.';
    msgEl.className = 'voucher-msg err';
  } finally {
    btn.disabled = false;
    btn.textContent = 'Áp dụng';
    renderRentalPriceUI();
  }
}

function renderRentalPriceUI() {
  const pkgId = document.getElementById('rentalPackageSelect').value;
  const pkg = RENTAL_PACKAGES_UI[pkgId] || RENTAL_PACKAGES_UI.RENT_1D;
  const qty = Math.max(1, parseInt(document.getElementById('rentalQuantity').value || '1', 10));
  const estSub = pkg.price * qty;

  let pct = 0;
  if (verifiedVoucher.code && verifiedVoucher.packageId === pkgId) {
    pct = verifiedVoucher.discountPercent;
  }
  const estDisc = Math.round(estSub * (pct / 100));
  const estTotal = Math.max(0, estSub - estDisc);

  document.getElementById('rentalSubtotalDisplay').textContent = estSub.toLocaleString('vi-VN') + 'đ';
  document.getElementById('rentalShipNoteDisplay').textContent = pkg.shipNote;

  const discountRow = document.getElementById('rentalDiscountRow');
  if (estDisc > 0) {
    discountRow.style.display = 'flex';
    document.getElementById('rentalDiscountLabel').textContent = `Voucher ${verifiedVoucher.code} (-${pct}%):`;
    document.getElementById('rentalDiscountDisplay').textContent = '-' + estDisc.toLocaleString('vi-VN') + 'đ';
  } else {
    discountRow.style.display = 'none';
  }

  document.getElementById('rentalFinalTotalDisplay').textContent = estTotal.toLocaleString('vi-VN') + 'đ';
}

function formatDateVN(isoDate) {
  if (!isoDate || !isoDate.includes('-')) return isoDate || '';
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

async function submitRentalForm(e) {
  e.preventDefault();

  const customerName = document.getElementById('rentalName').value.trim();
  const customerPhone = document.getElementById('rentalPhone').value.trim().replace(/\s+/g, '');
  const city = document.getElementById('rentalCity').value.trim();
  const ward = document.getElementById('rentalWard').value.trim();
  const street = document.getElementById('rentalStreet').value.trim();
  const deliveryDateRaw = document.getElementById('rentalDeliveryDate').value;
  const modelName = document.getElementById('rentalModel').value;
  const packageId = document.getElementById('rentalPackageSelect').value;
  const qty = Math.max(1, parseInt(document.getElementById('rentalQuantity').value || '1', 10));
  const confirmed = document.getElementById('rentalConfirmCheck').checked;
  const privacyOk = document.getElementById('rentalPrivacyConsent').checked;

  if (!/^0\d{9,10}$/.test(customerPhone)) {
    showToast('Vui lòng nhập số điện thoại hợp lệ (10-11 chữ số bắt đầu bằng số 0).');
    return;
  }
  if (!city || !ward || !street) {
    showToast('Vui lòng điền đầy đủ Tỉnh/Thành phố, Phường/Xã và Địa chỉ nhà chi tiết.');
    return;
  }
  if (!deliveryDateRaw) {
    showToast('Vui lòng chọn ngày cần giao máy.');
    return;
  }
  if (!confirmed || !privacyOk) {
    showToast('Vui lòng xác nhận thông tin và đồng ý với Chính sách bảo mật.');
    return;
  }
  if (TURNSTILE_SITE_KEY && !rentalTurnstileToken) {
    showToast('Vui lòng hoàn thành xác minh chống bot trước khi gửi yêu cầu.');
    return;
  }

  const fullAddress = `${street}, ${ward}, ${city}`;
  const deliveryDateVN = formatDateVN(deliveryDateRaw);
  const voucherToSend = (verifiedVoucher.code && verifiedVoucher.packageId === packageId)
    ? verifiedVoucher.code
    : '';

  const btn = document.getElementById('submitRentalBtn');
  const oldText = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'ĐANG GỬI YÊU CẦU THUÊ...';

  try {
    // TUYỆT ĐỐI KHÔNG gửi giá / tổng tiền từ trình duyệt lên server (F-01)
    const payload = {
      action: 'submitRentalOrder',
      cf_token: rentalTurnstileToken,
      rental: {
        customer_name: customerName,
        phone: customerPhone,
        address: fullAddress,
        model_name: modelName,
        package_id: packageId,
        delivery_date: deliveryDateVN,
        voucher_code: voucherToSend,
        quantity: qty,
        privacy_consent: true
      }
    };

    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });

    const result = await response.json();
    if (result && result.success && result.order) {
      const ord = result.order;
      const totalFormatted = Number(ord.total_amount || 0).toLocaleString('vi-VN') + 'đ';

      latestOrderZaloText =
        `Chào Casio Hero Duy, mình vừa đăng ký THUÊ MÁY trên website:\n` +
        `- Mã đơn thuê: ${ord.order_id}\n` +
        `- Dòng máy: ${ord.model_name || modelName}\n` +
        `- Gói thuê: ${ord.package_name} (${ord.ship_note})\n` +
        `- Số lượng: ${ord.quantity}\n` +
        `- Ngày cần giao: ${deliveryDateVN}\n` +
        `- Mã Voucher: ${ord.voucher_text || 'Không có'}\n` +
        `- Tổng tiền thuê dự kiến: ${totalFormatted}\n` +
        `- Người nhận: ${customerName} (${customerPhone})\n` +
        `- Địa chỉ: ${fullAddress}\n` +
        `Shop xác nhận đơn thuê giúp mình nhé!`;

      document.getElementById('zaloOrderPreviewText').textContent = latestOrderZaloText;
      closeRentalModal();
      document.getElementById('rentalForm').reset();
      verifiedVoucher = { code: '', packageId: '', discountPercent: 0 };
      document.getElementById('successOrderId').textContent = ord.order_id;
      document.getElementById('successModal').classList.add('open');
      copyOrderToClipboard(false);
    } else {
      showToast((result && result.message) || 'Không thể gửi yêu cầu thuê. Vui lòng thử lại hoặc nhắn Zalo.');
      renderTurnstileWidget('rental');
    }
  } catch (_) {
    showToast('Lỗi kết nối máy chủ. Vui lòng kiểm tra mạng hoặc liên hệ Zalo cửa hàng.');
  } finally {
    btn.disabled = false;
    btn.textContent = oldText;
  }
}

/* ================= CLIPBOARD & TIỆN ÍCH ================= */
function copyOrderToClipboard(showNotice) {
  if (!latestOrderZaloText) return;
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(latestOrderZaloText).then(() => {
      if (showNotice) showToast('Đã sao chép thông tin đơn hàng! Bạn chỉ cần nhấn Dán (Paste) vào khung chat Zalo.');
    }).catch(() => fallbackCopyOrderText(latestOrderZaloText, showNotice));
  } else {
    fallbackCopyOrderText(latestOrderZaloText, showNotice);
  }
}

function fallbackCopyOrderText(text, showNotice) {
  const tempInput = document.createElement('textarea');
  tempInput.value = text;
  tempInput.style.position = 'fixed';
  tempInput.style.left = '-9999px';
  document.body.appendChild(tempInput);
  tempInput.focus();
  tempInput.select();
  try {
    document.execCommand('copy');
    if (showNotice) showToast('Đã sao chép thông tin đơn hàng! Bạn chỉ cần nhấn Dán (Paste) vào khung chat Zalo.');
  } catch (_) {}
  document.body.removeChild(tempInput);
}

function toggleMobileNav() {
  document.getElementById('mainNav').classList.toggle('open');
}

function closeMobileNav() {
  document.getElementById('mainNav').classList.remove('open');
}

function showToast(msg) {
  const box = document.getElementById('toastBox');
  box.textContent = msg;
  box.style.display = 'block';
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => { box.style.display = 'none'; }, 4200);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/'/g, '&#39;');
}
