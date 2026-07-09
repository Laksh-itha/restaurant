// public/js/admin.js — Admin Dashboard Logic

const API = 'http://localhost:3000/api';
let refreshTimer;

// ─── INIT ─────────────────────────────────────────────────────────────────────
async function refreshAll() {
  await Promise.all([loadDashboard(), loadOrders()]);
}

async function loadDashboard() {
  try {
    const res  = await fetch(`${API}/dashboard`);
    const json = await res.json();
    const d    = json.data;

    document.getElementById('kpi-revenue').textContent = `₹${parseFloat(d.revenue_today).toFixed(0)}`;
    document.getElementById('kpi-orders').textContent  = d.total_orders_today;
    document.getElementById('kpi-avg').textContent     = `₹${parseFloat(d.avg_order_value).toFixed(0)}`;
    document.getElementById('kpi-pending').textContent = d.pending_orders;

    // Top items
    const container = document.getElementById('top-items');
    if (!d.top_items || d.top_items.length === 0) {
      container.innerHTML = '<p style="color:var(--muted);font-size:.85rem;">No orders yet today.</p>';
      return;
    }
    container.innerHTML = '';
    d.top_items.forEach(item => {
      const div = document.createElement('div');
      div.className = 'top-item';
      div.innerHTML = `
        <span class="top-item-name">${item.name}</span>
        <span class="top-item-sold">${item.total_sold} sold</span>`;
      container.appendChild(div);
    });
  } catch (err) {
    console.error('Dashboard load error:', err);
  }
}

async function loadOrders() {
  try {
    const filterVal = document.getElementById('filter-status').value;
    const res       = await fetch(`${API}/orders`);
    const json      = await res.json();
    let orders      = json.data;

    if (filterVal) orders = orders.filter(o => o.status === filterVal);

    const tbody = document.getElementById('orders-tbody');
    tbody.innerHTML = '';

    if (orders.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--muted);padding:30px;">No orders found.</td></tr>`;
      return;
    }

    orders.forEach(order => {
      const tr = document.createElement('tr');
      const time = new Date(order.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      tr.innerHTML = `
        <td style="color:var(--accent);font-weight:500;cursor:pointer" onclick="showOrderDetail(${order.id})">#${order.id}</td>
        <td>Table ${order.table_number}</td>
        <td>${order.item_count} item${order.item_count !== 1 ? 's' : ''}</td>
        <td style="color:var(--gold);font-weight:500">₹${parseFloat(order.total_amount).toFixed(2)}</td>
        <td style="color:var(--muted);font-size:.82rem">${time}</td>
        <td><span class="badge ${order.status}">${order.status}</span></td>
        <td>
          <select class="status-select" onchange="updateStatus(${order.id}, this.value)" data-current="${order.status}">
            <option value="pending"   ${order.status==='pending'   ? 'selected':''}>Pending</option>
            <option value="preparing" ${order.status==='preparing' ? 'selected':''}>Preparing</option>
            <option value="completed" ${order.status==='completed' ? 'selected':''}>Completed</option>
            <option value="cancelled" ${order.status==='cancelled' ? 'selected':''}>Cancelled</option>
          </select>
        </td>`;
      tbody.appendChild(tr);
    });
  } catch (err) {
    console.error('Orders load error:', err);
  }
}

// ─── UPDATE STATUS ────────────────────────────────────────────────────────────
async function updateStatus(orderId, newStatus) {
  try {
    const res  = await fetch(`${API}/orders/${orderId}/status`, {
      method:  'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ status: newStatus })
    });
    const json = await res.json();
    if (json.success) refreshAll();
  } catch (err) {
    console.error('Status update error:', err);
  }
}

// ─── ORDER DETAIL MODAL ───────────────────────────────────────────────────────
async function showOrderDetail(orderId) {
  try {
    const res  = await fetch(`${API}/orders/${orderId}`);
    const json = await res.json();
    const o    = json.data;

    document.getElementById('modal-title').textContent = `Order #${o.id} — Table ${o.table_number}`;

    let html = '';
    o.items.forEach(item => {
      html += `<div class="modal-item">
        <span>${item.item_name} × ${item.quantity}</span>
        <span style="color:var(--gold)">₹${parseFloat(item.subtotal).toFixed(2)}</span>
      </div>`;
    });
    html += `<div class="modal-total">
      <span>Total</span>
      <span>₹${parseFloat(o.total_amount).toFixed(2)}</span>
    </div>
    <div style="margin-top:12px;font-size:.78rem;color:var(--muted)">
      Status: <span class="badge ${o.status}">${o.status}</span> &nbsp;
      Placed: ${new Date(o.created_at).toLocaleString('en-IN')}
    </div>`;

    document.getElementById('modal-body').innerHTML = html;
    document.getElementById('modal-overlay').classList.add('open');
  } catch (err) {
    console.error('Order detail error:', err);
  }
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('open');
}

// ─── AUTO REFRESH ─────────────────────────────────────────────────────────────
function startAutoRefresh() {
  refreshTimer = setInterval(() => {
    refreshAll();
  }, 10000); // every 10 seconds
}

// ─── START ────────────────────────────────────────────────────────────────────
refreshAll();
startAutoRefresh();
