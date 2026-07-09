# 🍽️ Dish-Dash — Dish-Dash Order Management System
### Complete Setup & Presentation Guide (VS Code)

---

## 📁 Project Structure

```
Dish-Dash_dbms/
├── server.js                  ← Node.js + Express backend API
├── package.json               ← Project dependencies
├── database/
│   ├── init.js                ← Schema creation, triggers, seed data
│   ├── Dish-Dash.sqlite      ← Auto-generated SQLite database file
│   └── routines.sql           ← MySQL Stored Procedures & Cursors (for evaluation)
└── public/
    ├── index.html             ← Customer ordering interface
    ├── admin.html             ← Admin dashboard
    └── js/
        ├── app.js             ← Customer page logic
        └── admin.js           ← Dashboard logic
```

---

## ✅ Step-by-Step Setup in VS Code

### Step 1 — Prerequisites

Make sure you have **Node.js** installed.  
Check by opening a terminal and running:
```bash
node -v
npm -v
```
If not installed → download from [nodejs.org](https://nodejs.org) (LTS version).

---

### Step 2 — Open the Project in VS Code

1. Open VS Code
2. Go to **File → Open Folder**
3. Select the `Dish-Dash_dbms` folder
4. Open the integrated terminal: **Terminal → New Terminal** (or `` Ctrl+` ``)

---

### Step 3 — Install Dependencies

In the VS Code terminal, run:
```bash
npm install
```

This installs:
- **express** — web server framework
- **cors** — Cross-Origin Resource Sharing middleware
- **sql.js** — pure-JavaScript SQLite engine (no native compilation needed)

> ✅ `sql.js` is 100% JavaScript — it works on Windows, macOS, and Linux without any build tools.

---

### Step 4 — Start the Backend Server

```bash
node server.js
```

You should see:
```
[DB] Seeded 20 menu items.
[DB] Database initialised at: .../database/Dish-Dash.sqlite

🍽️  Dish-Dash running at  http://localhost:3000/index.html
📊  Admin dashboard at     http://localhost:3000/admin.html
🔌  API base:              http://localhost:3000/api
```

> ⚠️ **Keep this terminal open.** Closing it stops the server.

---

### Step 5 — Open the Application

Open your browser and visit:

| Page | URL |
|------|-----|
| 🛒 Customer Order Page | http://localhost:3000/index.html |
| 📊 Admin Dashboard | http://localhost:3000/admin.html |

---

### Step 6 — Verify Database Persistence (for Evaluation)

1. Download **DB Browser for SQLite** from [sqlitebrowser.org](https://sqlitebrowser.org)
2. Open DB Browser → click **"Open Database"**
3. Navigate to your project → `database/` → select `Dish-Dash.sqlite`
4. Click the **"Browse Data"** tab
5. Use the table dropdown to view: `menu_items`, `orders`, `order_details`
6. Place a test order on http://localhost:3000/index.html
7. Click **"Refresh"** in DB Browser — you will see the new row appear instantly ✅

---

## 🧪 How to Test Each Feature

### Place a Customer Order
1. Open http://localhost:3000/index.html
2. Set table number (e.g. Table 5)
3. Browse categories using the tabs
4. Click **"+ Add"** on any items
5. Click the **🛒 Cart** button
6. Click **"Place Order"**
7. ✅ Toast notification confirms success

### View the Admin Dashboard
1. Open http://localhost:3000/admin.html
2. See live KPIs: revenue, order count, average value, pending orders
3. Click any **Order #** to see full line-item breakdown
4. Change status (Pending → Preparing → Completed) via the dropdown
5. Dashboard auto-refreshes every 10 seconds

---

## 🎓 Technical Defense Guide

### Phase 1: System Architecture Introduction

> *"Good morning evaluators. Welcome to Dish-Dash — our Dish-Dash Order Management System. The architecture uses an HTML5 front-end, an asynchronous Node.js + Express API layer, and an embedded serverless SQLite database engine via sql.js for storage persistence."*

**Demonstrate:**
- Place a live order on the customer page
- Show the admin dashboard reflecting the new order
- Switch to DB Browser and show the raw database records

---

### Phase 2: Technical Questions Defense

#### 1. Relational Normalization (3NF)

> *"The schema follows Third Normal Form. Instead of one wide table, we separate concerns:*
> - `menu_items` — the item catalogue (name, price, category)
> - `orders` — global order metadata (table, status, timestamp, total)
> - `order_details` — individual line items linked via Foreign Key to orders*
>
> *This eliminates update anomalies — if a price changes, we update one row in menu_items, not every order."*

**Show:** Open `database/init.js` — point to the three `CREATE TABLE` statements and the `REFERENCES` keywords.

---

#### 2. ACID Transactions

> *"Every checkout is wrapped in `BEGIN TRANSACTION` / `COMMIT`. If the server crashes mid-order, SQLite automatically rolls back. This guarantees Atomicity — an order either saves completely, or not at all. No partial orders, no orphan rows."*

**Show:** In `server.js`, point to:
```javascript
db.run('BEGIN TRANSACTION');
// ... insert order + all details ...
db.run('COMMIT');
```
And the `ROLLBACK` in the catch block.

---

#### 3. Automated Triggers

> *"We offloaded computation into the database engine using triggers. When a row is inserted into `order_details`, an `AFTER INSERT` trigger automatically computes the subtotal (quantity × price) and updates the parent `orders.total_amount`. The application never manually calculates totals — the database guarantees consistency."*

**Show:** In `database/init.js`, point to `trg_after_insert_order_detail`.

---

#### 4. Stored Procedures & Cursors (MySQL fallback)

> *"Because SQLite omits Stored Procedures and Cursors, we documented enterprise equivalents in `database/routines.sql` for our MySQL environment."*

**Open `database/routines.sql` in VS Code and show:**
- `CompleteOrder` — a stored procedure that wraps a multi-step transaction
- `GenerateDailyReport` — declares a `CURSOR`, opens it, iterates row-by-row with `FETCH`, accumulates totals, then closes the cursor

---

## 🔌 API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/menu` | All available menu items |
| POST | `/api/orders` | Place a new order |
| GET | `/api/orders` | All orders (newest first) |
| GET | `/api/orders/:id` | Single order with line items |
| PATCH | `/api/orders/:id/status` | Update order status |
| GET | `/api/dashboard` | Today's KPIs + top items |

**Example — Place Order:**
```json
POST /api/orders
{
  "table_number": 5,
  "items": [
    { "menu_item_id": 1, "quantity": 2 },
    { "menu_item_id": 11, "quantity": 3 }
  ]
}
```

---

## ❓ Troubleshooting

| Problem | Fix |
|---------|-----|
| `node: command not found` | Install Node.js from nodejs.org |
| `Cannot find module 'express'` | Run `npm install` in the project folder |
| `EADDRINUSE: address already in use` | Another process is on port 3000. Run `npx kill-port 3000` then retry |
| DB Browser shows old data | Click the **Refresh** button inside DB Browser |
| Page shows blank / errors | Check the terminal — make sure `node server.js` is still running |

---

## 📌 Quick Evaluation Checklist

- [ ] `npm install` completes without errors
- [ ] `node server.js` shows the startup message
- [ ] Customer page loads and menu appears
- [ ] Order placed successfully (toast appears)
- [ ] Admin dashboard shows the new order
- [ ] DB Browser shows the row in `orders` and `order_details`
- [ ] Status update on dashboard works
- [ ] `database/routines.sql` open — can point to `CURSOR` and `PROCEDURE`
