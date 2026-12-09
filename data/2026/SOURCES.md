# Sources – campagne 2026

Toutes les sources ont été récupérées le **9 décembre 2026**.

| Fichier | Source | URL |
|---|---|---|
| `cultures.yml`, `chapitres.yml` | data.gouv.fr, jeu « Codes cultures PAC » (MAASA/SG/SSP/MiCETeM), fichier `n-cultures-2026.ods` du 22 avril 2026 : feuilles `n_cultures_2026` et `precisions_2026`. Licence Ouverte (fr-lo). | https://static.data.gouv.fr/resources/codes-cultures-pac/20260422-121841/n-cultures-2026.ods |
| Vérification et corrections | Notice telepac « Dossier PAC 2026 – Cultures et précisions » (20 pages) | https://www.telepac.agriculture.gouv.fr/telepac/pdf/tas/2026/Dossier-PAC-2026_notice_cultures-precisions.pdf |
| `groupe_rpg`, `groupes.yml` | IGN, table REF_CULTURES_GROUPES_CULTURES_2026 : **pas encore publiée** au 9 décembre 2026 (erreur 404) | https://data.geopf.fr/annexes/ressources/documentation/REF_CULTURES_GROUPES_CULTURES_2026.csv |
| `derobees.yml` | IGN, table REF_CULTURES_DEROBEES_2026 : **pas encore publiée** au 9 décembre 2026 (erreur 404) | https://data.geopf.fr/annexes/ressources/documentation/REF_CULTURES_DEROBEES_2026.csv |

## Commandes utilisées

```sh
npm run nouvelle-annee -- 2026
npm run import -- 2026 n-cultures-2026.ods
```

## Données en attente

`groupe_rpg` vaut `null` et `derobees.yml` et `groupes.yml` sont vides tant que l’IGN n’a pas publié les tables du RPG 2026. L’API se replie alors sur l’année la plus récente qui a ces données, et l’indique dans le résultat (`groupe_rpg.annee`, `annee`). Une fois les tables publiées :

```sh
npm run import -- 2026 --groupes-ign REF_CULTURES_GROUPES_CULTURES_2026.csv --derobees-ign REF_CULTURES_DEROBEES_2026.csv
```

## Écarts entre l’ODS 2026 et la notice 2026

Le texte de la notice 2026 est extrait en partie seulement : les libellés en gras de la première colonne ne sortent pas. Les libellés qui changeaient par rapport à 2025 ont donc été relus sur l’image des pages. L’ODS 2026 a été ressaisi et s’écarte de la notice sur plusieurs points. Quand les mots diffèrent, la valeur de la notice est retenue et l’écart est consigné dans `corrections` (valeur de l’ODS, page de la notice) :

- **Libellés de culture.** `BDH`, `BTH`, `ORH`, `SGH` (« d’hiver » manquant dans l’ODS), `CAH`, `CAE`, `CEE`, `SPL`, `VRC`, `VRG`, `SIN`, `SNU`.
- **Précisions.** `JAC` 002 et 004, `MLG` 001 (« l’années »), `PHF` 001, `PPP` 001, `PVT` 001 à 004 (abrégées dans l’ODS), `SNE` 001, `CHV` 000 (« Autre* » : l’astérisque renvoie à une note de bas de page).

Écarts de pure typographie **non corrigés** (valeur de l’ODS conservée) : points de suspension, espace avant « % », « Épinard »/« Échalote » (sans accent dans la notice), tirets « - »/« – » dans les précisions.

## Autres changements par rapport à 2025, conformes à la notice 2026

- `CEL` n’a pas de précisions (l’erreur de l’ODS 2025 a disparu).
- `CID` et `CIT` : catégorie de surface « TA CP PP » (p. 7) et plus de codes précision (la notice liste « Culture 1, Culture 2… » sans code).
- `CHV` : 11 nouvelles variétés (119 à 129).
- `TCR` : les essences sont désormais dans la feuille `precisions_2026`.
- Les intitulés de chapitre passent des majuscules à la casse normale, et « (sans objet) » devient « Sans objet ».
