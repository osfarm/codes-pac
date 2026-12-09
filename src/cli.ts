// npx codes-pac DPH [BTH 18 …] [--annee 2024] [--json]
import { anneesDisponibles, getCulture, getDerobee, getGroupe, searchCultures } from './index.js';

const args = process.argv.slice(2);
let annee: number | undefined;
let json = false;
let recherche: string | undefined;
const codes: string[] = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--annee' || a === '-a') annee = Number(args[++i]);
  else if (a.startsWith('--annee=')) annee = Number(a.slice(8));
  else if (a === '--json') json = true;
  else if (a === '--cherche' || a === '-c') recherche = args[++i];
  else if (a === '--help' || a === '-h') codes.length = 0;
  else codes.push(a);
}

if ((!codes.length && !recherche) || args.includes('--help') || args.includes('-h') || Number.isNaN(annee)) {
  console.log(`Usage : codes-pac <code…> [--annee AAAA] [--json]
        codes-pac --cherche "blé tendre" [--annee AAAA]

  <code>   code culture (BTH), code dérobée (DPH) ou numéro de groupe RPG (18)
Campagnes disponibles : ${anneesDisponibles().join(', ')}`);
  process.exit(codes.length || recherche ? 1 : 0);
}

const options = { annee };
const resultats = recherche
  ? searchCultures(recherche, options)
  : codes.map((c) => (/^\d+$/.test(c) ? getGroupe(c, options) : (getCulture(c, options) ?? getDerobee(c, options))));

if (recherche && !resultats.length && !json) {
  console.log(`Aucune culture principale ne correspond à « ${recherche} ».`);
  process.exit(2);
}
if (json) {
  console.log(JSON.stringify(recherche ? resultats : resultats.length === 1 ? resultats[0] : resultats, null, 2));
} else {
  resultats.forEach((r, i) => {
    if (!r) return console.log(`${codes[i]}\tinconnu`);
    if (r.type === 'groupe') return console.log(`${r.code}\t${r.libelle}\t(groupe RPG, ${r.annee})`);
    const details =
      r.type === 'culture'
        ? [r.categorie_surface, r.categorie_ecoregime, r.groupe_rpg ? `groupe ${r.groupe_rpg.code} ${r.groupe_rpg.libelle}` : null]
            .filter(Boolean)
            .join(' · ')
        : 'culture dérobée';
    console.log(`${r.code}\t${r.libelle}\t(${details}, ${r.annee})`);
  });
}
process.exit(resultats.some((r) => !r) ? 2 : 0);
