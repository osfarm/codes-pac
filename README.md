# @osfarm/codes-pac

Conversion des **codes cultures PAC** (`BTH`, `PPH`, `DPH`…) en libellés et métadonnées, campagne par campagne : catégorie de surface (TA, PP, CP…), catégorie écorégime, précisions, groupe du RPG, cultures dérobées.

Le package sert à lire le **Registre parcellaire graphique** (RPG) de l’IGN (champs `CODE_CULTU`, `CODE_GROUP`, `CULTURE_D1`, `CULTURE_D2`), les exports telepac / ISIS et les déclarations PAC.

- Campagnes **2023 à 2026** (nouvelle PAC : écorégimes, BCAE 8) et **2015 à 2022** (RPG d’avant 2023 : fichiers data.gouv de chaque année, complétés par la table IGN `RPG.2022:codes_cultures`).
- **Aucune dépendance** au runtime. Fonctionne avec Node (ESM et CJS), dans le navigateur, avec les bundlers, dans un nœud Code n8n, avec Deno et Bun.
- Le dictionnaire est en **YAML lisible**. Il est compilé en JSON et en CSV, réutilisables hors JavaScript (Python, SQL, QGIS).
- Chaque donnée a une source citée dans `data/<année>/SOURCES.md`.

## Installation

```sh
npm install @osfarm/codes-pac
```

## Utilisation

```js
import { getCulture, getDerobee, getPrecision, decodeParcelle, searchCultures } from '@osfarm/codes-pac';

getCulture('BTH');
// {
//   type: 'culture', code: 'BTH', libelle: 'Blé tendre d’hiver',
//   chapitre: { numero: '1.1', libelle: 'Céréales et pseudo-céréales' },
//   categorie_surface: 'TA', categorie_ecoregime: 'TA – Céréales d’hiver',
//   precisions: { '001': 'Récolte en grains', '002': 'Récolte plante entière' },
//   groupe_rpg: { type: 'groupe', code: 1, libelle: 'Blé tendre', annee: 2025, … },
//   hors_notice: false, note: null,
//   annee: 2026, annee_demandee: null
// }

getCulture('XYZ');                        // null : jamais d’exception sur un code inconnu
getDerobee('DPH', { annee: 2024 });       // { code: 'DPH', libelle: 'Phacélie', annee: 2024, … }
getPrecision('PPH', '002');               // { libelle: 'Prairie essentiellement pâturée', … }
searchCultures('ble tendre');             // [BTH, BTP] : insensible à la casse et aux accents

decodeParcelle({ CODE_CULTU: 'BTH', CODE_GROUP: '1', CULTURE_D1: 'DPH', CULTURE_D2: 'DVS' }, { annee: 2024 });
// { culture: {…BTH}, groupe: {…1}, derobee_1: {…Phacélie}, derobee_2: {…Vesce}, inconnus: [] }
```

### API

| Fonction | Renvoie |
|---|---|
| `getCulture(code, { annee? })` | culture principale ou `null` |
| `getDerobee(code, { annee? })` | culture dérobée ou `null` |
| `isDerobee(code, { annee? })` | `boolean` |
| `getGroupe(codeGroupe, { annee? })` | groupe RPG (`CODE_GROUP`, ex. `18` → « Prairies permanentes ») ou `null` |
| `getPrecision(culture, precision, { annee? })` | libellé d’un code précision ou `null`. Le même code n’a pas le même sens d’une culture à l’autre : `001` vaut « Récolte en grains » pour BTH et « Prairie essentiellement de fauche » pour PPH. |
| `decodeParcelle(parcelle, { annee? })` | `{ culture, groupe, derobee_1, derobee_2, inconnus }`. Les noms de champs RPG sont acceptés en majuscules ou en minuscules. |
| `searchCultures(texte, { annee?, limite? })` | cultures dont le libellé contient les mots cherchés, ou dont le code correspond |
| `anneesDisponibles()` | `[2015, 2016, …, 2026]` |
| `donneesAnnee(annee)` | données brutes d’une campagne |

**Choix de la campagne.** Chaque résultat indique la campagne utilisée (`annee`) et celle demandée (`annee_demandee`).

- **Sans `annee`** : recherche de la campagne la plus récente vers la plus ancienne ; la première qui connaît le code l’emporte. Par exemple, `getDerobee('DPH')` renvoie 2025, car les dérobées 2026 ne sont pas encore publiées par l’IGN.
- **Avec `annee`** : cette campagne, ou la plus proche en dessous si elle n’est pas couverte (2030 → 2026). Une année antérieure à toutes prend la plus ancienne.
- **De 2015 à 2022** : un code absent de la campagne demandée est cherché dans les campagnes suivantes, jusqu’à 2023. Voir ci-dessous.
- Quand l’IGN n’a pas encore publié les groupes RPG d’une campagne, `groupe_rpg` vient de la campagne précédente, avec son année dans `groupe_rpg.annee`.

### Campagnes 2015 à 2022

Avant 2023, le RPG utilise une autre nomenclature : 352 codes, dont 225 n’existent plus depuis 2023, par exemple `J6S` (jachère de 6 ans ou plus déclarée comme surface d’intérêt écologique), `MIE` (maïs ensilage), `FF5`/`FF6`… et les codes « semé tardivement ». Certains codes ont aussi changé de sens en 2023 :

```js
getCulture('JNO', { annee: 2020 }).libelle;   // 'Jachère noire'
getCulture('JNO', { annee: 2024 }).libelle;   // 'Jachère sanitaire imposée par l’administration'
getCulture('MPC', { annee: 2020 }).libelle;   // 'Mélange de protéagineux (…) prépondérants semés avant le 31/05 et de céréales'
getCulture('J6P', { annee: 2017 }).categorie_surface;   // 'CP' (fichier data.gouv 2017)
getCulture('J6P', { annee: 2021 }).categorie_surface;   // 'PP'
getCulture('MIE');                            // sans année : dernière campagne qui le connaît (annee: 2022)
```

Chaque campagne de 2015 à 2022 vient du fichier `n-cultures-<année>.ods` du jeu data.gouv « Codes cultures PAC » : libellé et catégorie de surface de l’année, chapitre à partir de 2020, cultures dérobées en 2021 et 2022. Elle est complétée par la table IGN `RPG.2022:codes_cultures` :

- **Groupe RPG** : celui de la table IGN, qui est la grille utilisée dans les parcelles du RPG dès 2015. Les fichiers 2015-2019 donnent une autre grille, qui n’est pas reprise.
- **Codes absents du fichier de l’année** : ajoutés depuis la table IGN, avec `hors_notice: true`.
- **Catégorie de surface absente** du fichier (vide ou « -- », surtout pour les cultures des DOM) : déduite du groupe RPG. `TA` pour les groupes 1 à 16 et 19, `PP` pour 17 et 18, `CP` pour 20 à 23 et 26 ; `null` pour 24, 25 et 28, qui mêlent plusieurs catégories.

Ces campagnes n’ont ni catégorie écorégime ni précisions. Avant 2021, les dérobées viennent de la campagne 2021. Un code inconnu de la campagne demandée est cherché dans les suivantes, jusqu’à 2023 : le champ `annee` du résultat indique la campagne utilisée.

### Ne charger qu’une campagne

Le point d’entrée principal embarque toutes les campagnes (environ 640 ko non compressé, 75 ko en gzip). Pour n’en charger qu’une (environ 55 ko) :

```js
import { getCulture } from '@osfarm/codes-pac/2025';
import type { CodeCulture2025 } from '@osfarm/codes-pac/2025'; // 'AAR' | 'ACP' | … : autocomplétion des codes
```

### CommonJS

```js
const { getCulture } = require('@osfarm/codes-pac');
```

### Navigateur

Chaque point d’entrée est un module ESM autonome, sans import :

```html
<script type="module">
  import { getCulture } from 'https://cdn.jsdelivr.net/npm/@osfarm/codes-pac@0.1.0/dist/annees/2025.js';
  console.log(getCulture('PPH').libelle);
</script>
```

### Deno, Bun

```js
import { getCulture } from 'npm:@osfarm/codes-pac';     // Deno
import { getCulture } from '@osfarm/codes-pac';         // Bun
```

### Ligne de commande

```sh
# installé dans le projet : npx codes-pac … ; sinon :
npx @osfarm/codes-pac DPH BTH 18 --annee 2024
# DPH  Phacélie            (culture dérobée, 2024)
# BTH  Blé tendre d’hiver  (TA · TA – Céréales d’hiver · groupe 1 Blé tendre, 2024)
# 18   Prairies permanentes (groupe RPG, 2024)
npx @osfarm/codes-pac --cherche "prairie temporaire"
npx @osfarm/codes-pac PPH --json
```

## Hors JavaScript : Python, SQL, QGIS

Le package publié contient, pour chaque campagne :

| Fichier | Contenu |
|---|---|
| `dist/data/<année>.json` | tout : cultures, dérobées, groupes, chapitres, corrections |
| `dist/data/<année>.csv` | une ligne par code (cultures et dérobées, colonne `type`) |
| `dist/data/<année>-precisions.csv` | `culture,code_precision,libelle` |
| `dist/data/<année>-groupes.csv` | `code_groupe,libelle` |
| `data/<année>/*.yml` | la source YAML |

Python :

```python
import json, urllib.request

url = "https://cdn.jsdelivr.net/npm/@osfarm/codes-pac@0.1.0/dist/data/2024.json"
data = json.load(urllib.request.urlopen(url))   # ou open("node_modules/@osfarm/codes-pac/dist/data/2024.json")

def libelle(code):
    c = data["cultures"].get(code) or data["derobees"].get(code)
    return c["libelle"] if c else None

libelle("PPH")   # 'Prairie de 6 ans et plus (couvert herbacé)'
```

QGIS ou SQL : charger `2024.csv` comme table et faire une jointure entre `code` et le champ `CODE_CULTU` (ou `CULTURE_D1`) de la couche RPG.

## Structure des données

```
data/
  schema/                 # schémas JSON (validés en CI)
  2015/ … 2022/           # campagnes d’avant 2023 (campagne.yml : historique: true)
  2023/ 2024/ 2025/ 2026/ # un dossier complet par campagne, sans héritage
    cultures.yml          # cultures principales, avec leurs précisions
    derobees.yml          # cultures dérobées (RPG : CULTURE_D1, CULTURE_D2)
    groupes.yml           # groupes de cultures du RPG (CODE_GROUP)
    chapitres.yml         # chapitres de la notice
    SOURCES.md            # sources, URL, dates, écarts relevés
```

Extrait de `data/2025/cultures.yml` :

```yaml
PPH:
  libelle: Prairie de 6 ans et plus (couvert herbacé)
  chapitre: '1.6'
  categorie_surface: PP
  categorie_ecoregime: PP
  precisions:
    '001': Prairie essentiellement de fauche
    '002': Prairie essentiellement pâturée
    '003': Prairie avec engagement MAEC souscrit avant 2023 et anciennement déclarée PRL
    '004': Prairie fauchée et pâturée
  groupe_rpg: 18
```

- `categorie_surface` : `TA` terre arable, `PP` prairie ou pâturage permanent, `CP` culture permanente, `TA/CP` et `TA/CP/PP` (cultures en inter-rangs), `SB` surface boisée, `NA` non admissible, `SELON_PARCELLE` (bordures, bandes tampons).
- `hors_notice: true` : code présent dans les tables IGN du RPG mais absent de la notice (ex. `CSE`, chanvre sans étiquette conforme).
- `corrections` : écart constaté entre le fichier data.gouv et la notice PDF, avec la valeur d’origine et sa justification.

`git diff --no-index data/2025 data/2026` montre exactement ce qui change d’une campagne à l’autre.

## Contribuer

Une erreur de libellé ? Pas besoin d’être développeur :

1. Ouvrir le fichier `data/<année>/cultures.yml` sur GitHub et cliquer sur le crayon (« Edit »).
2. Corriger la valeur. Si elle vient du fichier data.gouv, ajouter un bloc `corrections` avec la page de la notice : voir [MAINTENANCE.md](MAINTENANCE.md).
3. « Propose changes », puis ouvrir la pull request. La CI vérifie le fichier.

Pour ajouter une campagne : [MAINTENANCE.md](MAINTENANCE.md), qui décrit le calendrier, les commandes et les points à relire.

```sh
npm install
npm run validate   # schéma + cohérence des YAML
npm test
npm run build
```

## Sources et licences

Les données viennent de sources publiques. Le détail par campagne, avec URL et date de récupération, est dans `data/<année>/SOURCES.md`.

- **Codes cultures PAC**, data.gouv.fr (DRAAF Auvergne-Rhône-Alpes / SSP, puis MAASA/SSP) : https://www.data.gouv.fr/fr/datasets/codes-cultures-pac/. Licence Ouverte.
- **Notices telepac « Cultures et précisions »**, ministère de l’Agriculture : https://www.telepac.agriculture.gouv.fr/. Ces notices servent de vérification et de source pour les précisions 2023-2024.
- **Registre parcellaire graphique**, IGN : tables de référence REF_CULTURES_GROUPES_CULTURES et REF_CULTURES_DEROBEES, couche WFS `RPG.2022:codes_cultures` (nomenclature 2015-2022, pour les groupes et les codes absents des fichiers data.gouv), descriptif de contenu RPG 3.0 (https://data.geopf.fr/annexes/ressources/documentation/). Licence Ouverte v2.0.

Les données dérivées (`data/`, `dist/data/`) sont diffusées aux conditions de la **Licence Ouverte / Open Licence** d’Etalab, avec mention des sources ci-dessus.

Le code est sous licence **MIT** (voir [LICENSE](LICENSE)).
