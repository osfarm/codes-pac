#!/usr/bin/env node
// Importe la nomenclature historique du RPG (2015-2022) depuis la table IGN RPG.2022:codes_cultures.
//
//   curl -o codes_cultures_2022.json "https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=RPG.2022:codes_cultures&OUTPUTFORMAT=application/json&COUNT=5000"
//   npm run import-historique -- 2022 codes_cultures_2022.json [--dry-run]
//
// Écrit data/<année>/cultures.yml, groupes.yml, chapitres.yml (vide), derobees.yml (vide) et campagne.yml.
// La table ne donne que code, libellé et groupe. La catégorie de surface est déduite du groupe RPG
// (TA, PP ou CP, sinon null) : voir CATEGORIE_PAR_GROUPE. Les champs « note » existants sont conservés.
import fs from 'node:fs';
import { lire, ecrire, cheminFichier } from './lib/donnees.mjs';

/**
 * Catégorie de surface déduite du groupe RPG. Les groupes 24, 25 et 28 mêlent plusieurs catégories :
 * leurs codes restent à null.
 */
export const CATEGORIE_PAR_GROUPE = {
  1: 'TA', // Blé tendre
  2: 'TA', // Maïs grain et ensilage
  3: 'TA', // Orge
  4: 'TA', // Autres céréales
  5: 'TA', // Colza
  6: 'TA', // Tournesol
  7: 'TA', // Autres oléagineux
  8: 'TA', // Protéagineux
  9: 'TA', // Plantes à fibres
  11: 'TA', // Gel (surfaces gelées sans production)
  14: 'TA', // Riz
  15: 'TA', // Légumineuses à grains
  16: 'TA', // Fourrage
  17: 'PP', // Estives et landes
  18: 'PP', // Prairies permanentes
  19: 'TA', // Prairies temporaires
  20: 'CP', // Vergers
  21: 'CP', // Vignes
  22: 'CP', // Fruits à coque
  23: 'CP', // Oliviers
  26: 'CP', // Canne à sucre
};

const args = process.argv.slice(2);
const annee = Number(args.find((a) => /^\d{4}$/.test(a)));
const fichier = args.find((a) => !/^\d{4}$/.test(a) && !a.startsWith('--'));
const simulation = args.includes('--dry-run');
if (!annee || !fichier) {
  console.error('Usage : npm run import-historique -- <année> <codes_cultures.json> [--dry-run]');
  process.exit(1);
}

const brut = JSON.parse(fs.readFileSync(fichier, 'utf8'));
const lignes = (brut.features ?? brut).map((f) => f.properties ?? f);
const propre = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

const anciennes = lire(annee, 'cultures');
const cultures = {};
const groupes = {};
const erreurs = [];
for (const l of lignes) {
  const code = propre(l.code).toUpperCase();
  const groupe = Number(l.code_groupe);
  if (!/^[A-Z][A-Z0-9]{2}$/.test(code)) erreurs.push(`code invalide « ${l.code} »`);
  if (code in cultures) erreurs.push(`code en double ${code}`);
  if (!Number.isInteger(groupe)) erreurs.push(`${code} : groupe invalide « ${l.code_groupe} »`);
  const libGroupe = propre(l.libelle_groupe);
  if (groupes[groupe] !== undefined && groupes[groupe] !== libGroupe) {
    erreurs.push(`groupe ${groupe} : libellés différents « ${groupes[groupe]} » / « ${libGroupe} »`);
  }
  groupes[groupe] = libGroupe;
  cultures[code] = {
    libelle: propre(l.libelle),
    chapitre: null,
    categorie_surface: CATEGORIE_PAR_GROUPE[groupe] ?? null,
    categorie_ecoregime: null,
    groupe_rpg: groupe,
    ...(anciennes[code]?.note ? { note: anciennes[code].note } : {}),
  };
}
if (erreurs.length) {
  console.error(`✖ ${fichier} :\n  ${erreurs.join('\n  ')}`);
  process.exit(1);
}

const ajoutes = Object.keys(cultures).filter((c) => !(c in anciennes));
const supprimes = Object.keys(anciennes).filter((c) => !(c in cultures));
const modifies = Object.keys(cultures).filter((c) => c in anciennes && JSON.stringify(anciennes[c]) !== JSON.stringify(cultures[c]));
console.log(`${Object.keys(cultures).length} codes, ${Object.keys(groupes).length} groupes`);
console.log(`Ajoutés : ${ajoutes.length}  Supprimés : ${supprimes.join(', ') || 0}  Modifiés : ${modifies.join(', ') || 0}`);
if (simulation) process.exit(0);

ecrire(annee, 'cultures', cultures);
ecrire(annee, 'groupes', groupes);
ecrire(annee, 'chapitres', {});
ecrire(annee, 'derobees', {});
fs.writeFileSync(
  cheminFichier(annee, 'campagne'),
  `# Nomenclature historique du RPG (table IGN RPG.${annee}:codes_cultures), valable de 2015 à ${annee}.\n` +
    `# Pour une année demandée jusqu’à ${annee}, un code absent de cette table est cherché dans la campagne suivante.\n` +
    `historique: true\npremiere_annee: 2015\n`,
);
console.log(`✔ data/${annee} écrit. Compléter data/${annee}/SOURCES.md.`);
