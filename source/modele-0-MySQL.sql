-- DB STORE / Inventaire / MySQL

CREATE TABLE categories (
  id INTEGER AUTO_INCREMENT PRIMARY KEY,
  nom TEXT NOT NULL
);

CREATE TABLE produits (
  id INTEGER AUTO_INCREMENT PRIMARY KEY,
  nom TEXT NOT NULL,
  reference TEXT NOT NULL,
  categories_id INTEGER NOT NULL,
  FOREIGN KEY (categories_id) REFERENCES categories(id)
);

CREATE TABLE entrepots (
  id INTEGER AUTO_INCREMENT PRIMARY KEY,
  nom TEXT NOT NULL
);

CREATE TABLE stocks (
  id INTEGER AUTO_INCREMENT PRIMARY KEY,
  produits_id INTEGER NOT NULL,
  entrepots_id INTEGER NOT NULL,
  quantite INTEGER NOT NULL,
  FOREIGN KEY (produits_id) REFERENCES produits(id),
  FOREIGN KEY (entrepots_id) REFERENCES entrepots(id)
);
