# Sources – campagne 2024

Toutes les sources ont été récupérées le **9 décembre 2026**.

| Fichier | Source | URL |
|---|---|---|
| `cultures.yml`, `chapitres.yml`, `derobees.yml` (libellés, chapitres, catégories, liste des dérobées) | data.gouv.fr, jeu « Codes cultures PAC », fichier `n-cultures-2024.ods` du 2 avril 2024 (feuille `n_cultures_2024` ; le chapitre 3 contient les dérobées). Licence Ouverte (fr-lo). | https://static.data.gouv.fr/resources/codes-cultures-pac/20240402-091659/n-cultures-2024.ods |
| Précisions, variétés de chanvre, essences TCR | Notice telepac « Dossier PAC 2024 – Cultures et précisions » (13 pages), parties 1 et 2 | https://www.telepac.agriculture.gouv.fr/telepac/pdf/tas/2024/Dossier-PAC-2024_notice_cultures-precisions.pdf |
| `groupe_rpg`, `groupes.yml`, entrée `CSE` | IGN, table REF_CULTURES_GROUPES_CULTURES_2024. Licence Ouverte v2.0. | https://data.geopf.fr/annexes/ressources/documentation/REF_CULTURES_GROUPES_CULTURES_2024.csv |
| Codes dérobées techniques (`CSO`, `DCI`, `DNR`, `ZZZ`) | IGN, table REF_CULTURES_DEROBEES_2024 | https://data.geopf.fr/annexes/ressources/documentation/REF_CULTURES_DEROBEES_2024.csv |

## Commandes utilisées

```sh
npm run nouvelle-annee -- 2024 --depuis 2025
npm run import -- 2024 n-cultures-2024.ods \
  --groupes-ign REF_CULTURES_GROUPES_CULTURES_2024.csv --derobees-ign REF_CULTURES_DEROBEES_2024.csv
```

## Vérification avec la notice PDF 2024

- **Codes.** Les 187 codes de l’ODS (143 cultures et 44 dérobées) sont tous présents dans la notice. Les codes de 3 lettres trouvés dans le PDF mais absents de l’ODS sont des noms de variétés de chanvre (AMX, KCA, OGK…), les codes jachère supprimés en 2023 (J5M, J6S, J6P) ou des sigles (SNA, ZDH, PRL).
- **Catégories de surface.** Elles concordent ligne à ligne avec la notice.
- **Précisions.** L’ODS 2024 n’a pas de feuille des précisions. On est parti des précisions 2025, puis on a comparé mot à mot le texte de la partie 1 des notices 2024 et 2025. Les différences ont été vérifiées sur les tableaux de la notice 2024 :
  - `AAR` (p. 9) : numérotation 001 à 009 (« 003 Carvi, Cerfeuil, Ciboulette », « 004 Coriandre, Cumin ») ;
  - `AME` (p. 10) : numérotation 001 à 010 (« 003 Camomille, Chardon Marie ») ;
  - `JAC` 002 (p. 5) : « Jachère mellifère – liste nationale d’espèces pour la BCAE8 et l’écorégime » ;
  - `CEL` : aucune précision (comme dans la notice).
- **Chanvre (`CHV`).** Liste 2.1 de la notice : 107 variétés, plus le code `000` « Autre ». Le libellé « Eletta Campana » (054), coupé sur deux lignes dans le PDF, a été relu à l’œil.
- **TCR.** Liste 2.2 : 11 essences, identiques à 2025.
- **Groupe 25.** Même incohérence de libellé dans la table IGN qu’en 2025 ; le libellé majoritaire est retenu.
