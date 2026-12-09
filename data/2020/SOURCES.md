# Sources – campagne 2020

Campagne d’avant la PAC 2023 : `campagne.yml` contient `historique: true`. Toutes les sources ont été récupérées le **9 décembre 2026**.

| Fichier | Source | URL |
|---|---|---|
| `cultures.yml` (libellés, catégories de surface, chapitres), `chapitres.yml` | data.gouv.fr, jeu « Codes cultures PAC », fichier `n-cultures-2020.ods`. Licence Ouverte. | https://static.data.gouv.fr/resources/codes-cultures-pac/20241004-145406/n-cultures-2020.ods |
| `groupe_rpg`, `groupes.yml`, codes `hors_notice` | IGN, Géoplateforme, couche WFS `RPG.2022:codes_cultures` (nomenclature du RPG 2015-2022, 352 codes). Licence Ouverte v2.0. | https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=RPG.2022:codes_cultures&OUTPUTFORMAT=application/json&COUNT=5000 |

## Commandes utilisées

```sh
curl -o codes_cultures_2022.json "https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=RPG.2022:codes_cultures&OUTPUTFORMAT=application/json&COUNT=5000"
npm run import-historique -- 2020 n-cultures-2020.ods --codes-ign codes_cultures_2022.json
```

Résultat : 2020 : 352 cultures (dont 75 de la table IGN seule), 0 dérobées, 15 chapitres ; catégorie déduite du groupe : 19 ; sans catégorie : 30 ; absents de la table IGN (sans groupe) : 0.

## Écarts et choix

- **Chapitres.** Chapitres « 1.1 » à « 1.15 » repris du fichier, extrait par l’outil Tabula de la notice telepac 2020 (feuille `tabula-Dossier-PAC-2020_notice_cultures-precisions`).
- **Groupes RPG.** Le fichier ne donne pas de groupe. Les libellés des groupes viennent de la table IGN.
- **Codes absents du fichier.** Les codes de la table IGN absents du fichier 2020 sont ajoutés avec `hors_notice: true` et le libellé de la table IGN. Cette table couvre toute la période 2015-2022 : certains de ces codes n’étaient pas encore, ou plus, en usage en 2020.
- **Catégorie de surface.** Celle du fichier quand il la donne. Quand elle est vide ou vaut « -- », elle est déduite du groupe RPG : `TA` pour les groupes 1 à 16 et 19, `PP` pour 17 et 18, `CP` pour 20 à 23 et 26 ; elle reste `null` pour les groupes 24, 25 et 28, qui mêlent plusieurs catégories. Pour les codes du fichier, la déduction est consignée dans un bloc `corrections`. Règles : `CATEGORIE_PAR_GROUPE` dans `scripts/import-historique.mjs`.
- **Pas de catégorie écorégime** (les écorégimes datent de 2023), ni de précisions.
- **Libellés** repris tels quels du fichier (apostrophes droites ou typographiques comprises) ; ils diffèrent parfois de ceux de la table IGN (ex. « Jachère de 6 ans ou plus déclarée comme SIE »).
- **Codes dont le sens a changé en 2023**, par exemple `MPC` (mélange de protéagineux prépondérants et de céréales) ou `JNO` (jachère noire) : c’est le libellé de 2020 qui s’applique ici.
