-- ============================================================
-- Dish-Dash Database Schema (SQLite)
-- Follows 3NF normalization
-- ============================================================

-- Menu Items Table
CREATE TABLE IF NOT EXISTS menu_items (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  name      TEXT    NOT NULL,
  category  TEXT    NOT NULL,
  price     REAL    NOT NULL,
  available INTEGER NOT NULL DEFAULT 1
);

-- Orders Table (parent)
CREATE TABLE IF NOT EXISTS orders (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  table_number INTEGER NOT NULL,
  status       TEXT    NOT NULL DEFAULT 'pending',  -- pending | completed | cancelled
  total_amount REAL    NOT NULL DEFAULT 0.00,
  created_at   TEXT    NOT NULL DEFAULT (datetime('now','localtime'))
);

-- Order Details Table (child, linked via FK)
CREATE TABLE IF NOT EXISTS order_details (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id    INTEGER NOT NULL,
  menu_item_id INTEGER NOT NULL,
  quantity    INTEGER NOT NULL,
  unit_price  REAL    NOT NULL,
  subtotal    REAL    NOT NULL DEFAULT 0.00,
  FOREIGN KEY (order_id)     REFERENCES orders(id)      ON DELETE CASCADE,
  FOREIGN KEY (menu_item_id) REFERENCES menu_items(id)
);

-- ============================================================
-- TRIGGER: Auto-compute subtotal and update parent order total
-- ============================================================
CREATE TRIGGER IF NOT EXISTS trg_after_insert_order_detail
AFTER INSERT ON order_details
BEGIN
  -- Update subtotal on the inserted row
  UPDATE order_details
    SET subtotal = NEW.quantity * NEW.unit_price
  WHERE id = NEW.id;

  -- Recompute and push total_amount to parent orders row
  UPDATE orders
    SET total_amount = (
      SELECT COALESCE(SUM(quantity * unit_price), 0)
      FROM order_details
      WHERE order_id = NEW.order_id
    )
  WHERE id = NEW.order_id;
END;

-- ============================================================
-- Seed menu data
-- ============================================================
INSERT OR IGNORE INTO menu_items (id, name, category, price) VALUES
  (1, 'Butter Chicken',      'Main Course', 320),
  (2, 'Paneer Tikka',        'Starter',     220),
  (3, 'Garlic Naan',         'Bread',        60),
  (4, 'Mango Lassi',         'Beverage',     80),
  (5, 'Veg Biryani',         'Main Course', 280),
  (6, 'Samosa (2 pcs)',      'Starter',      80),
  (7, 'Masala Dosa',         'Main Course', 160),
  (8, 'Gulab Jamun',         'Dessert',      90),
  (9, 'Cold Coffee',         'Beverage',    120),
  (10,'Dal Makhani',         'Main Course', 240);
