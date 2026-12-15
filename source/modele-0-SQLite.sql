-- DB STORE / Inventaire / SQLite
PRAGMA foreign_keys = ON;

CREATE TABLE categories (
  id INTEGER PRIMARY KEY,
  nom TEXT NOT NULL
);

CREATE TABLE produits (
  id INTEGER PRIMARY KEY,
  nom TEXT NOT NULL,
  reference TEXT NOT NULL,
  categories_id INTEGER NOT NULL,
  FOREIGN KEY (categories_id) REFERENCES categories(id)
);

CREATE TABLE entrepots (
  id INTEGER PRIMARY KEY,
  nom TEXT NOT NULL
);

CREATE TABLE stocks (
  id INTEGER PRIMARY KEY,
  produits_id INTEGER NOT NULL,
  entrepots_id INTEGER NOT NULL,
  quantite INTEGER NOT NULL,
  FOREIGN KEY (produits_id) REFERENCES produits(id),
  FOREIGN KEY (entrepots_id) REFERENCES entrepots(id)
);
