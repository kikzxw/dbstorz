-- DB STORE / Recettes / MySQL

CREATE TABLE recettes (
  id INTEGER AUTO_INCREMENT PRIMARY KEY,
  titre TEXT NOT NULL,
  instructions TEXT NOT NULL
);

CREATE TABLE ingredients (
  id INTEGER AUTO_INCREMENT PRIMARY KEY,
  nom TEXT NOT NULL
);

CREATE TABLE composition (
  id INTEGER AUTO_INCREMENT PRIMARY KEY,
  recettes_id INTEGER NOT NULL,
  ingredients_id INTEGER NOT NULL,
  quantite INTEGER NOT NULL,
  unite TEXT NOT NULL,
  FOREIGN KEY (recettes_id) REFERENCES recettes(id),
  FOREIGN KEY (ingredients_id) REFERENCES ingredients(id)
);
