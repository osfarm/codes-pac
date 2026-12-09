# Sources – campagne 2016

Campagne d’avant la PAC 2023 : `campagne.yml` contient `historique: true`. Toutes les sources ont été récupérées le **9 décembre 2026**.

| Fichier | Source | URL |
|---|---|---|
| `cultures.yml` (libellés, catégories de surface, chapitres), `chapitres.yml` | data.gouv.fr, jeu « Codes cultures PAC », fichier `n-cultures-2016.ods`. Licence Ouverte. | https://static.data.gouv.fr/resources/codes-cultures-pac/20220525-143713/n-cultures-2016.ods |
| `groupe_rpg`, `groupes.yml`, codes `hors_notice` | IGN, Géoplateforme, couche WFS `RPG.2022:codes_cultures` (nomenclature du RPG 2015-2022, 352 codes). Licence Ouverte v2.0. | https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=RPG.2022:codes_cultures&OUTPUTFORMAT=application/json&COUNT=5000 |

## Commandes utilisées

```sh
curl -o codes_cultures_2022.json "https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=RPG.2022:codes_cultures&OUTPUTFORMAT=application/json&COUNT=5000"
npm run import-historique -- 2016 n-cultures-2016.ods --codes-ign codes_cultures_2022.json
```

Résultat : 2016 : 353 cultures (dont 45 de la table IGN seule), 0 dérobées, 0 chapitres ; catégorie déduite du groupe : 18 ; sans catégorie : 31 ; absents de la table IGN (sans groupe) : AOG.

## Écarts et choix

- **Chapitres.** Le fichier ne donne pas de numéro de chapitre (seulement une colonne `categorie_culture`) : `chapitre` vaut `null` et `chapitres.yml` est vide.
- **Groupes RPG.** Le fichier donne aussi un groupe (`code_groupe_culture`), mais selon une ancienne grille (13 « Autres gels », 27 « Arboriculture »…). Les parcelles du RPG 2016 diffusées par l’IGN utilisent la grille de la table IGN (vérifié sur les couches `RPG.2015`, `RPG.2017` et `RPG.2019:parcelles_graphiques`, ainsi que `RPG.2020` : `BCA` → 20, `J6P` → 11, `GES` → 16) : c’est donc la table IGN qui est retenue. Les libellés des groupes viennent de la table IGN.
- **Codes absents du fichier.** Les codes de la table IGN absents du fichier 2016 sont ajoutés avec `hors_notice: true` et le libellé de la table IGN. Cette table couvre toute la période 2015-2022 : certains de ces codes n’étaient pas encore, ou plus, en usage en 2016.
- **Catégorie de surface.** Celle du fichier quand il la donne. Quand elle est vide ou vaut « -- », elle est déduite du groupe RPG : `TA` pour les groupes 1 à 16 et 19, `PP` pour 17 et 18, `CP` pour 20 à 23 et 26 ; elle reste `null` pour les groupes 24, 25 et 28, qui mêlent plusieurs catégories. Pour les codes du fichier, la déduction est consignée dans un bloc `corrections`. Règles : `CATEGORIE_PAR_GROUPE` dans `scripts/import-historique.mjs`.
- **Pas de catégorie écorégime** (les écorégimes datent de 2023), ni de précisions.
- **Libellés** repris tels quels du fichier (apostrophes droites ou typographiques comprises) ; ils diffèrent parfois de ceux de la table IGN (ex. « Jachère de 6 ans ou plus déclarée comme SIE »).
- **Codes dont le sens a changé en 2023**, par exemple `MPC` (mélange de protéagineux prépondérants et de céréales) ou `JNO` (jachère noire) : c’est le libellé de 2016 qui s’applique ici.
- **`J6P`** (jachère de 6 ans ou plus) est classée `CP` par le fichier de 2015 à 2019, puis `PP` à partir de 2020 : la catégorie du fichier est conservée.
- **`AOG`** figure dans le fichier mais pas dans la table IGN : son `groupe_rpg` est `null`.
