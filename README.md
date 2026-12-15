# Coldshot Winter Games

Les Jeux d'hiver dans le navigateur : les 16 disciplines olympiques d'hiver, 51 épreuves, en 3D.

**Jouer :** https://paulremont37-commits.github.io/coldshot/

## Les sports

| Discipline | Épreuves |
|---|---|
| Ski alpin | Descente, super-G, slalom géant, slalom, combiné |
| Ski de fond | Sprint, distance, skiathlon, mass start classique |
| Biathlon | Le jeu Coldshot complet (couloirs de tir, vent, pénalités) |
| Saut à ski | Tremplin normal, grand tremplin, par équipes |
| Combiné nordique | Saut puis fond en départ Gundersen |
| Snowboard | Halfpipe, slopestyle, big air, cross, géant parallèle |
| Ski acrobatique | Bosses, sauts acrobatiques, ski cross, halfpipe, slopestyle, big air |
| Bobsleigh | Bob à deux, bob à quatre, monobob |
| Luge | Simple, double |
| Skeleton | Individuel |
| Patinage de vitesse | 500 m, 1000 m, 1500 m, 5000 m, mass start |
| Short-track | 500 m, 1000 m, 1500 m |
| Patinage artistique | Programme court, programme libre (musiques générées) |
| Curling | Match, match express |
| Hockey sur glace | Match à 3 contre 3, match express |
| Ski-alpinisme | Sprint |

Certaines épreuves longues sont jouées en format raccourci (fond, mass start, curling) pour garder des parties de quelques minutes.

## Les modes

- **Épreuve rapide** : n'importe quelle épreuve, en un clic.
- **Entraînement** : tutoriel au départ, essais illimités, avec ou sans adversaires, météo au choix.
- **Les Jeux** : choisis ton pays et enchaîne un programme (Découverte, Express ou Complet). Tableau des médailles par pays et podium.
- **En ligne** : tournoi entre potes (voir plus bas).
- **Records** : tes records personnels par épreuve et le record des Jeux à battre.
- **Profil** : pseudo, pays (24 nations), tenue, qualité graphique, sauvegarde (export et import).

## Tournoi en ligne

1. Va dans **En ligne** et clique sur **Créer un salon** : tu reçois un code (et un lien à envoyer).
2. Tes potes ouvrent le site, vont dans **En ligne**, tapent le code et cliquent sur **Rejoindre**. Avec le lien, ils arrivent directement dans le salon.
3. L'hôte choisit le programme et le niveau des IA, chacun se met prêt, l'hôte lance.
4. Chacun joue la même épreuve en même temps chez soi, avec les mêmes conditions (météo, adversaires IA, tracé). Les résultats s'affichent en direct.
5. À chaque épreuve : 10, 8, 6, 5, 4… points selon la place entre potes, plus les médailles. Classement du salon à la fin.

Connexion en pair-à-pair (PeerJS), jusqu'à 8 joueurs, sans compte. L'hôte doit rester dans le salon. Sur certains réseaux très filtrés (wifi d'école ou d'entreprise), la connexion peut échouer : un partage de connexion 4G règle souvent le problème.

## Commandes

Sur ordinateur, tout se joue au clavier (flèches, Espace, Maj). Chaque épreuve affiche ses touches au départ, et la pause (Échap) les rappelle. Les touches ZQSD/WASD marchent aussi à la place des flèches.

Sur téléphone, des boutons tactiles adaptés à chaque sport apparaissent à l'écran (joystick à gauche, actions à droite).

## Technique

- Site statique (GitHub Pages), Three.js r128, modules ES chargés à la demande : l'accueil s'ouvre vite, chaque sport ne se charge que quand on le lance.
- Physique propre à chaque sport (pas fixe à 60 Hz) : carving et dérapage en alpin, portance et traînée en saut, virages relevés en bob, poussées en rythme et aspiration en fond et en patinage, collisions des pierres de curling, palet et gardiens au hockey.
- Les temps des adversaires sont calibrés sur un pilote automatique qui utilise exactement la même physique que le joueur.
- Qualité graphique automatique (bas, moyen, haut, ultra) selon l'appareil, résolution dynamique si le jeu ralentit, reflets sur la glace en qualité haute.
- Sauvegarde locale dans le navigateur (records, médailles, profil, Jeux en cours), avec export et import.

Le jeu de biathlon d'origine reste jouable seul sur `biathlon.html`.


## Compte, casier et cosmétiques

- **Compte en ligne** (onglet *Casier*) : pseudo + mot de passe, progression enregistrée sur le serveur (Supabase), utilisable sur tous les appareils. Sans compte, on joue en invité avec les objets de base.
- **335 cosmétiques** : tenues à motifs (21 motifs procéduraux), casques, bonnets, lunettes, gants, coiffures, couleurs de cheveux, teints, barbes, skis, snowboards, bâtons, patins, crosses, livrées de bob/luge, balais de curling, traînées de neige, célébrations de podium, titres, badges et bannières.
- **Pièces et XP** gagnées à chaque épreuve (bonus médailles, records, tournoi en ligne), **boutique du jour**, **coffres** (simple / premium, toujours un objet nouveau) et **pass de 50 niveaux**.

## Rendu

Rendu HDR avec halo lumineux (bloom), étalonnage par météo, ciel atmosphérique en shader avec soleil et nuages procéduraux, montagnes rocheuses facettées avec brume, paillettes de neige au soleil, sapins détaillés qui bougent au vent, reflets de la salle sur la glace. Réglable dans *Profil → Qualité graphique* (le post-traitement est coupé en qualité *Bas*).
