# Maintenance annuelle

Chaque campagne PAC a son dossier complet `data/<année>/`, sans héritage entre années. Ajouter une campagne revient à **une commande d’import, puis une relecture du diff**.

## Calendrier

| Quand | Quoi | Où |
|---|---|---|
| Mars-avril de la campagne N | Notice telepac « Dossier PAC N – Cultures et précisions » (PDF) | `https://www.telepac.agriculture.gouv.fr/telepac/pdf/tas/N/Dossier-PAC-N_notice_cultures-precisions.pdf` |
| Avril-août de N | Fichier `n-cultures-N.ods` du jeu « Codes cultures PAC » | https://www.data.gouv.fr/fr/datasets/codes-cultures-pac/ |
| Fin N ou début N+1 | Tables IGN du RPG N : groupes de cultures et dérobées | `https://data.geopf.fr/annexes/ressources/documentation/REF_CULTURES_GROUPES_CULTURES_N.csv` et `…/REF_CULTURES_DEROBEES_N.csv` (liens dans l’annexe A du descriptif RPG) |

On peut publier une version dès que l’ODS est disponible. Les groupes RPG et les dérobées de N restent alors vides, et l’API se replie sur la campagne précédente en indiquant son année. Il suffit de compléter quand l’IGN publie ses tables.

## Pas à pas

### 1. Créer le dossier de la campagne

```sh
npm run nouvelle-annee -- 2027
```

La commande copie `cultures.yml` et `chapitres.yml` de la dernière campagne (notes et corrections comprises), remet `groupe_rpg` à `null`, vide `derobees.yml` et `groupes.yml`, crée un `SOURCES.md` à compléter et ajoute le point d’entrée `@osfarm/codes-pac/2027` dans `package.json`.

### 2. Importer le fichier data.gouv

```sh
npm run import -- 2027 ~/Téléchargements/n-cultures-2027.ods
# simulation, sans rien écrire :
npm run import -- 2027 ~/Téléchargements/n-cultures-2027.ods --dry-run
```

L’import lit les feuilles `n_cultures_2027`, `precisions_2027` et `taillis_2027` (si elles existent), puis affiche un résumé :

- **Ajoutés / Supprimés** : nouveaux codes, codes disparus ;
- **Modifiés** : chaque champ qui change, avant → après ;
- **À relire** : conflits avec des corrections manuelles, précisions absentes de la source, incohérences de la source.

Un `.csv` avec les mêmes colonnes que la feuille `n_cultures` (`code_culture;nom_culture;num_chapitre;nom_chapitre;categorie_surf_agricole;categorie_ecoregime`) est aussi accepté.

### 3. Relire contre la notice PDF

```sh
git diff -- data/2027
git diff --no-index data/2026 data/2027   # ce qui change d’une campagne à l’autre
```

Ouvrir la notice PDF et vérifier en priorité :

1. les **libellés modifiés**. L’ODS est une ressaisie de la notice, et l’ODS 2026 contenait des erreurs, par exemple « Blé tendre » au lieu de « Blé tendre d’hiver » ;
2. les **précisions** : codes ajoutés, retirés ou renumérotés (par exemple AAR et AME en 2025) ;
3. les **catégories** de surface et d’écorégime ;
4. la **liste des variétés de chanvre** (partie 2.1), qui s’allonge chaque année.

Quand l’ODS se trompe, on corrige le YAML et on **consigne la correction** pour que les imports suivants la conservent :

```yaml
BTH:
  libelle: Blé tendre d’hiver
  # …
  corrections:
    libelle:
      valeur_source: Blé tendre          # ce que dit l’ODS
      motif: Notice telepac 2026, p. 2, « Blé tendre d’hiver ».
```

Le chemin corrigé peut être `libelle`, `chapitre`, `categorie_surface`, `categorie_ecoregime`, `precisions` ou `precisions.<code>`. Au réimport, si l’ODS vaut toujours `valeur_source`, la correction est conservée. Si l’ODS a été corrigé, la correction est retirée automatiquement. Si l’ODS a changé autrement, l’import le signale dans « À relire ».

Le champ `note` sert aux commentaires utiles ; il n’est jamais écrasé.

### 4. Compléter `SOURCES.md`

URL exactes, dates de publication et de récupération, écarts relevés. **Une donnée sans source n’entre pas dans le dépôt.** Une valeur incertaine reste à `null`, avec une `note`.

### 5. Plus tard : tables IGN du RPG

```sh
npm run import -- 2027 --groupes-ign REF_CULTURES_GROUPES_CULTURES_2027.csv \
                      --derobees-ign REF_CULTURES_DEROBEES_2027.csv
```

- `--groupes-ign` remplit `groupe_rpg` pour chaque culture, réécrit `groupes.yml` et ajoute les codes du RPG absents de la notice (ex. `CSE`) avec `hors_notice: true`.
- `--derobees-ign` réécrit `derobees.yml`. Les tables IGN récentes sont sans accents : quand un libellé est identique, aux accents près, à celui d’une campagne précédente, l’import reprend le libellé accentué.

### 6. Valider, tester, publier

```sh
npm run validate   # schéma JSON + références croisées (chapitres, groupes, tri, doublons)
npm test
npm run build
```

Ouvrir une PR. La CI relance validation, lint, tests et build.

## Campagnes 2015 à 2022

Ces campagnes ne bougent plus. Chacune vient du fichier `n-cultures-<année>.ods` du jeu data.gouv, complété par la table IGN `RPG.2022:codes_cultures` (groupes RPG, codes absents du fichier, catégorie de surface manquante déduite du groupe). Leur `campagne.yml` vaut `historique: true` : la validation y accepte des codes sans chapitre ni catégorie, et l’API cherche dans les campagnes suivantes un code qu’elles ne connaissent pas. Pour les régénérer :

```sh
curl -o codes_cultures_2022.json "https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=RPG.2022:codes_cultures&OUTPUTFORMAT=application/json&COUNT=5000"
npm run import-historique -- 2018 n-cultures-2018.ods --codes-ign codes_cultures_2022.json --dry-run
npm run import-historique -- 2018 n-cultures-2018.ods --codes-ign codes_cultures_2022.json
```

Les URL exactes de chaque fichier sont dans `data/<année>/SOURCES.md`. Les règles de déduction de la catégorie sont dans `CATEGORIE_PAR_GROUPE` (`scripts/import-historique.mjs`) ; chaque déduction faite sur un code du fichier est consignée dans un bloc `corrections`. Les champs `note` sont conservés.

## D’où viennent les données ?

| Donnée | Source | Saisie |
|---|---|---|
| Codes, libellés, chapitres, catégories de surface et d’écorégime | ODS data.gouv (ressaisie de la notice) | `import` |
| Précisions | ODS data.gouv, feuille `precisions_N` (depuis 2025) ; avant, notice PDF | `import` ; pour 2023-2024, report manuel depuis la notice |
| Variétés de chanvre, essences TCR | Notice, partie 2 ; ODS 2025+ | idem |
| Dérobées 2023-2024 | ODS (chapitre 3) = notice, partie 3 « Liste cultures dérobées pour la BCAE8 » | `import` |
| Dérobées 2025+ | Plus de liste dans la notice ni dans l’ODS : table IGN `REF_CULTURES_DEROBEES_N` | `import --derobees-ign` |
| Groupes RPG (`CODE_GROUP`) | Table IGN `REF_CULTURES_GROUPES_CULTURES_N` (pas dans le jeu data.gouv) | `import --groupes-ign` |

## Normalisations appliquées par l’import

- `categorie_surface` : `TA`, `PP`, `CP`, `TA/CP` (« TA CP » dans la source), `TA/CP/PP`, `SB`, `NA` ; « Selon la catégorie de la parcelle associée » et « Selon parcelle » → `SELON_PARCELLE`. Une valeur inconnue arrête l’import : ajouter le cas dans `scripts/lib/normalisation.mjs` et dans `data/schema/cultures.schema.json`.
- `categorie_ecoregime` : texte de la source, avec le tiret séparateur ` - ` normalisé en ` – `. Une nouvelle valeur doit être ajoutée à l’énumération du schéma.
- Libellés : seuls les espaces multiples sont réduits. Apostrophes, accents et casse sont conservés tels que dans la source.

## Vocabulaire des fichiers

| Fichier | Contenu |
|---|---|
| `cultures.yml` | code → `libelle`, `chapitre`, `categorie_surface`, `categorie_ecoregime`, `precisions`, `groupe_rpg`, `hors_notice`, `note`, `corrections` |
| `derobees.yml` | code → `libelle`, `hors_notice`, `note` |
| `groupes.yml` | `CODE_GROUP` → libellé |
| `chapitres.yml` | numéro de chapitre de la notice → intitulé |
| `SOURCES.md` | sources, URL, dates, écarts |
| `campagne.yml` | facultatif : `historique: true` pour une campagne d’avant 2023 (2015-2022) |

Les schémas sont dans `data/schema/`. Après une modification à la main, `npm run validate` indique le fichier, le code et le champ en erreur.
