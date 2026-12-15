# Coldshot

Jeu de biathlon en 3D qui tourne directement dans le navigateur, en un seul fichier HTML avec Three.js.

**Jouer :** https://paulremont37-commits.github.io/coldshot/

## Ce qu'il y a dedans

- **Ski :** stamina, réserves qui s'usent au fil de la course, aspiration derrière un skieur, chutes si tu arrives trop vite dans un virage, chasse-neige.
- **Fartage :** quatre farts à choisir selon la température et la neige.
- **Stand de tir :** tu choisis toi-même un couloir libre et tu t'arrêtes sur le tapis. Tir à la première personne à travers le dioptre, avec vent, hausse à régler par clics, respiration et rythme cardiaque.
- **Formats :** court, sprint, poursuite, individuel, mass start.
- **Circuits :** Le Vallon, Le Plateau, Le Col, plus un éditeur pour dessiner tes propres tracés.
- **Météo :** nuit claire, chute de neige, grand soleil, brouillard, tempête.
- **IA :** même physique que le joueur, avec des tactiques de course et un tir simulé. Trois niveaux, plus un niveau adaptatif.
- **Autres modes :** saison de 6 étapes avec points, records et fantôme, caméras télé, ralenti à l'arrivée et podium.

## Commandes

| Touche | Action |
| --- | --- |
| Z / W / ↑ / Espace | Pousser |
| Q D / ← → | Diriger |
| S / ↓ | Position de recherche |
| Maj | Chasse-neige (sur la piste), bloquer sa respiration (au tir) |
| Souris + clic | Viser et tirer |
| ← → au tir | Régler la hausse |
| C | Changer de caméra |
| Échap | Pause |

## Multijoueur

Le multijoueur marche aussi sur GitHub Pages, en pair-à-pair (PeerJS) :

1. Un joueur va dans **Multijoueur** et clique sur **Créer un salon** : il reçoit un code.
2. Son pote ouvre le même lien, tape le code et clique sur **Rejoindre**.
3. L'hôte règle la course (format, circuit, météo, IA), tout le monde se met prêt, et l'hôte lance.

Jusqu'à 6 joueurs par salon. L'hôte doit rester dans le salon : s'il part, la partie s'arrête. Sur certains réseaux très filtrés (wifi d'école ou d'entreprise), la connexion directe peut échouer ; un partage de connexion 4G règle souvent le problème.

Records, fantômes, tracés perso et saison sont enregistrés dans le navigateur (localStorage).
