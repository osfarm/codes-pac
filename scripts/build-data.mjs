#!/usr/bin/env node
// Compile data/<année>/*.yml :
//   - src/generated/donnees-<année>.ts : données + type union des codes (pour l’autocomplétion)
//   - src/generated/annee-<année>.ts   : point d’entrée « @osfarm/codes-pac/<année> »
//   - src/generated/toutes.ts          : toutes les campagnes (point d’entrée principal)
//   - dist/data/<année>.json, <année>.csv, <année>-precisions.csv, <année>-groupes.csv, index.json
// Option --ts-only : ne génère que src/generated (tests, lint).
import fs from 'node:fs';
import path from 'node:path';
import { anneesDisponibles, lireAnnee, lireCampagne, RACINE } from './lib/donnees.mjs';
import { validerAnnee, creerValidateurs } from './validate.mjs';

const tsSeulement = process.argv.includes('--ts-only');
const GEN = path.join(RACINE, 'src', 'generated');
const DIST = path.join(RACINE, 'dist', 'data');

const annees = anneesDisponibles();
if (!annees.length) throw new Error('Aucune année dans data/');

const validateurs = creerValidateurs();
const erreurs = annees.flatMap((a) => validerAnnee(a, validateurs).map((e) => `${a} : ${e}`));
if (erreurs.length) {
  console.error(`✖ Données invalides, lancer « npm run validate » :\n  ${erreurs.join('\n  ')}`);
  process.exit(1);
}

fs.rmSync(GEN, { recursive: true, force: true });
fs.mkdirSync(GEN, { recursive: true });
if (!tsSeulement) {
  fs.rmSync(path.join(RACINE, 'dist'), { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });
}

const ENTETE = '// Fichier généré par scripts/build-data.mjs à partir de data/ : ne pas modifier.\n';
const union = (codes) => (codes.length ? codes.map((c) => `'${c}'`).join(' | ') : 'never');

/** Données runtime : sans les champs de maintenance (corrections). */
function runtime(annee, brut) {
  const cultures = {};
  for (const [code, e] of Object.entries(brut.cultures)) {
    const { corrections: _c, ...reste } = e;
    cultures[code] = reste;
  }
  const derobees = {};
  for (const [code, e] of Object.entries(brut.derobees)) {
    const { corrections: _c, ...reste } = e;
    derobees[code] = reste;
  }
  const historique = lireCampagne(annee).historique === true ? { historique: true } : {};
  return { annee, ...historique, cultures, derobees, groupes: brut.groupes, chapitres: brut.chapitres };
}

const csv = (lignes) =>
  `${lignes
    .map((l) =>
      l
        .map((v) => {
          const s = v === null || v === undefined ? '' : String(v);
          return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(','),
    )
    .join('\n')}\n`;

for (const annee of annees) {
  const brut = lireAnnee(annee);
  const d = runtime(annee, brut);
  const codesC = Object.keys(d.cultures).sort();
  const codesD = Object.keys(d.derobees).sort();

  fs.writeFileSync(
    path.join(GEN, `donnees-${annee}.ts`),
    `${ENTETE}import type { DonneesAnnee } from '../types.js';\n\n` +
      `/** Codes cultures principales de la campagne ${annee}. */\nexport type CodeCulture${annee} = ${union(codesC)};\n\n` +
      `/** Codes cultures dérobées de la campagne ${annee}. */\nexport type CodeDerobee${annee} = ${union(codesD)};\n\n` +
      `export const donnees${annee}: DonneesAnnee = ${JSON.stringify(d)};\n`,
  );
  fs.writeFileSync(
    path.join(GEN, `annee-${annee}.ts`),
    `${ENTETE}// Point d’entrée « @osfarm/codes-pac/${annee} » : ne charge que la campagne ${annee}.\n` +
      `import { creerApi } from '../core.js';\nimport { donnees${annee} } from './donnees-${annee}.js';\n` +
      `import type { Culture, Derobee, Options, Precision } from '../types.js';\n` +
      `import type { CodeCulture${annee}, CodeDerobee${annee} } from './donnees-${annee}.js';\n\n` +
      `export type { CodeCulture${annee}, CodeDerobee${annee} };\nexport type * from '../types.js';\n` +
      `export { normaliser } from '../core.js';\n\n` +
      `const api = creerApi([donnees${annee}]);\n\n` +
      `/** Données brutes de la campagne ${annee}. */\nexport const donnees = donnees${annee};\nexport const annee = ${annee};\n\n` +
      `export const getCulture: (code: CodeCulture${annee} | (string & {}), options?: Options) => Culture | null = api.getCulture;\n` +
      `export const getDerobee: (code: CodeDerobee${annee} | (string & {}), options?: Options) => Derobee | null = api.getDerobee;\n` +
      `export const getPrecision: (culture: CodeCulture${annee} | (string & {}), precision: string | number, options?: Options) => Precision | null = api.getPrecision;\n` +
      `export const { isDerobee, getGroupe, decodeParcelle, searchCultures, anneesDisponibles, donneesAnnee } = api;\n`,
  );

  if (!tsSeulement) {
    fs.writeFileSync(path.join(DIST, `${annee}.json`), `${JSON.stringify({ annee, ...lireCampagne(annee), ...brut })}\n`);
    const lignes = [
      ['type', 'code', 'libelle', 'chapitre', 'chapitre_libelle', 'categorie_surface', 'categorie_ecoregime', 'groupe_rpg', 'groupe_rpg_libelle', 'nb_precisions', 'hors_notice', 'note'],
    ];
    for (const code of codesC) {
      const e = d.cultures[code];
      lignes.push([
        'culture', code, e.libelle, e.chapitre, e.chapitre ? d.chapitres[e.chapitre] : null, e.categorie_surface,
        e.categorie_ecoregime, e.groupe_rpg, e.groupe_rpg !== null ? d.groupes[e.groupe_rpg] : null,
        Object.keys(e.precisions ?? {}).length, e.hors_notice ? 1 : 0, e.note,
      ]);
    }
    for (const code of codesD) {
      const e = d.derobees[code];
      lignes.push(['derobee', code, e.libelle, null, null, null, null, null, null, 0, e.hors_notice ? 1 : 0, e.note]);
    }
    fs.writeFileSync(path.join(DIST, `${annee}.csv`), csv(lignes));
    const prec = [['culture', 'code_precision', 'libelle']];
    for (const code of codesC) {
      for (const p of Object.keys(d.cultures[code].precisions ?? {}).sort()) prec.push([code, p, d.cultures[code].precisions[p]]);
    }
    fs.writeFileSync(path.join(DIST, `${annee}-precisions.csv`), csv(prec));
    fs.writeFileSync(
      path.join(DIST, `${annee}-groupes.csv`),
      csv([['code_groupe', 'libelle'], ...Object.entries(d.groupes).map(([k, v]) => [k, v])]),
    );
  }
}

fs.writeFileSync(
  path.join(GEN, 'toutes.ts'),
  `${ENTETE}${annees.map((a) => `import { donnees${a} } from './donnees-${a}.js';`).join('\n')}\n` +
    `${annees.map((a) => `import type { CodeCulture${a}, CodeDerobee${a} } from './donnees-${a}.js';`).join('\n')}\n\n` +
    `export const TOUTES_LES_ANNEES = [${annees.map((a) => `donnees${a}`).join(', ')}];\n` +
    `export type Annee = ${annees.join(' | ')};\n` +
    `export type CodeCulture = ${annees.map((a) => `CodeCulture${a}`).join(' | ')};\n` +
    `export type CodeDerobee = ${annees.map((a) => `CodeDerobee${a}`).join(' | ')};\n` +
    `export type { ${annees.map((a) => `CodeCulture${a}, CodeDerobee${a}`).join(', ')} };\n`,
);

if (!tsSeulement) {
  fs.writeFileSync(path.join(DIST, 'index.json'), `${JSON.stringify({ annees })}\n`);
}
console.log(`✔ ${annees.length} campagnes compilées (${annees.join(', ')})${tsSeulement ? ' – sources TS uniquement' : ''}`);
