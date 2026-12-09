# Sources – campagne 2023

Toutes les sources ont été récupérées le **9 décembre 2026**.

| Fichier | Source | URL |
|---|---|---|
| `cultures.yml`, `chapitres.yml`, `derobees.yml` | data.gouv.fr, jeu « Codes cultures PAC », fichier `n-cultures-2023.ods` (feuille `n_cultures_2023` ; le chapitre 3 contient les dérobées). Licence Ouverte (fr-lo). | https://static.data.gouv.fr/resources/codes-cultures-pac/20230704-144400/n-cultures-2023.ods |
| Précisions, variétés de chanvre, essences TCR | Notice telepac « Dossier PAC 2023 – Cultures et précisions », parties 1 et 2 | https://www.telepac.agriculture.gouv.fr/telepac/pdf/tas/2023/Dossier-PAC-2023_notice_cultures-precisions.pdf |
| `groupe_rpg`, `groupes.yml`, entrées `CNE`, `CSE`, `SGE`, `ZZZ` | IGN, table REF_CULTURES_GROUPES_CULTURES_2023 (encodage Windows-1252, colonne `ACTIF`). Licence Ouverte v2.0. | https://data.geopf.fr/annexes/ressources/documentation/REF_CULTURES_GROUPES_CULTURES_2023.csv |
| Code dérobée technique `ZZZ` | IGN, table REF_CULTURES_DEROBEES_2023 | https://data.geopf.fr/annexes/ressources/documentation/REF_CULTURES_DEROBEES_2023.csv |

## Commandes utilisées

```sh
npm run nouvelle-annee -- 2023 --depuis 2024
npm run import -- 2023 n-cultures-2023.ods \
  --groupes-ign REF_CULTURES_GROUPES_CULTURES_2023.csv --derobees-ign REF_CULTURES_DEROBEES_2023.csv
```

## Écarts et choix

- **Table IGN 2023.** C’est un historique de 372 codes avec une colonne `ACTIF`. Seuls les codes actifs sont ajoutés comme codes hors notice (`CNE`, `CSE`, `SGE`, `ZZZ`). La colonne `ACTIF` vaut « non » pour plusieurs codes pourtant présents dans la notice 2023 (MIS, MID, LIH, LIP, MLC, MLF) : on leur attribue quand même le groupe indiqué par la table.
- **Précisions.** L’ODS 2023 n’a pas de feuille des précisions. On a repris les précisions 2024, puis comparé mot à mot le texte de la partie 1 des notices 2023 et 2024. Seule différence : `PPH` 004 « Prairie fauchée et pâturée » n’existe pas en 2023 ; elle a été retirée.
- **Chanvre (`CHV`).** Liste 2.1 de la notice 2023 : 96 variétés, plus `000` « Autre ».
- **Groupe 25.** Un code de la table IGN porte le libellé « Autres cultures industrielles » ; le libellé majoritaire, « Légumes ou fleurs », est retenu.
