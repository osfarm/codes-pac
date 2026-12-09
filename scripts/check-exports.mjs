#!/usr/bin/env node
// Vérifie après le build que chaque point d’entrée déclaré dans package.json existe,
// et que chaque campagne de data/ a son point d’entrée « @osfarm/codes-pac/<année> ».
import fs from 'node:fs';
import path from 'node:path';
import { anneesDisponibles, RACINE } from './lib/donnees.mjs';

const pkg = JSON.parse(fs.readFileSync(path.join(RACINE, 'package.json'), 'utf8'));
const manquants = [];
const parcourir = (v) => {
  if (typeof v === 'string') {
    if (!v.includes('*') && !fs.existsSync(path.join(RACINE, v))) manquants.push(v);
  } else if (v && typeof v === 'object') Object.values(v).forEach(parcourir);
};
parcourir(pkg.exports);
for (const a of anneesDisponibles()) if (!pkg.exports[`./${a}`]) manquants.push(`exports["./${a}"] dans package.json`);
for (const a of anneesDisponibles()) if (!fs.existsSync(path.join(RACINE, 'dist', 'data', `${a}.json`))) manquants.push(`dist/data/${a}.json`);
if (manquants.length) {
  console.error(`✖ Points d’entrée manquants :\n  ${manquants.join('\n  ')}`);
  process.exit(1);
}
console.log('✔ Points d’entrée du package présents');
