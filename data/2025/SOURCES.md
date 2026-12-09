# Sources – campagne 2025

Toutes les sources ont été récupérées le **9 décembre 2026**.

| Fichier | Source | URL |
|---|---|---|
| `cultures.yml`, `chapitres.yml` (libellés, chapitres, catégories, précisions) | data.gouv.fr, jeu « Codes cultures PAC » (DRAAF AURA / SSP), fichier `n-cultures-2025.ods` du 8 août 2025 : feuilles `n_cultures_2025`, `precisions_2025` et `taillis_2025`. Licence Ouverte (fr-lo). | https://www.data.gouv.fr/fr/datasets/codes-cultures-pac/ — https://static.data.gouv.fr/resources/codes-cultures-pac/20250808-074307/n-cultures-2025.ods |
| Vérification des données | Notice telepac « Dossier PAC 2025 – Cultures et précisions » (13 pages) | https://www.telepac.agriculture.gouv.fr/telepac/pdf/tas/2025/Dossier-PAC-2025_notice_cultures-precisions.pdf |
| `groupe_rpg`, `groupes.yml`, entrée `CSE` | IGN, table REF_CULTURES_GROUPES_CULTURES_2025 (annexe A du descriptif RPG 3.0). Licence Ouverte v2.0 (jeu RPG de l’IGN sur data.gouv.fr). | https://data.geopf.fr/annexes/ressources/documentation/REF_CULTURES_GROUPES_CULTURES_2025.csv |
| `derobees.yml` | IGN, table REF_CULTURES_DEROBEES_2025 | https://data.geopf.fr/annexes/ressources/documentation/REF_CULTURES_DEROBEES_2025.csv |
| Documentation des champs RPG | IGN, « RPG Version 3.0 – Descriptif de contenu et de livraison », novembre 2025 | https://data.geopf.fr/annexes/ressources/documentation/DC_DL_RPG_3-0.pdf |

## Commandes utilisées

```sh
npm run import -- 2025 n-cultures-2025.ods --groupes-ign REF_CULTURES_GROUPES_CULTURES_2025.csv
npm run import -- 2025 --derobees-ign REF_CULTURES_DEROBEES_2025.csv   # lancé après la création de 2023 et 2024
```

## Écarts et choix

- **Dérobées.** La notice 2025 ne contient plus la partie « Liste cultures dérobées pour la BCAE8 » (présente en 2023 et 2024), et l’ODS 2025 non plus. `derobees.yml` reprend donc la table IGN des dérobées du RPG 2025. Cette table est sans accents (« Phacelie ») : quand un libellé est identique, aux accents près, à celui de la notice 2024, on reprend le libellé accentué de la notice 2024 (fait automatiquement par l’import, et signalé dans son résumé).
- **Codes hors notice.** `DCI` (culture identique), `DNR` (culture non répertoriée) et `CSO` (culture dérobée sans objet) sont des codes techniques du RPG, absents de la notice. `CSE` (chanvre sans étiquette conforme) figure dans la table IGN des groupes mais pas dans la notice. Ces codes portent `hors_notice: true`.
- **CEL (Céleri).** La feuille `precisions_2025` donne à CEL les précisions de CAR (Carotte). La notice 2025 (p. 7) n’en donne aucune à CEL. La correction est consignée dans `cultures.yml` (`corrections`).
- **TCR.** Les essences de taillis à courte rotation (feuille `taillis_2025`, liste 2.2 de la notice) sont enregistrées comme précisions de `TCR`.
- **Groupe 25.** La table IGN donne à un code de ce groupe le libellé « Autres cultures industrielles », contre « Légumes ou fleurs » pour les 23 autres. `groupes.yml` retient le libellé majoritaire.
- **Normalisations** (voir MAINTENANCE.md) : catégories de surface, tiret « – » dans `categorie_ecoregime`.
