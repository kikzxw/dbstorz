# DB STORZ sur Cloudflare Workers

Ce projet utilise un Worker, une base Cloudflare D1 et un espace Workers KV privé. Les paiements crypto sont suivis automatiquement sur la blockchain ; les fichiers ne sont livrés qu’après le nombre de confirmations requis. Les membres gardent leurs anciens téléchargements.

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

Le premier essai de connexion admin ou membre avec les secrets configurés initialise les tables manquantes à partir des migrations incluses. Tu peux aussi exécuter les migrations manuellement dans la console D1. Elles conservent les enregistrements existants. Les futures migrations devront être appliquées séparément.

Après une inscription sur le site hébergé, vérifie le nombre de membres dans la console D1 ou avec la commande suivante.

```bash
npx wrangler d1 execute DB --remote --command "SELECT COUNT(*) AS membres FROM members"
```

## 3. Stockage des produits

D1 stocke le catalogue et les sessions admin dans store_state. Les images et fichiers sont enregistrés via la liaison MEDIA dans Workers KV. Wrangler peut créer cette ressource au déploiement. R2 est inutile. Seules les images sont accessibles directement. Les fichiers de démonstration sont intégrés au Worker.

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

Dans Workers & Pages, crée un Worker depuis GitHub et autorise uniquement le dépôt dbstorz. Sélectionne main comme branche de production, la racine du dépôt comme dossier de travail et dbstorz comme nom. Choisis Node.js 24 ou 26 pour le build (variable NODE_VERSION si nécessaire). Utilise `npm run build` comme commande de compilation et `npx wrangler deploy` pour le déploiement. Désactive les builds de prévisualisation des autres branches pour éviter de partager les données de production. Vérifie les liaisons DB et MEDIA après le déploiement. Les comptes et l’administration restent bloqués tant que leurs secrets manquent.

## 6. Configurer les secrets du Worker

Dans Workers & Pages, ouvre dbstorz, puis Settings > Variables and Secrets. Ajoute deux valeurs distinctes de type Secret dans l’environnement de production du Worker. Ce sont des secrets d’exécution. Utilise un gestionnaire de mots de passe et garde une copie sûre.

- MEMBER_PEPPER doit contenir au moins 32 caractères aléatoires. Le changer sans migration empêche les comptes existants de se reconnecter.
- ADMIN_PASSWORD doit contenir de 20 à 128 caractères aléatoires. Ce code sert uniquement à l’activation initiale. Ouvre la page /activation, connecte-toi avec ton compte membre, vérifie le pseudo affiché et confirme avec ce code. La liaison est unique. Par la suite, connecte-toi avec ton compte membre puis clique sur Admin. Le code seul ne permet plus de se connecter.

Enregistre et déploie les changements. Alternative après création du Worker, saisir les valeurs aux invites privées de Wrangler.

```bash
npx wrangler secret put MEMBER_PEPPER
npx wrangler secret put ADMIN_PASSWORD
```

## 7. Vérifier la mise en ligne

1. Ouvre l’URL HTTPS du Worker en navigation privée. Le catalogue doit être visible.
2. Clique sur Ajouter au panier. La boutique doit demander une connexion. Crée un pseudo de 3 à 24 caractères avec un mot de passe unique de 12 à 128 caractères. Le produit doit rejoindre le panier.
3. Déconnecte-toi puis reconnecte-toi. Le panier est associé au compte. La session membre expire après sept jours. Le panneau admin a une session séparée d’une heure.
4. Dans Produits, utilise Retirer pour mettre une fiche hors ligne ou la supprimer. Vérifie sa disparition dans la boutique.
5. Contrôle les journaux Workers et les limites CPU du forfait pendant une inscription et une connexion. Un test local ne reproduit pas ces quotas. La récupération de mot de passe et la validation par e-mail ne sont pas incluses.

## Paiement par cryptomonnaie

La page `/paid` crée un devis à montant exact pour BTC, ETH (ETH natif sur Ethereum) ou LTC. Le taux EUR/crypto est récupéré auprès de CoinGecko, mis en cache et conservé avec le devis. Le client envoie le montant affiché à l’adresse de réception puis soumet le hash de transaction. Un cron Worker, exécuté toutes les deux minutes, vérifie le destinataire, le montant et les confirmations auprès des explorateurs Bitcoin/Litecoin et du RPC Ethereum. Les seuils sont de 2 confirmations BTC, 12 ETH et 6 LTC. La page de commande se rafraîchit automatiquement ; une vérification non résolue expire après 24 heures et invite à contacter le support. Les propriétaires peuvent aussi examiner les commandes dans Administration > Commandes. Ne configure jamais une clé privée ni une phrase de récupération sur le site.

Les nouveaux fichiers de commande sont fournis depuis Workers KV après confirmation du paiement. Les commandes historiques de démonstration restent marquées comme archives sans débit. La migration `0004_crypto_orders.sql` crée le stockage des commandes crypto ; elle est appliquée par Wrangler ou lors de l’initialisation D1.

La page affiche les trois adresses de réception et leurs QR codes hors ligne. Après modification d’une adresse dans `payments.mjs`, régénère les QR avec `python3 -m pip install -r requirements.txt` puis `python3 scripts/generate-crypto-qr.py`, avant de recompiler le Worker.

## Développement local

Crée un fichier .dev.vars ignoré par Git avec une ligne MEMBER_PEPPER= suivie d’une valeur aléatoire de test et une ligne ADMIN_PASSWORD= suivie d’une autre valeur. Ne reprends jamais les secrets de production. Exécute `npx wrangler d1 migrations apply DB --local` puis `npm run dev`. Modifie source/, server.mjs ou members.mjs et régénère le Worker avec `npm run build`.

## Documentation

- [Cloudflare D1](https://developers.cloudflare.com/d1/get-started/) et [migrations](https://developers.cloudflare.com/d1/reference/migrations/)
- [Limites de Workers KV](https://developers.cloudflare.com/kv/platform/limits/)
- [Dépôt GitHub existant en local](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github)
- [Intégration GitHub](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/) et [paramètres Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)
- [Secrets](https://developers.cloudflare.com/workers/configuration/secrets/) et [limites](https://developers.cloudflare.com/workers/platform/limits/)
