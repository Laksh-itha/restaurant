// database/init.js — Creates and seeds the SQLite database using sql.js
// sql.js is pure JavaScript — no native compilation needed on any platform.

const initSqlJs = require('sql.js');
const path      = require('path');
const fs        = require('fs');

const DB_PATH = path.join(__dirname, 'Dish-Dash.sqlite');

let _db = null; // in-memory sql.js DB object

// Load existing DB from disk, or create fresh
function loadFromDisk(SQL) {
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    return new SQL.Database(fileBuffer);
  }
  return new SQL.Database(); // brand new empty DB
}

// Persist the in-memory DB back to the .sqlite file on disk
function saveToDisk(db) {
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

// Helper: run a query that returns rows
function query(db, sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

// Helper: run an INSERT/UPDATE/DELETE
function run(db, sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.run(params);
  stmt.free();
}

async function initDatabase() {
  const SQL = await initSqlJs();
  const db  = loadFromDisk(SQL);

  // ─── SCHEMA ────────────────────────────────────────────────────────────────
  db.run(`
    CREATE TABLE IF NOT EXISTS menu_items (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      name        TEXT    NOT NULL,
      category    TEXT    NOT NULL,
      price       REAL    NOT NULL,
      description TEXT,
      available   INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS orders (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      table_number INTEGER NOT NULL,
      status       TEXT    NOT NULL DEFAULT 'pending',
      total_amount REAL    NOT NULL DEFAULT 0,
      created_at   TEXT    NOT NULL DEFAULT (datetime('now','localtime')),
      updated_at   TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS order_details (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id     INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      menu_item_id INTEGER NOT NULL REFERENCES menu_items(id),
      quantity     INTEGER NOT NULL,
      unit_price   REAL    NOT NULL,
      subtotal     REAL    NOT NULL DEFAULT 0
    );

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
            ),
            updated_at = datetime('now','localtime')
        WHERE id = NEW.order_id;
    END;

    CREATE TRIGGER IF NOT EXISTS trg_after_update_order_detail
    AFTER UPDATE ON order_details
    BEGIN
      UPDATE orders
        SET total_amount = (
              SELECT COALESCE(SUM(quantity * unit_price), 0)
              FROM order_details WHERE order_id = NEW.order_id
            ),
            updated_at = datetime('now','localtime')
        WHERE id = NEW.order_id;
    END;

    CREATE TRIGGER IF NOT EXISTS trg_after_delete_order_detail
    AFTER DELETE ON order_details
    BEGIN
      UPDATE orders
        SET total_amount = (
              SELECT COALESCE(SUM(quantity * unit_price), 0)
              FROM order_details WHERE order_id = OLD.order_id
            ),
            updated_at = datetime('now','localtime')
        WHERE id = OLD.order_id;
    END;
  `);

  // ─── SEED ──────────────────────────────────────────────────────────────────
  const countResult = query(db, 'SELECT COUNT(*) as cnt FROM menu_items');
  if (countResult[0].cnt === 0) {
    const menuItems = [
      ['Garlic Bread','Starters',79,'Toasted with herb butter'],
      ['Veg Spring Rolls','Starters',129,'Crispy rolls with dipping sauce'],
      ['Paneer Tikka','Starters',199,'Marinated cottage cheese, tandoor-grilled'],
      ['Chicken Wings','Starters',229,'Spicy buffalo sauce, 6 pieces'],
      ['Dal Makhani','Main',179,'Slow-cooked black lentils, cream, butter'],
      ['Butter Chicken','Main',249,'Tender chicken in rich tomato gravy'],
      ['Paneer Butter Masala','Main',229,'Cottage cheese in buttery tomato sauce'],
      ['Veg Biryani','Main',199,'Fragrant basmati rice with mixed vegetables'],
      ['Chicken Biryani','Main',269,'Dum-cooked biryani, raita included'],
      ['Grilled Fish Curry','Main',299,'Coastal spices, coconut base'],
      ['Butter Naan','Breads',39,'Leavened flatbread from tandoor'],
      ['Roti (2 pcs)','Breads',29,'Whole wheat flatbread'],
      ['Paratha','Breads',49,'Layered flatbread with ghee'],
      ['Gulab Jamun','Desserts',89,'Soft dumplings in sugar syrup, 2 pieces'],
      ['Kulfi','Desserts',99,'Traditional Indian ice cream — pistachio'],
      ['Brownie + Ice Cream','Desserts',139,'Warm chocolate brownie, vanilla scoop'],
      ['Mango Lassi','Drinks',79,'Thick yoghurt-based mango drink'],
      ['Masala Chai','Drinks',49,'Spiced Indian tea'],
      ['Cold Coffee','Drinks',99,'Blended with ice cream'],
      ['Fresh Lime Soda','Drinks',59,'Sweet or salted'],
    ];
    for (const [name,category,price,description] of menuItems) {
      run(db,
        'INSERT INTO menu_items (name,category,price,description) VALUES (?,?,?,?)',
        [name,category,price,description]
      );
    }
    console.log(`[DB] Seeded ${menuItems.length} menu items.`);
  }

  saveToDisk(db);
  console.log('[DB] Database initialised at:', DB_PATH);
  _db = db;
  return { db, query, run, saveToDisk, SQL };
}

module.exports = { initDatabase, DB_PATH, getDb: () => _db };
