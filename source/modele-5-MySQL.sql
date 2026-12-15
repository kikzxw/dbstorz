-- DB STORE / Boutique / MySQL

CREATE TABLE collections (
  id INTEGER AUTO_INCREMENT PRIMARY KEY,
  nom TEXT NOT NULL
);

CREATE TABLE articles (
  id INTEGER AUTO_INCREMENT PRIMARY KEY,
  collections_id INTEGER NOT NULL,
  nom TEXT NOT NULL,
  prix_centimes INTEGER NOT NULL,
  FOREIGN KEY (collections_id) REFERENCES collections(id)
);

CREATE TABLE variantes (
  id INTEGER AUTO_INCREMENT PRIMARY KEY,
  articles_id INTEGER NOT NULL,
  reference TEXT NOT NULL,
  FOREIGN KEY (articles_id) REFERENCES articles(id)
);

CREATE TABLE commandes (
  id INTEGER AUTO_INCREMENT PRIMARY KEY,
  statut TEXT NOT NULL
);

CREATE TABLE lignes (
  id INTEGER AUTO_INCREMENT PRIMARY KEY,
  commandes_id INTEGER NOT NULL,
  variantes_id INTEGER NOT NULL,
  quantite INTEGER NOT NULL,
  FOREIGN KEY (commandes_id) REFERENCES commandes(id),
  FOREIGN KEY (variantes_id) REFERENCES variantes(id)
);
