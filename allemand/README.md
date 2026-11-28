# Allemand Express 🇩🇪

Application web pour apprendre l'allemand en **traduisant des phrases**, avec un cours contextuel quand on bloque et un **mini-contrôle toutes les 5 phrases**.

```
Phrase → tentative → (Voir le cours → Retour à la phrase) → Valider → correction
      → phrase suivante → … 5 phrases → mini-contrôle → résultat → progression
```

Aucune installation ni étape de compilation : ce sont des fichiers statiques (HTML, CSS, modules JavaScript), servis tels quels par GitHub Pages. L'application fonctionne hors connexion et s'installe sur téléphone (PWA).

## Lancer en local

```bash
cd allemand
npm start            # http://localhost:4173/
npm test             # tests unitaires (Node 20+)
npm run test:e2e     # parcours complet dans Chromium (nécessite Playwright)
npm run icons        # régénère les icônes PNG à partir de assets/icons/favicon.svg
```

## Architecture

```
allemand/
├── index.html              coque HTML, manifeste, feuilles de style
├── manifest.webmanifest    installation sur téléphone
├── sw.js                   mode hors ligne (réseau d'abord, cache en secours)
├── data/                   CONTENU pédagogique, sans aucune logique
│   ├── sentences/a1.js     phrases du niveau A1 (5 phrases = 1 session)
│   ├── lexicon.js          vocabulaire (genre, pluriel, thème)
│   ├── verbs.js            conjugaisons au présent + phrases à trous
│   ├── grammar.js          points de grammaire + questions du mini-contrôle
│   ├── levels.js, skills.js
│   └── index.js            point d'accès unique au contenu
├── js/
│   ├── core/               LOGIQUE pure, sans DOM, testée unitairement
│   │   ├── text.js           normalisation (accents, ponctuation, apostrophes, « 7 h »…)
│   │   ├── answer-checker.js correction : correct / presque / incorrect + diagnostic
│   │   ├── session.js        choix des phrases, déroulé d'une session
│   │   ├── quiz.js           génération et correction du mini-contrôle
│   │   ├── progress.js       statistiques et mémoire des difficultés
│   │   └── lesson.js         construction des cours
│   ├── services/           stockage, routeur, audio, temps d'entraînement, actions
│   ├── ui/                 composants d'interface (rendu HTML échappé)
│   ├── pages/              écrans
│   └── app.js              assemblage et démarrage
├── styles/                 design system : tokens → base → layout → composants → pages
├── assets/                 illustration de Berlin, icônes
├── tests/                  tests unitaires et de bout en bout
└── tools/                  génération des icônes
```

Le flux est toujours le même : **interface → actions (`services/practice.js`) → logique (`core/`) → données (`data/`)**.

## Comment fonctionne la correction

Chaque phrase définit des **segments clés** (`chunks`) : par exemple `zur Arbeit` → « au travail ».

- **Correct** : la réponse correspond, après normalisation, à une traduction acceptée.
- **Presque** : tous les segments clés sont présents (formulation différente ou faute de frappe sur un mot long).
- **Incorrect** : un segment manque, ou le sens est inversé (négation oubliée ou ajoutée).

Les segments manquants alimentent « À retenir » et la **mémoire des difficultés** : une notion ratée au moins deux fois récemment (moins de 60 % de réussite) devient une difficulté. Elle apparaît dans *Progression*, et les phrases qui la contiennent reviennent dans les sessions suivantes. Seule la première tentative compte pour les statistiques.

## Ajouter du contenu

**Une phrase** : l'ajouter dans `data/sentences/a1.js` en suivant la structure documentée en tête du fichier. Les tests vérifient automatiquement que chaque traduction acceptée est bien reconnue comme correcte et que tous les mots, verbes et points de grammaire référencés existent.

**Un niveau (A2…)** : créer `data/sentences/a2.js`, l'enregistrer dans `data/index.js`, passer `available: true` dans `data/levels.js`, puis ajouter le fichier à la liste de `sw.js` (un test le rappelle si on l'oublie).

**Une autre voix** : `js/services/audio.js` accepte d'autres « fournisseurs » (enregistrements, service externe) à placer avant la synthèse vocale du navigateur.

## Prononciation écrite

Sous chaque phrase, exemple et mot allemand, une prononciation « à la française » aide à lire l'allemand (ex. `ich’ GUÉ-e MOR-guenn tsour AR-baït`, syllabe accentuée en majuscules). Elle est rédigée mot par mot dans `data/pronunciation.js`, avec la légende des notations, et assemblée par `js/core/pronunciation.js`. Un test vérifie que chaque mot allemand affiché y figure : pour une nouvelle phrase, il suffit d'ajouter les mots manquants que le test signale. L'affichage se désactive dans les paramètres.

## Données enregistrées

Tout est stocké dans le navigateur (`localStorage`, clé `allemand-express`, format versionné) : réglages, session en cours (y compris la réponse en train d'être écrite), résultats par phrase, maîtrise de chaque notion, historique des mini-contrôles, temps d'entraînement par jour. Rien n'est envoyé sur Internet.
