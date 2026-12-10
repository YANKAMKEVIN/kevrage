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

## Premiers pas

- **Un seul gros bouton à l'accueil** : « Jouer » lance le niveau 1 (dernier héros choisi), « Continuer — niveau N » reprend la partie. Histoire (choix du héros, de la difficulté, du niveau de départ), Survie, Records, Commandes et Options restent en liens discrets.
- **Deux touchers avant de jouer** : « Jouer », puis « En route » sous le récit du niveau.
- **Premier geste guidé** : une main fantôme montre le joystick (« Glisse vers la droite pour avancer »), puis le bouton FRAPPE dès qu'un adversaire est à portée ; la cible s'éclaire, le reste des commandes s'assombrit. On joue « à travers » la main. Au clavier, seule la consigne s'affiche. Elle disparaît au premier coup donné et ne revient plus (retenu dans la sauvegarde).
- **Fin de niveau** : un titre de victoire qui change, une phrase qui nomme l'exploit, les chiffres qui arrivent en file, puis ce qui est débloqué et le conseil pour le rang suivant. Le bouton « Niveau suivant » est là tout de suite.
- **K.O.** : une phrase dit pourquoi (plus de vies, face à quel boss, combien d'adversaires debout) et « Continuer » relance en un toucher. Fin de survie : « Revanche » relance une survie.

## Plein écran sur téléphone (1.3)

- Sur un téléphone 19,5:9 en paysage, le jeu prend toute la largeur : plus de bandes vides sur les côtés. Le décor peint, la pluie, le HUD, la bulle de réplique et les bandeaux (niveau, boss) s'étendent à l'écran entier, et l'on voit les ennemis arriver dans la bande élargie.
- La simulation garde sa fenêtre de 640 × 360 : règles, bot et sauvegardes ne changent pas. Sur écran 16:9 (bureau), rien ne bouge.
- Boutons tactiles « de verre » : anneau coloré et fond léger, pour voir le combat au travers ; ils se remplissent sous le doigt.
- Cadrage pur dans `src/render/cadre.ts`, testé dans `tests/cadre.test.ts` ; l'e2e vérifie que le jeu remplit l'écran du téléphone.

## Caméra de combat (1.4)

- Dès qu'un ennemi arrive au contact, l'image se resserre en douceur sur la mêlée (jusqu'à ×1,28) : les combattants sont plus grands et le groupe reste en entier dans l'image. En marche, retour au plan large ; pendant les bandeaux de niveau et de boss aussi.
- Un coup lourd fait cogner la caméra (+4 %), le K.O. d'un boss davantage (+10 %).
- Sur téléphone, la mêlée est placée au plus près du milieu de la zone libre entre le joystick et les boutons. L'image zoomée ne sort jamais du décor peint et ne coupe jamais le sol.
- Un chiffre de dégâts à chaque coup, qui jaillit : jaune quand on frappe, rouge quand on encaisse, plus gros quand ça fait mal.
- La simulation n'est pas touchée (règles, bot et sauvegarde identiques). Fonctions pures dans `src/render/camera.ts`, testées dans `tests/camera.test.ts`.

## Bitume mouillé (1.5)

![Avant / après](docs/captures/reflets-avant-apres.webp)

- Sous la pluie (marché, docks, chantier, cœur de la Marée), au club et dans le métro, chaque combattant se reflète dans les flaques : renversé, écrasé, pâle, et qui ondule doucement.
- En saut, le reflet s'éloigne et pâlit, puis disparaît au-dessus de 150 px.
- Désactivé avec « Effets réduits ». Fonctions pures dans `src/render/reflets.ts`, testées dans `tests/reflets.test.ts`.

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
npm run grille  # grille top 10 mobile au doigt (PORT=xxxx pour changer de port)
```

- Tests unitaires (Vitest) : géométrie des coups, armure, combos, saisies, rage, flux des niveaux, vies et continues, objets, dangers, survie, déterminisme, sauvegarde (corruption, migration, secours), cohérence des données, dessin.
- **Un bot joue toute l'histoire** avec chacun des trois héros, en duo, en Tranquille sans continue et en Infernal.
- Grille top 10 mobile (`scripts/grille.mjs`, dans la CI) : bouton principal centré entre 72 et 79 % de la hauteur et d'au moins 240 × 52 px (portrait 412 × 915 et 360 × 640, paysage 915 × 412), deux touchers au plus avant de jouer, premier geste en moins de 10 s, main fantôme visible puis disparue pour de bon, cibles d'au moins 44 px, contrastes d'au moins 4,5:1, fin de niveau en file toutes les 300 ms, K.O. expliqué et relancé en un toucher. Les tests unitaires couvrent le guide (`src/core/guide.ts`), les mots de fin (`src/core/praise.ts`) et la palette (contrastes et simulation de daltonisme, ΔE ≥ 10).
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
