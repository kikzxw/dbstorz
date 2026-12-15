# DB STORZ sur Cloudflare Workers

Ce projet utilise un Worker, une base Cloudflare D1 et un bucket R2 privé. Les achats sont simulés. Les modèles fournis peuvent être téléchargés après la simulation par le membre concerné. Les fichiers ajoutés dans le panneau admin restent privés, même après une simulation. Ne promets pas de livraison payante.

## 1. Configurer le poste

Utilise Node.js 24 ou 26, npm et Git. Ouvre le terminal dans le projet.

```bash
cd dbstorz
npm ci
npm test
npm run check
npx wrangler login
npx wrangler whoami
```

Le test crée deux comptes fictifs dans un environnement temporaire. La commande check compile sans déployer. Vérifie le compte Cloudflare affiché avant les commandes distantes.

## 2. Base des membres

La liaison DB utilise le nom dbstore-members. Wrangler recherche cette base au déploiement et peut la créer si le compte et le jeton de déploiement le permettent. Laisse database_id absent pour ce mode automatique. Si ton compte exige une liaison explicite, crée la base dans D1 ou sélectionne la base existante, puis indique son UUID réel dans database_id. N’utilise pas l’identifiant du compte Cloudflare.

Le premier essai de connexion admin ou membre avec les secrets configurés initialise les tables manquantes à partir de migrations/0001_members.sql. Tu peux aussi exécuter cette migration manuellement dans la console D1. Elle conserve les enregistrements existants. Les futures migrations devront être appliquées séparément.

Après une inscription sur le site hébergé, vérifie le nombre de membres dans la console D1 ou avec la commande suivante.

```bash
npx wrangler d1 execute DB --remote --command "SELECT COUNT(*) AS membres FROM members"
```

## 3. Vérifier le stockage des produits

Active R2 dans le tableau de bord Cloudflare si nécessaire. Vérifie les conditions du compte avant d’activer un service facturé. Garde le bucket privé, sans URL publique. Si le bucket dbstore-files manque, crée-le avec cette commande.

```bash
npx wrangler r2 bucket create dbstore-files
```

Le nom du bucket doit correspondre à bucket_name et la liaison doit rester BUCKET. Le catalogue fourni est dans catalog.json. Les modifications de l’administration et les fichiers importés sont enregistrés dans R2. Un nouveau bucket ne récupère pas les données de l’ancienne boutique. Les comptes de démonstration de l’ancien navigateur doivent être recréés.

## 4. Mettre à jour la configuration

En cas de modification manuelle de wrangler.jsonc, vérifie les changements puis envoie la configuration sur GitHub.

```bash
git add wrangler.jsonc
git diff --cached --stat
git commit -m "Configurer D1"
git push origin main
```

Le dépôt est public. Garde les secrets dans Cloudflare. Ne publie pas de données personnelles, de clés, de fichiers de production ni de bases contenant des enregistrements. Les modèles fournis dans ce dépôt sont vides et accessibles dans le code source.

## 5. Relier GitHub à Cloudflare

Dans Workers & Pages, crée un Worker depuis GitHub et autorise uniquement le dépôt dbstorz. Sélectionne main comme branche de production, la racine du dépôt comme dossier de travail et dbstorz comme nom. Choisis Node.js 24 ou 26 pour le build (variable NODE_VERSION si nécessaire). Utilise `npm run build` comme commande de compilation et `npx wrangler deploy` pour le déploiement. Désactive les builds de prévisualisation des autres branches pour éviter de partager les données de production. Vérifie les liaisons DB et BUCKET après le déploiement. Les comptes et l’administration restent bloqués tant que leurs secrets manquent.

## 6. Configurer les secrets du Worker

Dans Workers & Pages, ouvre dbstorz, puis Settings > Variables and Secrets. Ajoute deux valeurs distinctes de type Secret dans l’environnement de production du Worker. Ce sont des secrets d’exécution. Utilise un gestionnaire de mots de passe et garde une copie sûre.

- MEMBER_PEPPER doit contenir au moins 32 caractères aléatoires. Le changer sans migration empêche les comptes existants de se reconnecter.
- ADMIN_PASSWORD doit contenir de 20 à 128 caractères aléatoires. Ce mot de passe ouvre le panneau Admin. Un compte membre ne donne aucun droit administrateur.

Enregistre et déploie les changements. Alternative après création du Worker, saisir les valeurs aux invites privées de Wrangler.

```bash
npx wrangler secret put MEMBER_PEPPER
npx wrangler secret put ADMIN_PASSWORD
```

## 7. Vérifier la mise en ligne

1. Ouvre l’URL HTTPS du Worker en navigation privée. Le catalogue doit être visible.
2. Clique sur Ajouter au panier. La boutique doit demander une connexion. Crée un pseudo de 3 à 24 caractères avec un mot de passe unique de 12 à 128 caractères. Le produit doit rejoindre le panier.
3. Déconnecte-toi puis reconnecte-toi. Le panier est associé au compte. La session membre expire après sept jours. Le panneau admin a une session séparée d’une heure.
4. Utilise un modèle fourni pour tester la commande simulée. La simulation ne transfère aucun fonds. Teste aussi un autre compte avec un panier vide.
5. Contrôle les journaux Workers et les limites CPU du forfait pendant une inscription et une connexion. Un test local ne reproduit pas ces quotas. La récupération de mot de passe et la validation par e-mail ne sont pas incluses.

## Développement local

Crée un fichier .dev.vars ignoré par Git avec une ligne MEMBER_PEPPER= suivie d’une valeur aléatoire de test et une ligne ADMIN_PASSWORD= suivie d’une autre valeur. Ne reprends jamais les secrets de production. Exécute `npx wrangler d1 migrations apply DB --local` puis `npm run dev`. Modifie source/, server.mjs ou members.mjs et régénère le Worker avec `npm run build`.

## Documentation

- [Cloudflare D1](https://developers.cloudflare.com/d1/get-started/) et [migrations](https://developers.cloudflare.com/d1/reference/migrations/)
- [Création du bucket R2](https://developers.cloudflare.com/r2/buckets/create-buckets/)
- [Dépôt GitHub existant en local](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github)
- [Intégration GitHub](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/) et [paramètres Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)
- [Secrets](https://developers.cloudflare.com/workers/configuration/secrets/) et [limites](https://developers.cloudflare.com/workers/platform/limits/)
