#!/usr/bin/env node
// Importe une campagne d’avant la PAC 2023 (2015 à 2022) : fichier data.gouv de l’année, complété par la
// table IGN RPG.2022:codes_cultures (nomenclature du RPG 2015-2022).
//
//   curl -o codes_cultures_2022.json "https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=RPG.2022:codes_cultures&OUTPUTFORMAT=application/json&COUNT=5000"
//   npm run import-historique -- 2018 n-cultures-2018.ods --codes-ign codes_cultures_2022.json [--dry-run]
//
// - Fichier data.gouv (feuille unique) : libellé, catégorie de surface, chapitre (2020-2022), dérobées (2021-2022).
//   Les colonnes changent d’une année à l’autre ; elles sont reconnues par leur nom.
// - Table IGN : groupe RPG (CODE_GROUP) de chaque code et libellés des groupes. Les groupes des fichiers
//   data.gouv 2015-2019 suivent une autre grille (13, 27…) que celle des parcelles RPG : ils sont ignorés.
// - Codes de la table IGN absents du fichier de l’année : ajoutés avec hors_notice: true.
// - Catégorie absente de la source (vide ou « -- ») : déduite du groupe RPG (CATEGORIE_PAR_GROUPE), avec
//   un bloc « corrections » pour les codes du fichier data.gouv.
// Écrit data/<année>/cultures.yml, derobees.yml, groupes.yml, chapitres.yml et campagne.yml (historique: true).
// Les champs « note » existants sont conservés.
import fs from 'node:fs';
import { lire, ecrire, cheminFichier } from './lib/donnees.mjs';
import { lireOds, lireCsv } from './lib/tableur.mjs';
import { normaliserCategorieSurface, nettoyer } from './lib/normalisation.mjs';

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
const option = (nom) => {
  const i = args.indexOf(nom);
  return i >= 0 ? args[i + 1] : undefined;
};
const annee = Number(args.find((a) => /^\d{4}$/.test(a)));
const fichierIgn = option('--codes-ign');
const fichier = args.find((a, i) => !/^\d{4}$/.test(a) && !a.startsWith('--') && args[i - 1] !== '--codes-ign');
const simulation = args.includes('--dry-run');
if (!annee || !fichier || !fichierIgn) {
  console.error('Usage : npm run import-historique -- <année> <n-cultures-AAAA.ods> --codes-ign <codes_cultures_2022.json> [--dry-run]');
  process.exit(1);
}

const erreurs = [];

// ------------------------------------------------------------------ table IGN
const brutIgn = JSON.parse(fs.readFileSync(fichierIgn, 'utf8'));
const ign = {};
const groupes = {};
for (const l of (brutIgn.features ?? brutIgn).map((f) => f.properties ?? f)) {
  const code = nettoyer(l.code)?.toUpperCase();
  const groupe = Number(l.code_groupe);
  if (!/^[A-Z][A-Z0-9]{2}$/.test(code ?? '')) erreurs.push(`IGN : code invalide « ${l.code} »`);
  if (!Number.isInteger(groupe)) erreurs.push(`IGN : ${code}, groupe invalide « ${l.code_groupe} »`);
  const libGroupe = nettoyer(l.libelle_groupe);
  if (groupes[groupe] !== undefined && groupes[groupe] !== libGroupe) {
    erreurs.push(`IGN : groupe ${groupe}, libellés différents « ${groupes[groupe]} » / « ${libGroupe} »`);
  }
  groupes[groupe] = libGroupe;
  ign[code] = { libelle: nettoyer(l.libelle), groupe };
}

// ------------------------------------------------------------------ fichier data.gouv
const feuilles = fichier.endsWith('.csv') ? { csv: lireCsv(fichier) } : lireOds(fichier);
const [entete, ...lignes] = Object.values(feuilles)[0];
const colonne = (re) => entete.findIndex((h) => re.test(String(h).trim()));
const COL = {
  code: colonne(/^code_(de_la_)?culture$/),
  libelle: colonne(/^(nom|libelle)_(de_la_)?culture$/),
  categorie: colonne(/^categorie_(de_)?surf/),
  chapitre: colonne(/^num_chapitre$/),
  nomChapitre: colonne(/^(nom_)?chapitre$/),
};
for (const k of ['code', 'libelle', 'categorie']) {
  if (COL[k] < 0) erreurs.push(`${fichier} : colonne ${k} introuvable (en-tête : ${entete.join(', ')})`);
}
if (erreurs.length) {
  console.error(`✖ ${erreurs.join('\n  ')}`);
  process.exit(1);
}

const anciennes = lire(annee, 'cultures');
const anciennesDerobees = lire(annee, 'derobees');
const garderNote = (avant) => (avant?.note ? { note: avant.note } : {});
const cultures = {};
const derobees = {};
const chapitres = {};
const groupeDe = (code) => ign[code]?.groupe ?? null;
const deduite = (code) => CATEGORIE_PAR_GROUPE[groupeDe(code)] ?? null;

for (const l of lignes) {
  const code = nettoyer(l[COL.code])?.toUpperCase();
  if (!code) continue;
  if (!/^[A-Z][A-Z0-9]{2}$/.test(code)) {
    erreurs.push(`code invalide « ${l[COL.code]} »`);
    continue;
  }
  const libelle = nettoyer(l[COL.libelle]);
  const brutChapitre = COL.chapitre >= 0 ? nettoyer(l[COL.chapitre]) : null;
  const nomChapitre = COL.nomChapitre >= 0 ? nettoyer(l[COL.nomChapitre]) : null;
  // Liste des cultures dérobées (2021-2022) : sans numéro de chapitre.
  if (COL.chapitre >= 0 && !brutChapitre && /d[ée]rob[ée]es/i.test(nomChapitre ?? '')) {
    if (code in derobees) erreurs.push(`dérobée en double ${code}`);
    derobees[code] = { libelle, ...garderNote(anciennesDerobees[code]) };
    continue;
  }
  if (code in cultures) {
    erreurs.push(`code en double ${code}`);
    continue;
  }
  // Chapitre : « 1.12 » en 2020, « 12 » en 2021-2022 (partie 1 de la notice) → « 1.12 ».
  const chapitre = brutChapitre ? (brutChapitre.includes('.') ? brutChapitre : `1.${brutChapitre}`) : null;
  if (chapitre && nomChapitre) chapitres[chapitre] ??= nomChapitre;

  const brutCategorie = nettoyer(l[COL.categorie]);
  const sansCategorie = !brutCategorie || /^[-–—\s]+$/.test(brutCategorie);
  let categorie = null;
  let corrections;
  if (sansCategorie) {
    categorie = deduite(code);
    if (categorie) {
      corrections = {
        categorie_surface: {
          valeur_source: brutCategorie,
          motif: `Catégorie absente du fichier data.gouv ${annee} ; déduite du groupe RPG ${groupeDe(code)} (${groupes[groupeDe(code)]}).`,
        },
      };
    }
  } else {
    categorie = normaliserCategorieSurface(brutCategorie);
    if (categorie === undefined) erreurs.push(`${code} : catégorie de surface inconnue « ${brutCategorie} »`);
  }
  cultures[code] = {
    libelle,
    chapitre,
    categorie_surface: categorie ?? null,
    categorie_ecoregime: null,
    groupe_rpg: groupeDe(code),
    ...garderNote(anciennes[code]),
    ...(corrections ? { corrections } : {}),
  };
}

// Codes de la table IGN absents du fichier de l’année.
for (const [code, e] of Object.entries(ign)) {
  if (code in cultures || code in derobees) continue;
  cultures[code] = {
    libelle: e.libelle,
    chapitre: null,
    categorie_surface: deduite(code),
    categorie_ecoregime: null,
    groupe_rpg: e.groupe,
    hors_notice: true,
    ...garderNote(anciennes[code]),
  };
}
if (erreurs.length) {
  console.error(`✖ ${fichier} :\n  ${erreurs.join('\n  ')}`);
  process.exit(1);
}

const tous = Object.values(cultures);
const absentsIgn = Object.keys(cultures).filter((c) => !ign[c]);
console.log(
  `${annee} : ${tous.length} cultures (dont ${tous.filter((e) => e.hors_notice).length} de la table IGN seule), ` +
    `${Object.keys(derobees).length} dérobées, ${Object.keys(chapitres).length} chapitres ; ` +
    `catégorie déduite du groupe : ${tous.filter((e) => e.corrections).length} ; ` +
    `sans catégorie : ${tous.filter((e) => !e.categorie_surface).length} ; ` +
    `absents de la table IGN (sans groupe) : ${absentsIgn.join(', ') || 0}`,
);
if (simulation) process.exit(0);

ecrire(annee, 'cultures', cultures);
ecrire(annee, 'derobees', derobees);
ecrire(annee, 'groupes', groupes);
ecrire(annee, 'chapitres', chapitres);
fs.writeFileSync(
  cheminFichier(annee, 'campagne'),
  `# Campagne d’avant la PAC 2023 : fichier data.gouv de l’année complété par la table IGN RPG.2022:codes_cultures.\n` +
    `# Un code absent de cette campagne est cherché dans les campagnes suivantes.\n` +
    `historique: true\n`,
);
console.log(`✔ data/${annee} écrit. Compléter data/${annee}/SOURCES.md.`);
