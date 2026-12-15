-- DB STORE / Recettes / SQLite
PRAGMA foreign_keys = ON;

CREATE TABLE recettes (
  id INTEGER PRIMARY KEY,
  titre TEXT NOT NULL,
  instructions TEXT NOT NULL
);

CREATE TABLE ingredients (
  id INTEGER PRIMARY KEY,
  nom TEXT NOT NULL
);

CREATE TABLE composition (
  id INTEGER PRIMARY KEY,
  recettes_id INTEGER NOT NULL,
  ingredients_id INTEGER NOT NULL,
  quantite INTEGER NOT NULL,
  unite TEXT NOT NULL,
  FOREIGN KEY (recettes_id) REFERENCES recettes(id),
  FOREIGN KEY (ingredients_id) REFERENCES ingredients(id)
);
