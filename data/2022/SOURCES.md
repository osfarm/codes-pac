# Sources – nomenclature historique 2015-2022

Ce dossier ne correspond pas à une notice telepac. Il reprend la **nomenclature des codes cultures du RPG en vigueur de 2015 à 2022**, telle que l’IGN la diffuse avec le RPG 2022. Toutes les sources ont été récupérées le **9 décembre 2026**.

| Fichier | Source | URL |
|---|---|---|
| `cultures.yml`, `groupes.yml` | IGN, Géoplateforme, couche WFS `RPG.2022:codes_cultures` (352 codes ; champs `code`, `libelle`, `code_groupe`, `libelle_groupe`). Licence Ouverte v2.0. | https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=RPG.2022:codes_cultures&OUTPUTFORMAT=application/json&COUNT=5000 |

`chapitres.yml` et `derobees.yml` sont vides : la table ne donne ni chapitre ni culture dérobée. Pour les dérobées, l’API utilise la campagne 2023.

## Commandes utilisées

```sh
curl -o codes_cultures_2022.json "https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=RPG.2022:codes_cultures&OUTPUTFORMAT=application/json&COUNT=5000"
npm run import-historique -- 2022 codes_cultures_2022.json
```

## Utilisation par l’API

`campagne.yml` contient `historique: true`. Pour une année demandée jusqu’à 2022, l’API cherche d’abord le code dans cette table, puis dans la campagne 2023 s’il en est absent. Sans année, les campagnes 2023 à 2026 restent prioritaires ; cette table ne sert que pour les codes qu’elles ne connaissent pas (`MIE`, `J6S`, `FF5`…).

## Écarts et choix

- **Codes absents de 2023-2026.** 225 des 352 codes ne figurent dans aucune campagne 2023-2026 : par exemple `J6S` (jachère de 6 ans ou plus déclarée comme surface d’intérêt écologique), `MIE` (maïs ensilage), `FF5`/`FF6`…, et les codes « semé tardivement ».
- **Codes dont le sens a changé en 2023.** Par exemple, `MPC` désignait un mélange de protéagineux prépondérants et de céréales ; depuis 2023, c’est un mélange multi-espèces avec légumineuses à graines prépondérantes, sans graminées prairiales. `JNO` désignait la jachère noire ; c’est maintenant la jachère sanitaire. Pour les années jusqu’à 2022, c’est le libellé de cette table qui s’applique.
- **Catégorie de surface.** La table n’en donne pas. Elle est déduite du groupe RPG : `TA` pour les groupes 1 à 16 (céréales, oléagineux, protéagineux, plantes à fibres, gel, riz, légumineuses à grains, fourrage) et 19 (prairies temporaires) ; `PP` pour les groupes 17 (estives et landes) et 18 (prairies permanentes) ; `CP` pour les groupes 20 (vergers), 21 (vignes), 22 (fruits à coque), 23 (oliviers) et 26 (canne à sucre). Pour les groupes 24, 25 et 28, qui mêlent plusieurs catégories, elle vaut `null`. Les règles sont dans `scripts/import-historique.mjs`. À noter : `ANA` (ananas, groupe 20) devient `CP`, alors que la campagne 2023 le classe en `TA`.
- **Pas de catégorie écorégime** (les écorégimes datent de 2023), ni de précisions.
- **Libellés** repris tels quels, avec les apostrophes droites ou typographiques et les coquilles de la source (ex. `AIL` « Aïl »).
- **Une seule table pour 2015-2022.** Un code créé en cours de période figure dans la table 2022 même pour les années où il n’existait pas encore.
