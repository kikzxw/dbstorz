-- DB STORE / Gestion de projets / MySQL

CREATE TABLE projets (
  id INTEGER AUTO_INCREMENT PRIMARY KEY,
  nom TEXT NOT NULL
);

CREATE TABLE phases (
  id INTEGER AUTO_INCREMENT PRIMARY KEY,
  projets_id INTEGER NOT NULL,
  nom TEXT NOT NULL,
  FOREIGN KEY (projets_id) REFERENCES projets(id)
);

CREATE TABLE taches (
  id INTEGER AUTO_INCREMENT PRIMARY KEY,
  phases_id INTEGER NOT NULL,
  titre TEXT NOT NULL,
  statut TEXT NOT NULL,
  FOREIGN KEY (phases_id) REFERENCES phases(id)
);

CREATE TABLE etiquettes (
  id INTEGER AUTO_INCREMENT PRIMARY KEY,
  nom TEXT NOT NULL
);

CREATE TABLE classement (
  id INTEGER AUTO_INCREMENT PRIMARY KEY,
  taches_id INTEGER NOT NULL,
  etiquettes_id INTEGER NOT NULL,
  FOREIGN KEY (taches_id) REFERENCES taches(id),
  FOREIGN KEY (etiquettes_id) REFERENCES etiquettes(id)
);
