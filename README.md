# calvinsonzogni.github.io

## Pages

- [Wiki OneBlock Online](oneblock/) : le tuto rapide du serveur Minecraft Bedrock OneBlock Online.
- [AXIOM](axiom/) : jeu de tir tactique 5v5 dans le navigateur. Classé contre des bots (4 difficultés) ou en ligne entre amis.

## AXIOM en bref

- **Modes** : Classé (rang de Fer à Légende, gains de RR selon la difficulté), Non classé, Entre amis (salon avec un code).
- **Cartes** : Kasbah (2 sites, téléporteurs à sens unique) et Triade (3 sites).
- **Contenu** : 8 agents avec 4 compétences chacun, 12 armes, boucliers, économie, spike à poser et désamorcer, prolongations.
- **En ligne** : connexion directe entre navigateurs (WebRTC via PeerJS). L'hôte fait tourner la partie, les places vides sont prises par des bots, et un joueur qui se déconnecte est remplacé par un bot.
- **Technique** : JavaScript sans étape de compilation, rendu Three.js, sons synthétisés en WebAudio. Bibliothèques incluses dans `axiom/vendor/` (licences MIT).
