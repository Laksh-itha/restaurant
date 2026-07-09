// public/js/app.js — Customer Order Interface

const API = 'http://localhost:3000/api';
let menuItems   = [];
let cart        = {};        // { menu_item_id: quantity }
let activeTab   = 'All';

// ─── INIT ─────────────────────────────────────────────────────────────────────
async function init() {
  const res  = await fetch(`${API}/menu`);
  const json = await res.json();
  menuItems  = json.data;
  buildTabs();
  renderMenu('All');
}

// ─── TABS ─────────────────────────────────────────────────────────────────────
function buildTabs() {
  const categories = ['All', ...new Set(menuItems.map(i => i.category))];
  const container  = document.getElementById('tabs');
  container.innerHTML = '';
  categories.forEach(cat => {
    const btn = document.createElement('button');
    btn.className  = 'tab' + (cat === activeTab ? ' active' : '');
    btn.textContent = cat;
    btn.onclick = () => { activeTab = cat; buildTabs(); renderMenu(cat); };
    container.appendChild(btn);
  });
}

// ─── MENU RENDER ──────────────────────────────────────────────────────────────
function renderMenu(category) {
  const grid  = document.getElementById('menu-grid');
  const items = category === 'All' ? menuItems : menuItems.filter(i => i.category === category);
  grid.innerHTML = '';

  items.forEach(item => {
    const qty  = cart[item.id] || 0;
    const card = document.createElement('div');
    card.className = 'menu-card';
    card.id = `card-${item.id}`;
    card.innerHTML = `
      <div class="item-category">${item.category}</div>
      <div class="item-name">${item.name}</div>
      <div class="item-desc">${item.description || ''}</div>
      <div class="item-footer">
        <div class="item-price">₹${item.price}</div>
        ${qty === 0
          ? `<button class="add-btn" onclick="addToCart(${item.id})">+ Add</button>`
          : `<div class="qty-control">
               <button onclick="changeQty(${item.id},-1)">−</button>
               <span class="qty-display" id="qty-${item.id}">${qty}</span>
               <button onclick="changeQty(${item.id},1)">+</button>
             </div>`
        }
      </div>`;
    grid.appendChild(card);
  });
}

// ─── CART LOGIC ───────────────────────────────────────────────────────────────
function addToCart(id) {
  cart[id] = 1;
  updateCartUI();
  renderMenu(activeTab);
}

function changeQty(id, delta) {
  cart[id] = (cart[id] || 0) + delta;
  if (cart[id] <= 0) delete cart[id];
  updateCartUI();

  // Re-render only the affected card footer in place for performance
  const item = menuItems.find(i => i.id === id);
  const footer = document.querySelector(`#card-${id} .item-footer`);
  if (!footer) return;
  const qty = cart[id] || 0;
  footer.innerHTML = `
    <div class="item-price">₹${item.price}</div>
    ${qty === 0
      ? `<button class="add-btn" onclick="addToCart(${id})">+ Add</button>`
      : `<div class="qty-control">
           <button onclick="changeQty(${id},-1)">−</button>
           <span class="qty-display" id="qty-${id}">${qty}</span>
           <button onclick="changeQty(${id},1)">+</button>
         </div>`
    }`;
}

function updateCartUI() {
  const total     = cartTotal();
  const itemCount = Object.values(cart).reduce((a, b) => a + b, 0);
  document.getElementById('cart-count').textContent  = itemCount;
  document.getElementById('cart-total').textContent  = `₹${total.toFixed(2)}`;
  renderCartItems();
}

function cartTotal() {
  return Object.entries(cart).reduce((sum, [id, qty]) => {
    const item = menuItems.find(i => i.id === parseInt(id));
    return sum + (item ? item.price * qty : 0);
  }, 0);
}

function renderCartItems() {
  const container = document.getElementById('cart-items');
  const entries   = Object.entries(cart);

  if (entries.length === 0) {
    container.innerHTML = '<p class="empty-cart">Your cart is empty.</p>';
    document.getElementById('place-order-btn').disabled = true;
    return;
  }
  document.getElementById('place-order-btn').disabled = false;
  container.innerHTML = '';

  entries.forEach(([id, qty]) => {
    const item    = menuItems.find(i => i.id === parseInt(id));
    if (!item) return;
    const subtotal = (item.price * qty).toFixed(2);
    const div = document.createElement('div');
    div.className = 'cart-item';
    div.innerHTML = `
      <div class="cart-item-info">
        <div class="cart-item-name">${item.name}</div>
        <div class="cart-item-meta">₹${item.price} × ${qty}</div>
      </div>
      <div class="cart-item-sub">₹${subtotal}</div>`;
    container.appendChild(div);
  });
}

// ─── CART PANEL ───────────────────────────────────────────────────────────────
function openCart()  {
  document.getElementById('cart-overlay').classList.add('open');
  document.getElementById('cart-panel').classList.add('open');
  renderCartItems();
}
function closeCart() {
  document.getElementById('cart-overlay').classList.remove('open');
  document.getElementById('cart-panel').classList.remove('open');
}

// ─── PLACE ORDER ──────────────────────────────────────────────────────────────
async function placeOrder() {
  const tableNumber = parseInt(document.getElementById('table-number').value);
  if (!tableNumber || tableNumber < 1) { showToast('Please enter a valid table number!', true); return; }
  if (Object.keys(cart).length === 0)  { showToast('Cart is empty!', true); return; }

  const items = Object.entries(cart).map(([id, qty]) => ({
    menu_item_id: parseInt(id),
    quantity: qty
  }));

  document.getElementById('place-order-btn').disabled = true;
  document.getElementById('place-order-btn').textContent = 'Placing…';

  try {
    const res  = await fetch(`${API}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ table_number: tableNumber, items })
    });
    const json = await res.json();

    if (json.success) {
      showToast(`✓ ${json.message}`);
      cart = {};
      updateCartUI();
      closeCart();
    } else {
      showToast(json.error || 'Order failed.', true);
    }
  } catch (err) {
    showToast('Server error. Is the backend running?', true);
  }

  document.getElementById('place-order-btn').disabled = false;
  document.getElementById('place-order-btn').textContent = 'Place Order';
}

// ─── TOAST ────────────────────────────────────────────────────────────────────
function showToast(msg, isError = false) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className   = 'show' + (isError ? ' error' : '');
  setTimeout(() => { t.className = ''; }, 3200);
}

// ─── START ────────────────────────────────────────────────────────────────────
init();
