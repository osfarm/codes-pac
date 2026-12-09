#!/usr/bin/env node
// Crée data/<année>/ à partir de la dernière campagne disponible, comme point de départ.
//
//   npm run nouvelle-annee -- 2027 [--depuis 2026]
//
// Ce qui est copié : cultures.yml (avec notes, corrections et précisions) et chapitres.yml.
// Ce qui est remis à zéro : groupe_rpg (null), entrées « hors notice », derobees.yml et groupes.yml.
// Ces données viennent des tables IGN du RPG, publiées plus tard que la notice (voir MAINTENANCE.md).
import fs from 'node:fs';
import path from 'node:path';
import { anneesDisponibles, lire, ecrire, DOSSIER_DATA, RACINE } from './lib/donnees.mjs';

const args = process.argv.slice(2);
const annee = Number(args.find((a) => /^\d{4}$/.test(a)));
const iDepuis = args.indexOf('--depuis');
const annees = anneesDisponibles();
const depuis = iDepuis >= 0 ? Number(args[iDepuis + 1]) : annees[annees.length - 1];

if (!annee) {
  console.error('Usage : npm run nouvelle-annee -- <année> [--depuis <année existante>]');
  process.exit(1);
}
if (!annees.includes(depuis)) {
  console.error(`✖ Année de départ ${depuis} introuvable dans data/ (disponibles : ${annees.join(', ') || 'aucune'}).`);
  process.exit(1);
}
const cible = path.join(DOSSIER_DATA, String(annee));
if (fs.existsSync(cible)) {
  console.error(`✖ ${path.relative(RACINE, cible)} existe déjà.`);
  process.exit(1);
}

const cultures = {};
for (const [code, e] of Object.entries(lire(depuis, 'cultures'))) {
  if (e.hors_notice) continue;
  cultures[code] = { ...e, groupe_rpg: null };
}
ecrire(annee, 'cultures', cultures);
ecrire(annee, 'chapitres', lire(depuis, 'chapitres'));
ecrire(annee, 'derobees', {});
ecrire(annee, 'groupes', {});

fs.writeFileSync(
  path.join(cible, 'SOURCES.md'),
  `# Sources – campagne ${annee}

> Dossier créé par \`npm run nouvelle-annee -- ${annee}\` à partir de \`data/${depuis}\`.
> Compléter chaque ligne ci-dessous ; une donnée sans source n’a rien à faire ici.

| Fichier | Source | URL | Récupéré le |
|---|---|---|---|
| \`cultures.yml\`, \`chapitres.yml\` | Jeu data.gouv « Codes cultures PAC », fichier \`n-cultures-${annee}.ods\` | À COMPLÉTER | À COMPLÉTER |
| Vérification | Notice telepac « Dossier PAC ${annee} – Cultures et précisions » | https://www.telepac.agriculture.gouv.fr/telepac/pdf/tas/${annee}/Dossier-PAC-${annee}_notice_cultures-precisions.pdf | À COMPLÉTER |
| \`groupe_rpg\`, \`groupes.yml\` | IGN, table REF_CULTURES_GROUPES_CULTURES_${annee} (pas encore publiée à la création du dossier) | https://data.geopf.fr/annexes/ressources/documentation/REF_CULTURES_GROUPES_CULTURES_${annee}.csv | – |
| \`derobees.yml\` | IGN, table REF_CULTURES_DEROBEES_${annee} (pas encore publiée à la création du dossier) | https://data.geopf.fr/annexes/ressources/documentation/REF_CULTURES_DEROBEES_${annee}.csv | – |

## Écarts relevés entre les sources

- À COMPLÉTER (voir \`corrections\` dans \`cultures.yml\`).
`,
);

// Point d’entrée « @osfarm/codes-pac/<année> » dans package.json.
const fPkg = path.join(RACINE, 'package.json');
const pkg = JSON.parse(fs.readFileSync(fPkg, 'utf8'));
const exportsTries = {};
for (const [k, v] of Object.entries(pkg.exports)) {
  exportsTries[k] = v;
  if (k === `./${annees[annees.length - 1]}` || (k === '.' && !annees.length)) {
    for (const a of [...annees, annee].sort().filter((a) => !pkg.exports[`./${a}`])) {
      exportsTries[`./${a}`] = {
        import: { types: `./dist/annees/${a}.d.ts`, default: `./dist/annees/${a}.js` },
        require: { types: `./dist/annees/${a}.d.cts`, default: `./dist/annees/${a}.cjs` },
      };
    }
  }
}
pkg.exports = exportsTries;
fs.writeFileSync(fPkg, `${JSON.stringify(pkg, null, 2)}\n`);

console.log(`✔ data/${annee}/ créé à partir de data/${depuis}/ (${Object.keys(cultures).length} cultures).`);
console.log(`✔ package.json : point d’entrée « @osfarm/codes-pac/${annee} » ajouté.`);
console.log(`\nÉtape suivante : npm run import -- ${annee} <n-cultures-${annee}.ods>`);
