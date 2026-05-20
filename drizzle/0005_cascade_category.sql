-- Custom migration: Add CASCADE delete for products when category is deleted
-- When a category is deleted, all its products are also deleted

PRAGMA foreign_keys=off;

-- SQLite doesn't support ALTER TABLE to change FK constraints,
-- so we recreate the products table with CASCADE

CREATE TABLE products_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  base_price REAL NOT NULL,
  stock INTEGER NOT NULL DEFAULT 0,
  image_uri TEXT,
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  is_customizable INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  allergens TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT INTO products_new SELECT * FROM products;

DROP TABLE products;

ALTER TABLE products_new RENAME TO products;

PRAGMA foreign_keys=on;
