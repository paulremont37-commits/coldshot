# Coldshot Winter Games — notes de développement

Site statique (GitHub Pages), Three.js r128 global (`THREE`, cdnjs), modules ES chargés à la demande.

## Fichiers
- `index.html` — coquille : canvas `#gl`, écrans DOM, charge `js/app.js` (module).
- `css/app.css` — DA télé (Barlow Condensed/Barlow, --bg #070A0E, --red #FF3D2E, --ice #8FE3FF, --gold #FFC93C, panneaux inclinés).
- `js/core.js` — moteur partagé, exporte `C` (voir API ci-dessous).
- `js/data.js` — pays (drapeaux canvas), noms d'athlètes fictifs, catalogue des sports et épreuves, barèmes.
- `js/app.js` — écrans (accueil, entraînement, Jeux, en ligne, records, profil, réglages), lancement des épreuves, résultats, médailles, podium.
- `js/net.js` — salon PeerJS (étoile, hôte `cwg-v1-<code>`) + protocole tournoi.
- `js/sports/<id>.js` — un module par moteur de sport.
- `biathlon.html` — l'ancien jeu complet, ouvert dans une iframe (`?embed=1&...`), renvoie le résultat via postMessage.

## Contrat d'un module sport
```js
export default {
  id, async create(C, ev, cfg) // ev = épreuve du catalogue, cfg = {mode, seed, wx, diff, nAI, me:{name,country,num}, field:[athletes]}
  // renvoie une session : {update(dt) /*pas fixe 1/60*/, frame(rdt,alpha), dispose(), controls:[...], hud?, net?:{get(), ghosts(list)}}
  // fin : C.finish({kind:'time'|'score', entries:[{name,country,me,val,disp,dnf,detail}], note})
}
```
## Règles
- Pas d'allocation dans update/frame (vecteurs réutilisés), InstancedMesh pour foule/arbres/portes.
- Couleurs en linéaire (pas d'outputEncoding sRGB / ACES), PCF soft shadows qui suivent l'action.
- user-select:none, preventDefault sur mousedown/selectstart, HUD jamais sur une zone de visée.
- innerHTML réécrit seulement si changé (`C.ui.set`).
- Données reçues du réseau toujours nettoyées.
