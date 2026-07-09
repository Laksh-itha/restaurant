// ============================================================
// Dish-Dash — server.js
// Express + sql.js (pure-JS SQLite, persists to disk)
// ============================================================

const express  = require('express');
const path     = require('path');
const fs       = require('fs');
const initSqlJs = require('sql.js');

const app  = express();
const PORT = 3000;

const DB_PATH = path.join(__dirname, 'database', 'Dish-Dash.sqlite');

// ── Boot DB ──────────────────────────────────────────────────
let db;

function saveDb() {
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

async function initDb() {
  const SQL = await initSqlJs();

  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
    console.log('✅  Loaded existing database from disk.');
  } else {
    db = new SQL.Database();
    console.log('✅  Created new database.');
  }

  // Schema — idempotent CREATE IF NOT EXISTS
  db.run(`
    CREATE TABLE IF NOT EXISTS menu_items (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      name      TEXT    NOT NULL,
      category  TEXT    NOT NULL,
      price     REAL    NOT NULL,
      available INTEGER NOT NULL DEFAULT 1
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS orders (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      table_number INTEGER NOT NULL,
      status       TEXT    NOT NULL DEFAULT 'pending',
      total_amount REAL    NOT NULL DEFAULT 0.00,
      created_at   TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS order_details (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id     INTEGER NOT NULL,
      menu_item_id INTEGER NOT NULL,
      quantity     INTEGER NOT NULL,
      unit_price   REAL    NOT NULL,
      subtotal     REAL    NOT NULL DEFAULT 0.00,
      FOREIGN KEY (order_id)      REFERENCES orders(id),
      FOREIGN KEY (menu_item_id)  REFERENCES menu_items(id)
    );
  `);

  // Trigger: auto-compute subtotals and update parent total
  db.run(`
    CREATE TRIGGER IF NOT EXISTS trg_after_insert_order_detail
    AFTER INSERT ON order_details
    BEGIN
      UPDATE order_details
        SET subtotal = NEW.quantity * NEW.unit_price
      WHERE id = NEW.id;

      UPDATE orders
        SET total_amount = (
          SELECT COALESCE(SUM(quantity * unit_price), 0)
          FROM order_details
          WHERE order_id = NEW.order_id
        )
      WHERE id = NEW.order_id;
    END;
  `);

  // Seed menu data only if empty
  const count = db.exec('SELECT COUNT(*) as c FROM menu_items')[0]?.values[0][0];
  if (!count || count === 0) {
    db.run(`INSERT INTO menu_items (name, category, price) VALUES
      ('Butter Chicken',   'Main Course', 320),
      ('Paneer Tikka',     'Starter',     220),
      ('Garlic Naan',      'Bread',        60),
      ('Mango Lassi',      'Beverage',     80),
      ('Veg Biryani',      'Main Course', 280),
      ('Samosa (2 pcs)',   'Starter',      80),
      ('Masala Dosa',      'Main Course', 160),
      ('Gulab Jamun',      'Dessert',      90),
      ('Cold Coffee',      'Beverage',    120),
      ('Dal Makhani',      'Main Course', 240);
    `);
    console.log('✅  Menu seeded with 10 items.');
  }

  saveDb();
}

// ── Helpers ──────────────────────────────────────────────────
function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

function queryOne(sql, params = []) {
  return queryAll(sql, params)[0] || null;
}

function run(sql, params = []) {
  db.run(sql, params);
  saveDb();
  return db.exec('SELECT last_insert_rowid() as id')[0]?.values[0][0];
}

// ── Middleware ───────────────────────────────────────────────
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ── Routes ───────────────────────────────────────────────────

// GET /api/menu
app.get('/api/menu', (req, res) => {
  res.json(queryAll('SELECT * FROM menu_items WHERE available = 1'));
});

// POST /api/orders  (transaction = try/catch + single saveDb at end)
app.post('/api/orders', (req, res) => {
  const { table_number, items } = req.body;
  if (!table_number || !items || items.length === 0)
    return res.status(400).json({ error: 'table_number and items are required.' });

  try {
    // BEGIN
    db.run('BEGIN TRANSACTION');

    db.run('INSERT INTO orders (table_number, status) VALUES (?, ?)', [table_number, 'pending']);
    const orderId = db.exec('SELECT last_insert_rowid() as id')[0].values[0][0];

    for (const item of items) {
      const menuItem = queryOne('SELECT price FROM menu_items WHERE id = ?', [item.id]);
      if (!menuItem) throw new Error('Menu item ' + item.id + ' not found');
      db.run(
        'INSERT INTO order_details (order_id, menu_item_id, quantity, unit_price) VALUES (?, ?, ?, ?)',
        [orderId, item.id, item.quantity, menuItem.price]
      );
    }

    // COMMIT
    db.run('COMMIT');
    saveDb();

    const order = queryOne('SELECT * FROM orders WHERE id = ?', [orderId]);
    res.status(201).json({ success: true, order });

  } catch (err) {
    db.run('ROLLBACK');
    res.status(500).json({ error: err.message });
  }
});

// GET /api/orders
app.get('/api/orders', (req, res) => {
  const orders = queryAll(`
    SELECT o.id, o.table_number, o.status, o.total_amount, o.created_at,
           COUNT(d.id) AS item_count
    FROM orders o
    LEFT JOIN order_details d ON o.id = d.order_id
    GROUP BY o.id
    ORDER BY o.created_at DESC
  `);
  res.json(orders);
});

// GET /api/orders/:id
app.get('/api/orders/:id', (req, res) => {
  const order = queryOne('SELECT * FROM orders WHERE id = ?', [req.params.id]);
  if (!order) return res.status(404).json({ error: 'Order not found' });

  const details = queryAll(`
    SELECT d.*, m.name AS item_name, m.category
    FROM order_details d
    JOIN menu_items m ON m.id = d.menu_item_id
    WHERE d.order_id = ?
  `, [req.params.id]);

  res.json({ ...order, details });
});

// PATCH /api/orders/:id/complete
app.patch('/api/orders/:id/complete', (req, res) => {
  const before = queryOne('SELECT id FROM orders WHERE id = ? AND status = ?', [req.params.id, 'pending']);
  if (!before) return res.status(400).json({ error: 'Order not found or already completed.' });
  run("UPDATE orders SET status = 'completed' WHERE id = ?", [req.params.id]);
  res.json({ success: true });
});

// GET /api/report/daily
app.get('/api/report/daily', (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const report = queryOne(`
    SELECT COUNT(*) AS total_orders,
           COALESCE(SUM(total_amount), 0) AS total_revenue,
           ? AS report_date
    FROM orders
    WHERE status = 'completed' AND DATE(created_at) = ?
  `, [today, today]);
  res.json(report);
});

// ── Start ────────────────────────────────────────────────────
initDb().then(() => {
  app.listen(PORT, () => {
    console.log('');
    console.log('  Dish-Dash is running!');
    console.log('  Customer page  -->  http://localhost:' + PORT + '/index.html');
    console.log('  Admin dashboard-->  http://localhost:' + PORT + '/admin.html');
    console.log('');
  });
}).catch(err => {
  console.error('Failed to start:', err);
  process.exit(1);
});
