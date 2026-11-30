# KEVRAGE

**Une nuit de mousson. Une ville volée. Trois poings pour la rallumer.**

KEVRAGE est un beat'em up à défilement original, jouable dans le navigateur, sur ordinateur comme sur téléphone.
Le Baron Kalé a volé la Marée, la centrale qui éclaire Néo-Wouri, mégapole côtière noyée sous la pluie.
Ayo, Bassek et Lina traversent la ville, du marché de nuit jusqu'au toit de sa tour, pour la lui reprendre.

## Jouer

- En ligne : https://yankamkevin.github.io/kevrage/
- En local : `npm install && npm run dev`

| Action | Clavier | Manette | Tactile |
|---|---|---|---|
| Se déplacer | ZQSD / WASD / flèches | stick, croix | joystick à gauche |
| Frapper (combo de 3 à 4 coups) | J ou X | X | FRAPPE |
| Sauter (frapper en l'air : coup sauté) | K, C ou Espace | A | SAUT |
| Spécial (+ direction : spécial d'assaut) | L ou V | B | SPÉCIAL |
| Déchaîner la rage (jauge pleine) | I ou B | Y / RB | RAGE |
| Pause | Échap / P | Start | II |

Deux joueurs sur un clavier : le joueur 2 utilise les flèches et 1/2/3/0 du pavé numérique (ou `, . / M`), ou une seconde manette.

Astuces : double appui vers l'avant pour courir ; marcher contre un ennemi le saisit (frapper pour les coups de genou, direction opposée + frapper pour le projeter) ; les caisses et tonneaux cachent nourriture, armes et bonus.

## Contenu

- **3 héros** au style marqué : Ayo la Tornade (rapide, jambes), Bassek le Mur (lourd, super-armure, projections), Lina le Fil (bâton, grande portée).
- **6 niveaux** : le Marché de Minuit, les Docks Rouillés, la Ligne 7 (métro aérien), le Chantier Vertigineux (poutres qui tombent), le Club Vortex, le Cœur de la Marée (foudre).
- **5 types d'ennemis** (voyous, coursières au couteau, costauds blindés, lanceurs de bouteilles, Masques d'élite) et **6 boss** avec deuxième phase et renforts.
- Combos, coups sautés, attaques en course, saisies et projections, deux spéciaux par héros, super de rage, armes (barre, batte, pavé à lancer).
- **Rangs S/A/B/C** à chaque niveau, tableau des records, statistiques.
- **Mode Survie** (vagues sans fin, boss toutes les 5 vagues), débloqué au niveau 4.
- **Coopération à deux** sur le même écran, 3 difficultés.

## Technique

- TypeScript strict, Vite, Canvas 2D. Aucune dépendance à l'exécution.
- Simulation pure et déterministe (`src/sim`), séparée du rendu (`src/render`), des entrées (`src/input`), du son (`src/audio`), de l'interface (`src/ui`) et de la sauvegarde (`src/save`).
- Personnages dessinés par un squelette animé (poses clés interpolées), contours d'encre et contre-jour néon ; décors peints en parallaxe.
- Son entièrement synthétisé (Web Audio) : bruitages et un thème musical par niveau.
- Sauvegarde versionnée : enveloppe avec somme de contrôle, migrations, copie de secours, validation champ par champ. La partie en cours est reprise au début du niveau.
- Mobile : rendu à résolution logique fixe, DPR plafonné à 2, mode « effets réduits », commandes tactiles multi-touch, pause automatique quand l'appli passe en arrière-plan.

## Qualité

```
npm run ci      # types, lint, tests unitaires, build
npm run e2e     # parcours complet dans Chromium (bureau + téléphone), captures dans captures-e2e/
```

- Tests unitaires (Vitest) : géométrie des coups, armure, combos, saisies, rage, flux des niveaux, vies et continues, objets, dangers, survie, déterminisme, sauvegarde (corruption, migration, secours), cohérence des données, dessin.
- **Un bot joue toute l'histoire** avec chacun des trois héros, en duo, en Tranquille sans continue et en Infernal.
- Le parcours e2e joue la partie entière dans le navigateur, vérifie la sauvegarde et les records, le mode survie et l'interface tactile.
- La CI bloque la publication sur GitHub Pages si une étape échoue.

## Crédits

Jeu original conçu et développé avec Claude pour Kevin. Illustrations peintes générées pour le projet.

## L'appli Android

**Installer sur le téléphone :** ouvrir https://github.com/yankamkevin/kevrage/releases/latest/download/kevrage.apk depuis le téléphone, puis ouvrir le fichier téléchargé et autoriser l'installation.

- Plein écran (barres système masquées, un glissement depuis le bord les fait revenir), écran toujours allumé pendant la partie, en paysage.
- Bouton retour du téléphone : pause en plein combat, puis reprise ; retour au titre depuis les sous-menus ; sortie depuis le titre (entre deux niveaux, il ne fait rien). Passer à une autre appli met la partie en pause.
- Tout est embarqué (illustrations, polices Bebas Neue et Inter, sons) : l'appli marche hors ligne.
- Icône et écran de démarrage tirés de l'affiche du titre (les trois héros) (`npm run mobile:icones`).

| Fichier | Rôle |
|---|---|
| `capacitor.config.json`, `android/` | projet Android (Capacitor) ; `MainActivity.java` : plein écran et touche retour |
| `src/native/` | bouton retour et mise en arrière-plan dans l'appli |
| `mobile/` | icônes, contrôle du jeu construit (rien chargé depuis Internet), clé de signature |
| `e2e/android.mjs` | parcours complet sur un vrai Android (émulateur de la CI ou téléphone en USB) |
| `.github/workflows/android.yml` | construit l'APK, le joue sur émulateur, le publie à chaque fusion dans `main` |

Signature : avec les secrets `ANDROID_KEYSTORE_BASE64` et `ANDROID_KEYSTORE_PASSWORD` (créés par `bash mobile/creer-cle.sh`, la même clé pour tous les jeux), chaque nouvel APK s'installe par-dessus le précédent ; sans eux, l'APK est signé avec une clé de debug jetable.

```bash
npm run mobile:sync   # construit le jeu et le copie dans le projet Android
npm run mobile:apk    # APK de sortie (Android SDK requis)
npm run mobile:test   # parcours sur un téléphone branché en USB ou un émulateur
```

## Appli iOS

Le même jeu existe en appli iPhone et iPad (Capacitor), construite et lancée sur un simulateur iPhone à chaque PR (`.github/workflows/ios.yml`, `e2e/ios.mjs`).

- **Usages d'iOS** : plein écran sans barre d'état, indicateur d'accueil discret (un premier glisser du bas ne quitte pas la partie par mégarde), interface hors de l'encoche et de la barre d'accueil (`env(safe-area-inset-*)`), pas de rebond de la page. Le **glisser depuis le bord gauche** fait ce que fait le bouton retour d'Android ; l'appli ne se ferme jamais d'elle-même (règle de l'App Store). En arrière-plan, la partie se met en pause.
- **Icône et démarrage** : `npm run mobile:icones-ios` (même source que l'icône Android).
- **Version** : `npm run mobile:ios` reprend la version de `package.json` (et le numéro de build, comme le versionCode d'Android).

```bash
npm run mobile:ios      # jeu construit -> ios/ (Mac avec Xcode pour la suite)
open ios/App/App.xcodeproj
```

**Ce qu'il reste à faire de ton côté (Kevin)** : sans compte Apple Developer (99 $ par an), l'appli n'est pas signée ; elle tourne sur le simulateur mais ne s'installe ni sur un vrai iPhone, ni sur TestFlight, ni sur l'App Store. Avec le compte, il faudra créer l'identifiant `dev.kevin.kevrage` dans App Store Connect et ajouter aux secrets du dépôt le certificat de distribution et une clé d'API App Store Connect ; la CI pourra alors publier sur TestFlight.
