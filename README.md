# ✦ Manifestation

Application de manifestation premium — **crée ta réalité** au quotidien.
PWA installable sur **Mac** et **iPhone**, fonctionne **hors-ligne**, données 100 % **privées** (stockées uniquement sur ton appareil).

---

## Ce que fait l'app

**Un seul bouton par jour, sur 21 jours, pour une seule intention.**

- **Matin (5 min)** : le thème du jour, puis *Voir* (souffle et visualisation), *Affirmer* (maintenir le cercle en disant sa phrase, 3 fois), *Agir* (un geste concret).
- **Soir (1 min)** : le geste est-il fait ? Quelle preuve as-tu remarquée ?
- **Jour 21** : le cercle se referme et ouvre le *livre des preuves*. Un jour manqué ne fait rien perdre : le cycle avance avec les rituels vécus, pas avec le calendrier.
- **Quelque chose te bloque ?** : séance d'EFT guidée, intensité notée avant et après.
- **Banque** : banque imaginaire pour visualiser. Comptes, livrets et rentrées d'argent (mensuelles ou ponctuelles) librement réglables ; chaque rentrée crédite son compte à sa date.
- **Menu** : bibliothèque (369, écriture, affirmations, gratitude…), espace Émotion en bonus, sauvegarde, rappel dans le calendrier.

Contenu des 21 jours : `js/parcours.js`. Personnage EFT : rendu 3D depuis `tools/eft-3d` (modèle MakeHuman, licence CC0).

---

## Installer l'app

### Héberger (une fois)
L'app est 100 % statique — n'importe quel hébergement HTTPS fonctionne. Le plus simple :

**GitHub Pages** : Settings → Pages → Source = branche `main` (racine). L'URL sera
`https://<utilisateur>.github.io/manifestation/`.

Ou en local pour tester :
```bash
python3 -m http.server 8000   # puis ouvrir http://localhost:8000
```

### Sur iPhone (Safari)
1. Ouvre l'URL dans **Safari**.
2. Bouton **Partager** → **Sur l'écran d'accueil**.
3. L'app s'ouvre en plein écran, comme une app native, même hors-ligne.

### Sur Mac
- **Safari** : menu **Fichier → Ajouter au Dock**.
- **Chrome/Edge** : icône **Installer** dans la barre d'adresse.

---

## Technique

Aucune dépendance, aucun build. Vanilla JS + service worker.

```
index.html            # shell + PWA meta
css/styles.css        # design system (dark / gold / premium)
js/content.js         # contenu FR : piliers, affirmations, prompts, EFT, citations
js/app.js             # state (localStorage), routeur, vues, rituels
manifest.webmanifest  # PWA
sw.js                 # cache offline-first
icons/                # icônes (SVG + PNG 180/192/512 + maskable)
```

**Données & vie privée** : par défaut tout est stocké en local (`localStorage`). Utilise **Progrès → Exporter/Importer** pour une sauvegarde manuelle.

---

## Synchro temps réel Mac ↔ iPhone (Firebase)

Pour que tes données soient identiques et **synchronisées en direct** sur tous tes appareils, active la synchro depuis **Progrès → Synchronisation → Activer**. C'est gratuit et privé (les données vivent dans **ton** projet Firebase).

**Mise en place (une fois, ~2 min) :**
1. [console.firebase.google.com](https://console.firebase.google.com/) → **Créer un projet** (plan Spark gratuit).
2. **Ajouter une application Web** (icône `</>`) et copie l'objet `firebaseConfig`.
3. **Authentication** → *Sign-in method* → active **Email/Password**.
4. **Firestore Database** → *Créer une base* (mode production).
5. **Firestore → Règles** → colle le contenu de [`firestore.rules`](firestore.rules) → *Publier*.
6. Dans l'app (Progrès → Synchronisation → Activer), colle la config, puis **crée un compte** (email + mot de passe).
7. Sur ton 2ᵉ appareil : installe l'app, colle la **même** config, **connecte-toi** avec le même compte. ✦

Le point coloré en haut à droite indique l'état : gris = local, doré clignotant = connexion, vert = synchronisé.

- **Temps réel** : les changements apparaissent en quelques instants d'un appareil à l'autre (Firestore `onSnapshot`).
- **Hors-ligne** : la synchro reprend automatiquement au retour du réseau (cache Firestore).
- **Sécurité** : chaque utilisateur n'accède qu'à ses propres données (voir `firestore.rules`).

---

*Vois-le. Deviens-le. Agis. ✦*

---

## Deux espaces, un seul site : Manifestation ✦ + Émotion ☾

L'app **Travail émotionnel** (issue du dépôt `vincebonis-wq/Emotion`) est intégrée telle quelle dans le dossier [`emotion/`](emotion/).
Un sélecteur d'onglets en haut des deux apps permet de passer de l'une à l'autre.

- Manifestation : `https://vincebonis-wq.github.io/Manifestation/`
- Émotion : `https://vincebonis-wq.github.io/Manifestation/emotion/`

Même site = une seule installation PWA. Données locales séparées (`manifest.*` vs `emotion_*`).
**Firebase** : un seul projet peut servir les deux (même compte) — coller la même config dans
`js/firebase-config.js` **et** `emotion/js/firebase-config.js`, et publier [`firestore.rules`](firestore.rules)
(couvre le document de Manifestation et les sous-collections d'Émotion).
