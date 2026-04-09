/* ============================================================
   OptiManage — script.js
   All data stored in localStorage
   ============================================================ */

// ======================== STORAGE KEYS ========================
const KEYS = {
  products: 'optimanage_products',
  sales: 'optimanage_sales',
};

// ======================== DATA HELPERS ========================
function getProducts() {
  return JSON.parse(localStorage.getItem(KEYS.products) || '[]');
}

function getSales() {
  return JSON.parse(localStorage.getItem(KEYS.sales) || '[]');
}

function saveProducts(data) {
  localStorage.setItem(KEYS.products, JSON.stringify(data));
}

function saveSales(data) {
  localStorage.setItem(KEYS.sales, JSON.stringify(data));
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

// ======================== NAVIGATION ========================
function navigateTo(page) {
  // Hide all pages
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  // Show target page
  const pageEl = document.getElementById('page-' + page);
  if (pageEl) pageEl.classList.add('active');

  const navEl = document.querySelector(`.nav-item[data-page="${page}"]`);
  if (navEl) navEl.classList.add('active');

  // Update topbar title
  const titles = {
    'dashboard': 'Dashboard',
    'add-product': 'Add Glasses',
    'record-sale': 'Record Sale',
    'sales-report': 'Sales Report',
  };
  document.getElementById('topbarTitle').textContent = titles[page] || page;

  // Page-specific refresh
  if (page === 'dashboard') refreshDashboard();
  if (page === 'add-product') refreshInventoryTable();
  if (page === 'record-sale') populateProductDropdown();
  if (page === 'sales-report') refreshSalesReport('daily');

  // Close sidebar on mobile
  closeSidebar();
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('overlay').classList.toggle('open');
}

function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('overlay').classList.remove('open');
}

// ======================== TOAST ========================
function showToast(msg, type = 'success') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = 'toast show ' + type;
  setTimeout(() => { toast.className = 'toast'; }, 3000);
}

// ======================== FORMAT ========================
function formatCurrency(val) {
  return 'PKR ' + Number(val).toLocaleString('en-PK', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function formatDate(isoStr) {
  const d = new Date(isoStr);
  return d.toLocaleDateString('en-PK', { day: '2-digit', month: 'short', year: 'numeric' });
}

function todayStr() {
  return new Date().toISOString().split('T')[0];
}

// ======================== DASHBOARD ========================
function refreshDashboard() {
  const products = getProducts();
  const sales = getSales();
  const today = todayStr();

  const totalSalesAmount = sales.reduce((s, sale) => s + Number(sale.total), 0);
  const todaySalesAmount = sales
    .filter(s => s.date && s.date.startsWith(today))
    .reduce((sum, s) => sum + Number(s.total), 0);

  const uniqueCustomers = new Set(sales.map(s => s.mobile)).size;

  document.getElementById('stat-products').textContent = products.length;
  document.getElementById('stat-total-sales').textContent = formatCurrency(totalSalesAmount);
  document.getElementById('stat-today-sales').textContent = formatCurrency(todaySalesAmount);
  document.getElementById('stat-customers').textContent = uniqueCustomers;

  // Recent sales
  const recent = [...sales].reverse().slice(0, 5);
  const recentEl = document.getElementById('recentSalesList');
  if (recent.length === 0) {
    recentEl.innerHTML = '<div class="empty-state">No sales recorded yet.</div>';
  } else {
    recentEl.innerHTML = recent.map(s => `
      <div class="recent-item">
        <div>
          <div class="recent-item-name">${escHtml(s.customerName)}</div>
          <div class="recent-item-sub">${escHtml(s.productName)} · ${formatDate(s.date)}</div>
        </div>
        <div class="recent-item-amount">${formatCurrency(s.total)}</div>
      </div>
    `).join('');
  }

  // Low stock (≤ 3)
  const lowStock = products.filter(p => Number(p.quantity) <= 3);
  const lowStockEl = document.getElementById('lowStockList');
  if (lowStock.length === 0) {
    lowStockEl.innerHTML = '<div class="empty-state">All products have sufficient stock.</div>';
  } else {
    lowStockEl.innerHTML = lowStock.map(p => `
      <div class="low-stock-item">
        <div>
          <div class="recent-item-name">${escHtml(p.brand)} ${escHtml(p.model)}</div>
          <div class="recent-item-sub">${escHtml(p.color)} · ${escHtml(p.frameType)}</div>
        </div>
        <span class="low-stock-badge">${p.quantity} left</span>
      </div>
    `).join('');
  }
}

// ======================== ADD PRODUCT ========================
function saveProduct(e) {
  e.preventDefault();

  const brand = document.getElementById('brandName').value.trim();
  const model = document.getElementById('modelName').value.trim();
  const frameType = document.getElementById('frameType').value;
  const color = document.getElementById('color').value.trim();
  const purchaseCost = parseFloat(document.getElementById('purchaseCost').value);
  const salePrice = parseFloat(document.getElementById('salePrice').value);
  const quantity = parseInt(document.getElementById('quantity').value);

  if (!brand || !model || !frameType || !color || isNaN(purchaseCost) || isNaN(salePrice) || isNaN(quantity)) {
    showToast('Please fill all required fields.', 'error');
    return;
  }

  const product = {
    id: generateId(),
    brand,
    model,
    frameType,
    color,
    purchaseCost,
    salePrice,
    quantity,
    createdAt: new Date().toISOString(),
  };

  const products = getProducts();
  products.push(product);
  saveProducts(products);

  showToast(`✓ ${brand} ${model} added to inventory.`, 'success');
  resetProductForm();
  refreshInventoryTable();
}

function resetProductForm() {
  document.getElementById('productForm').reset();
}

function refreshInventoryTable() {
  const products = getProducts();
  const tbody = document.getElementById('inventoryTableBody');
  const count = document.getElementById('inventoryCount');

  count.textContent = products.length + ' item' + (products.length !== 1 ? 's' : '');

  if (products.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" class="empty-cell">No products added yet.</td></tr>';
    return;
  }

  tbody.innerHTML = products.map((p, i) => `
    <tr>
      <td style="color:var(--text-muted)">${i + 1}</td>
      <td>
        <div style="font-weight:600">${escHtml(p.brand)}</div>
        <div style="font-size:12px;color:var(--text-muted)">${escHtml(p.model)}</div>
      </td>
      <td>${escHtml(p.frameType)}</td>
      <td>${escHtml(p.color)}</td>
      <td style="color:var(--text-secondary)">${formatCurrency(p.purchaseCost)}</td>
      <td style="color:var(--green-accent);font-weight:600">${formatCurrency(p.salePrice)}</td>
      <td>
        <span style="
          color: ${Number(p.quantity) <= 3 ? '#f87171' : 'var(--text-primary)'};
          font-weight: 600;
        ">${p.quantity}</span>
      </td>
      <td>
        <button class="btn-delete" onclick="deleteProduct('${p.id}')">Delete</button>
      </td>
    </tr>
  `).join('');
}

function deleteProduct(id) {
  if (!confirm('Delete this product? This cannot be undone.')) return;
  const products = getProducts().filter(p => p.id !== id);
  saveProducts(products);
  refreshInventoryTable();
  showToast('Product removed.', 'success');
}

// ======================== RECORD SALE ========================
function populateProductDropdown() {
  const products = getProducts();
  const sel = document.getElementById('saleProduct');
  sel.innerHTML = '<option value="">Choose a product</option>';
  products.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = `${p.brand} ${p.model} — ${p.color} (Stock: ${p.quantity})`;
    opt.dataset.price = p.salePrice;
    opt.dataset.stock = p.quantity;
    sel.appendChild(opt);
  });
  updateSaleTotal();
}

function updateSaleTotal() {
  const sel = document.getElementById('saleProduct');
  const qty = parseInt(document.getElementById('saleQty').value) || 0;
  const selected = sel.options[sel.selectedIndex];
  const price = selected && selected.dataset.price ? parseFloat(selected.dataset.price) : 0;

  document.getElementById('saleUnitPrice').value = price > 0 ? 'PKR ' + price.toLocaleString() : '';
  const total = price * qty;
  document.getElementById('totalAmount').textContent = formatCurrency(total);
}

function recordSale(e) {
  e.preventDefault();

  const firstName = document.getElementById('custFirst').value.trim();
  const lastName = document.getElementById('custLast').value.trim();
  const mobile = document.getElementById('custMobile').value.trim();
  const productSel = document.getElementById('saleProduct');
  const productId = productSel.value;
  const qty = parseInt(document.getElementById('saleQty').value);

  if (!firstName || !lastName || !mobile || !productId || isNaN(qty) || qty < 1) {
    showToast('Please fill all required fields.', 'error');
    return;
  }

  const products = getProducts();
  const productIdx = products.findIndex(p => p.id === productId);
  if (productIdx === -1) {
    showToast('Product not found.', 'error');
    return;
  }

  const product = products[productIdx];
  if (qty > product.quantity) {
    showToast(`Only ${product.quantity} unit(s) in stock.`, 'error');
    return;
  }

  // Deduct stock
  products[productIdx].quantity -= qty;
  saveProducts(products);

  // Record sale
  const sale = {
    id: generateId(),
    customerName: firstName + ' ' + lastName,
    firstName,
    lastName,
    mobile,
    productId,
    productName: product.brand + ' ' + product.model,
    quantity: qty,
    unitPrice: product.salePrice,
    total: product.salePrice * qty,
    date: new Date().toISOString(),
  };

  const sales = getSales();
  sales.push(sale);
  saveSales(sales);

  showToast(`✓ Sale recorded — ${formatCurrency(sale.total)}`, 'success');
  resetSaleForm();
}

function resetSaleForm() {
  document.getElementById('saleForm').reset();
  document.getElementById('saleUnitPrice').value = '';
  document.getElementById('totalAmount').textContent = 'PKR 0.00';
}

// ======================== SALES REPORT ========================
let currentFilter = 'daily';

function refreshSalesReport(filter) {
  currentFilter = filter;
  const allSales = getSales();
  const now = new Date();

  // Update filter buttons
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.filter === filter);
  });

  // Filter by date
  const filtered = allSales.filter(sale => {
    const saleDate = new Date(sale.date);
    switch (filter) {
      case 'daily':
        return sale.date && sale.date.startsWith(todayStr());
      case 'weekly': {
        const weekAgo = new Date(now);
        weekAgo.setDate(weekAgo.getDate() - 7);
        return saleDate >= weekAgo;
      }
      case 'monthly': {
        return saleDate.getMonth() === now.getMonth() &&
               saleDate.getFullYear() === now.getFullYear();
      }
      case '3months': {
        const d = new Date(now);
        d.setMonth(d.getMonth() - 3);
        return saleDate >= d;
      }
      case '6months': {
        const d = new Date(now);
        d.setMonth(d.getMonth() - 6);
        return saleDate >= d;
      }
      case 'yearly':
        return saleDate.getFullYear() === now.getFullYear();
      case 'all':
        return true;
      default:
        return true;
    }
  });

  // Summary
  const totalRevenue = filtered.reduce((s, sale) => s + Number(sale.total), 0);
  const totalUnits = filtered.reduce((s, sale) => s + Number(sale.quantity), 0);
  document.getElementById('reportCount').textContent = filtered.length;
  document.getElementById('reportRevenue').textContent = formatCurrency(totalRevenue);
  document.getElementById('reportUnits').textContent = totalUnits;

  // Table
  const tbody = document.getElementById('salesTableBody');
  const desc = [...filtered].reverse();

  if (desc.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" class="empty-cell">No sales in this period.</td></tr>';
    return;
  }

  tbody.innerHTML = desc.map((s, i) => `
    <tr>
      <td style="color:var(--text-muted)">${i + 1}</td>
      <td>
        <div style="font-weight:600">${escHtml(s.customerName)}</div>
      </td>
      <td style="color:var(--text-secondary)">${escHtml(s.mobile)}</td>
      <td>${escHtml(s.productName)}</td>
      <td style="text-align:center">${s.quantity}</td>
      <td>${formatCurrency(s.unitPrice)}</td>
      <td style="color:var(--green-accent);font-weight:600">${formatCurrency(s.total)}</td>
      <td style="color:var(--text-muted);font-size:12px">${formatDate(s.date)}</td>
    </tr>
  `).join('');
}

// ======================== XSS PROTECTION ========================
function escHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// ======================== INIT ========================
document.addEventListener('DOMContentLoaded', () => {
  // Set sidebar date
  const now = new Date();
  document.getElementById('sidebarDate').textContent =
    now.toLocaleDateString('en-PK', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  // Nav click handlers
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', e => {
      e.preventDefault();
      navigateTo(item.dataset.page);
    });
  });

  // "View all" link on dashboard
  document.querySelectorAll('.view-all').forEach(link => {
    link.addEventListener('click', e => {
      e.preventDefault();
      navigateTo(link.dataset.page);
    });
  });

  // Filter buttons
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => refreshSalesReport(btn.dataset.filter));
  });

  // Initial load
  refreshDashboard();
});
