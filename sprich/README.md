# Sprich mit Deutschland 🇩🇪

Apprendre l'allemand **en discutant** avec des personnes allemandes incarnées par Claude (Anthropic).

Pas de cours, pas de listes : on rencontre Anna dans un café à Heidelberg, Jonas dans un bar à Hambourg ou Günter dans un train à Dresde, et on parle. Le personnage ne corrige jamais : il répond comme une vraie personne. L'apprentissage se fait en silence, en arrière-plan, et se retrouve **après** la conversation.

- 💬 **Conversations naturelles** avec 8 personnages (prénom, âge, ville, métier, histoire, goûts, façon de parler), dans 9 lieux, 4 niveaux (A1 → B2) modifiables en pleine discussion
- 🎲 **Rencontre aléatoire** : personne, ville, contexte et niveau tirés au sort
- 🇫🇷 **Traduction à la demande**, cachée par défaut, sous chaque message
- 🔊 **Écoute** de chaque phrase (vitesse 🐢 / ▶ / ⚡), 🎙️ **dictée** en allemand, ä ö ü ß à portée de doigt
- 🧠 **Analyse invisible** : erreurs (articles, cas, conjugaison, haben/sein, ordre des mots, prépositions…), vocabulaire, ce que le personnage retient de toi
- 📋 **Bilan** après chaque conversation (*Deine Unterhaltung*) : expressions à retenir, erreurs importantes avec une courte explication
- 📚 **Mon vocabulaire** (recherche, favoris, nombre de rencontres, audio) et 📈 **Meine Fortschritte** (conversations, mots, expressions, temps, série, niveau estimé)
- Clair / sombre, ordinateur / tablette / téléphone, installable, sans compte

## Démarrer

Il faut [Node.js](https://nodejs.org/) 20.12 ou plus récent et une clé API Anthropic ([console.anthropic.com](https://console.anthropic.com/)).

```bash
cd sprich
npm install
cp .env.example .env      # puis colle ta clé : ANTHROPIC_API_KEY=sk-ant-…
npm start                 # → http://localhost:3000/
```

**Sans clé**, pour découvrir l'interface : `node tests/e2e/demo-server.mjs` (→ http://localhost:4321/). Les réponses y sont scriptées : ce n'est qu'une démo.

## Mettre en ligne

La clé API ne doit jamais se trouver dans le navigateur. L'application a donc besoin d'un petit serveur, qui garde la clé et construit lui-même les prompts. GitHub Pages ne sert que des fichiers statiques : l'interface y est en ligne, mais les conversations ont besoin de l'une des options ci-dessous.

### Option 1 — Netlify, relié à GitHub (recommandé)

Netlify publie l'application **et** l'API à la même adresse, et se met à jour à chaque modification poussée sur GitHub. Toute la configuration est dans `netlify.toml` (à la racine du dépôt) : il n'y a rien à saisir à part la clé.

1. Sur [app.netlify.com](https://app.netlify.com) : **Add new site → Import an existing project → GitHub**, puis choisir le dépôt `calvinsonzogni.github.io`. Laisser les réglages proposés (ils viennent de `netlify.toml`) et cliquer sur **Deploy**.
2. **Site configuration → Environment variables → Add a variable** :
   - `ANTHROPIC_API_KEY` = ta clé (`sk-ant-…`). Elle reste chez Netlify, jamais dans le navigateur.
   - `ACCESS_CODE` = un code de ton choix. **Fortement conseillé** : l'adresse du site est publique, et sans code n'importe qui pourrait discuter avec ta clé.
3. **Deploys → Trigger deploy → Deploy site** pour prendre en compte les variables.
4. Ouvre l'adresse du site (`https://<nom>.netlify.app`). Si tu as mis un code d'accès, saisis-le dans **Paramètres → Connexion**.

### Option 2 — Cloudflare Workers

Le Worker sert l'application **et** l'API à la même adresse.

```bash
cd sprich
npx wrangler login
npx wrangler secret put ANTHROPIC_API_KEY    # la clé est stockée chez Cloudflare, chiffrée
npx wrangler deploy                          # → https://sprich-mit-deutschland.<ton-compte>.workers.dev
```

Facultatif mais conseillé : `npx wrangler secret put ACCESS_CODE`, puis saisis ce code dans *Paramètres → Connexion*.

### Utiliser aussi la copie GitHub Pages

L'interface publiée par GitHub Pages peut parler au serveur Netlify ou Cloudflare :

1. Côté serveur, autorise le site : variable `ALLOWED_ORIGINS` = `https://<ton-compte>.github.io`.
2. Dans `js/config.js`, mets l'adresse du serveur dans `API_BASE_URL` (ou saisis-la dans *Paramètres → Connexion → Adresse du serveur*).

Sans serveur configuré, l'application s'affiche normalement et indique clairement que la conversation n'est pas connectée (lien vers *Paramètres*).

Le serveur Node (`npm start`) peut aussi être hébergé tel quel sur n'importe quelle plateforme Node (Render, Fly.io, un VPS…).

## Comment ça marche

```
Toi : « Ich komme von Frankreich. »
        │
        ├─► /api/reply    Anna répond comme une personne       « Ah cool! Du kommst aus Frankreich? »
        │                 (+ traduction française, cachée)       🇫🇷 « Ah cool ! Tu viens de France ? »
        │
        └─► /api/analyze  en arrière-plan, après la réponse :
                           erreur   « von Frankreich » → « Ich komme aus Frankreich. » (prépositions)
                           à retenir « Keine Ahnung » = « Aucune idée »
                           mémoire  « Tu viens de France »  → renvoyé au personnage aux tours suivants
```

**Deux appels séparés, exprès.** Le personnage ne reçoit que sa personnalité, la situation et la conversation : il n'a jamais « l'esprit professeur ». L'analyse est faite par un second appel, avec ses propres consignes, sans ralentir la conversation.

Quelques détails qui comptent :

- **Rythme naturel** : le personnage attend un instant (tu écris peut-être encore), affiche « écrit… », puis envoie une à trois bulles l'une après l'autre. Si tu ajoutes un message pendant qu'il « réfléchit », il lit tout avant de répondre.
- **Mémoire** : tout l'historique est renvoyé à chaque tour, plus les faits que l'analyse a relevés sur toi (affichés dans le profil du personnage pendant la discussion, et dans le bilan).
- **Rien ne se perd** : une analyse interrompue reprend au lancement suivant ; une réponse en échec propose « Réessayer » avec un message clair.
- **Sorties structurées** : les réponses du modèle suivent un schéma JSON imposé (`server/schemas.js`), puis sont vérifiées et nettoyées des deux côtés (`shared/contract.js`).
- **Repli automatique** : si les filtres de sécurité du modèle déclinent une requête, l'API la relance d'elle-même sur un autre modèle (`fallbacks: "default"`).
- **Cache de prompt** sur le prompt système et l'historique : chaque tour ne paie plein tarif que pour le nouveau message.

## Architecture

```
sprich/
├── index.html, manifest.webmanifest, sw.js    coque, installation, mode hors ligne (interface)
├── data/                CONTENU, partagé par l'app et le serveur
│   ├── characters.js      les personnages (voir « Ajouter un personnage »)
│   ├── scenarios.js       les lieux et leurs situations
│   ├── levels.js          A1 → B2 : description + consignes de langue pour le modèle
│   └── feedback.js        catégories d'erreurs
├── shared/contract.js   CONTRAT de l'API : validation des requêtes, nettoyage des réponses
├── server/              API SÉCURISÉE (seul endroit qui connaît la clé)
│   ├── prompts/           prompt du personnage, prompt de l'analyse
│   ├── claude.js          appels au modèle (SDK officiel Anthropic)
│   ├── handler.js         routes, CORS, code d'accès, limite de requêtes
│   ├── node.mjs           serveur Node (app + API)
│   └── worker.js          Cloudflare Worker (app + API)
├── netlify/functions/   fonction Netlify (même API ; configuration dans ../netlify.toml)
├── js/
│   ├── core/              LOGIQUE pure et testée : conversation, vocabulaire, statistiques,
│   │                      niveau estimé, bilan, rencontres aléatoires
│   ├── services/          stockage local, client API, moteur de conversation, voix, dictée, routeur
│   ├── ui/                composants (rendu HTML échappé : aucun texte du modèle n'est interprété)
│   ├── pages/             écrans
│   └── config.js          adresse du serveur (publique, sans secret)
├── styles/              design system : tokens (clair/sombre) → base → mise en page → composants → pages
└── tests/               unitaires (node:test) et parcours complet dans Chromium
```

Le flux est toujours le même : **écran → moteur de conversation (`js/services/chat.js`) → client API → serveur → modèle**, et les données (`data/`) sont lues des deux côtés.

## Ajouter un personnage

Copier un bloc dans `data/characters.js`, changer l'`id`, remplir les champs (le haut du fichier les décrit). Les champs en français sont affichés ; le bloc `persona` (en anglais, avec des exemples en allemand) est envoyé au modèle : histoire, vie actuelle, personnalité, façon de parler, expressions favorites, sujets aimés ou non. Pour une photo : `avatar.photo: 'assets/avatars/prenom.jpg'` (pense à l'ajouter dans `sw.js`). `npm test` vérifie que rien ne manque.

**Un scénario** : un bloc dans `data/scenarios.js`, avec au moins deux situations, puis ajouter son `id` aux personnages qu'on peut y rencontrer.

## Modèle et coûts

Par défaut, les personnages et l'analyse utilisent `claude-opus-5-5` : effort `low` pour des réponses rapides, `medium` pour une analyse précise. Tout se règle par variables d'environnement (`CHAT_MODEL`, `ANALYSIS_MODEL`, `CHAT_EFFORT`, `ANALYSIS_EFFORT` — voir `server/config.js`). Pour réduire la facture, `ANALYSIS_MODEL=claude-sonnet-5-5` ou `claude-haiku-5-5` est une piste à essayer, en vérifiant la qualité des corrections. Le serveur limite le nombre de requêtes par minute et par jour (`RATE_LIMIT_PER_MINUTE`, `RATE_LIMIT_PER_DAY`).

## Données enregistrées

Tout est dans le navigateur (`localStorage`, clés `sprich:v1:…`) : réglages, conversations (une clé chacune), vocabulaire. Les statistiques et le niveau estimé sont **recalculés** à partir de ces données, jamais stockés à part. *Paramètres → Mes données* permet d'exporter, d'importer et d'effacer. Pour ajouter plus tard des comptes et une synchronisation, il suffit de remplacer `js/services/store.js` (ses méthodes sont la seule porte d'accès aux données).

Les messages sont envoyés au serveur, puis à l'API d'Anthropic, uniquement pour générer les réponses et l'analyse. Le serveur n'enregistre rien et n'écrit aucun contenu de conversation dans ses journaux.

## Tests

```bash
npm test             # tests unitaires : contenu, contrat, prompts, serveur, logique, moteur, stockage
npm run test:e2e     # parcours complet dans Chromium (Playwright), ordinateur + tablette + téléphone
npm run build        # copie les fichiers publics dans dist/ (publication Netlify)
npm run icons        # régénère les icônes PNG depuis assets/icons/favicon.svg
```

Le parcours de bout en bout utilise le vrai serveur avec un faux modèle (`tests/e2e/fake-claude.js`) : il vérifie l'interface et la mécanique, pas la qualité de l'allemand des personnages.

## Limites connues

- **Voix** : la lecture utilise les voix installées sur l'appareil. Elles sont très bonnes sur iPhone/Mac (voix « Premium »), Edge (« Natural ») et Chrome (« Google Deutsch »), plus robotiques ailleurs. Le module `js/services/speech.js` est prêt pour brancher un service de voix externe.
- **Dictée** : Chrome, Edge et Safari uniquement (pas Firefox).
- **Niveau estimé** : indicatif ; il apparaît après quelques messages et évolue doucement.
