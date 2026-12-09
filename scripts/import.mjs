#!/usr/bin/env node
// Import annuel : régénère data/<année>/*.yml à partir des fichiers officiels, en conservant
// les ajouts manuels (note, corrections, entrées hors notice).
//
//   npm run import -- <année> [fichier.ods|fichier.csv] [--groupes-ign REF_CULTURES_GROUPES_CULTURES_<année>.csv]
//                                                     [--derobees-ign REF_CULTURES_DEROBEES_<année>.csv] [--dry-run]
//
// - fichier.ods/.csv : jeu data.gouv « Codes cultures PAC » (feuilles n_cultures_<année>, precisions_<année>, taillis_<année>)
// - --groupes-ign    : table IGN des cultures et groupes de cultures du RPG (CODE_GROUP)
// - --derobees-ign   : table IGN des cultures dérobées du RPG (CULTURE_D1 / CULTURE_D2)
import path from 'node:path';
import { lire, ecrire, egal, normaliserTexte, anneesDisponibles, RACINE } from './lib/donnees.mjs';
import { lireOds, lireCsv, enObjets } from './lib/tableur.mjs';
import { normaliserCategorieSurface, normaliserCategorieEcoregime, nettoyer } from './lib/normalisation.mjs';

// ---------------------------------------------------------------- arguments
const args = process.argv.slice(2);
const options = { dryRun: false };
const positionnels = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--dry-run') options.dryRun = true;
  else if (a === '--groupes-ign') options.groupesIgn = args[++i];
  else if (a === '--derobees-ign') options.derobeesIgn = args[++i];
  else if (a.startsWith('--')) erreur(`Option inconnue : ${a}`);
  else positionnels.push(a);
}
const [anneeTexte, fichierSource] = positionnels;
if (!/^\d{4}$/.test(anneeTexte ?? '') || (!fichierSource && !options.groupesIgn && !options.derobeesIgn)) {
  erreur(
    'Usage : npm run import -- <année> [fichier.ods|.csv] [--groupes-ign fichier.csv] [--derobees-ign fichier.csv] [--dry-run]',
  );
}
const annee = Number(anneeTexte);

function erreur(msg) {
  console.error(`✖ ${msg}`);
  process.exit(1);
}

// ---------------------------------------------------------------- état existant
const existant = {
  cultures: lire(annee, 'cultures'),
  derobees: lire(annee, 'derobees'),
  chapitres: lire(annee, 'chapitres'),
  groupes: lire(annee, 'groupes'),
};
const resultat = structuredClone(existant);
const rapport = { ajoutes: [], supprimes: [], modifies: [], avertissements: [], infos: [] };
const ecrits = new Set();

// ---------------------------------------------------------------- utilitaires de chemin
const lireChemin = (obj, chemin) => chemin.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
function ecrireChemin(obj, chemin, valeur) {
  const cles = chemin.split('.');
  let o = obj;
  for (const k of cles.slice(0, -1)) {
    if (o[k] == null || typeof o[k] !== 'object') o[k] = {};
    o = o[k];
  }
  const der = cles[cles.length - 1];
  if (valeur === undefined) delete o[der];
  else o[der] = valeur;
  if (cles[0] === 'precisions' && obj.precisions && !Object.keys(obj.precisions).length) delete obj.precisions;
}

/**
 * Applique les corrections manuelles d’une entrée sur la nouvelle valeur issue de la source.
 * corrections: { "<chemin>": { valeur_source, motif } }
 */
function appliquerCorrections(code, entreeYaml, nouvelle, fichier) {
  const corrections = entreeYaml?.corrections;
  if (!corrections) return;
  for (const [chemin, c] of Object.entries(corrections)) {
    const valSource = lireChemin(nouvelle, chemin);
    const valYaml = lireChemin(entreeYaml, chemin);
    if (egal(valSource, c.valeur_source)) {
      ecrireChemin(nouvelle, chemin, valYaml); // la source n’a pas changé : la correction tient
    } else if (egal(valSource, valYaml)) {
      delete nouvelle.corrections[chemin]; // la source a intégré la correction
      if (!Object.keys(nouvelle.corrections).length) delete nouvelle.corrections;
      rapport.infos.push(`${fichier} ${code}.${chemin} : la source contient désormais la valeur corrigée, correction retirée.`);
    } else {
      ecrireChemin(nouvelle, chemin, valYaml);
      rapport.avertissements.push(
        `${fichier} ${code}.${chemin} : la source a changé (« ${JSON.stringify(valSource)} ») alors qu’une correction manuelle existe ` +
          `(valeur source attendue « ${JSON.stringify(c.valeur_source)} »). Valeur corrigée conservée : à relire.`,
      );
    }
  }
}

function comparer(fichier, code, avant, apres) {
  if (!avant) return rapport.ajoutes.push(`${fichier} ${code} ${apres.libelle ?? ''}`.trim());
  const champs = new Set([...Object.keys(avant), ...Object.keys(apres)]);
  for (const k of champs) {
    if (!egal(avant[k], apres[k])) {
      const fmt = (v) => (v === undefined ? '∅' : typeof v === 'object' ? JSON.stringify(v) : String(v));
      rapport.modifies.push(`${fichier} ${code}.${k} : ${fmt(avant[k])} → ${fmt(apres[k])}`);
    }
  }
}

// ---------------------------------------------------------------- 1. fichier data.gouv
function choisirFeuille(feuilles, prefixe) {
  const noms = Object.keys(feuilles).filter((n) => n.toLowerCase().startsWith(prefixe));
  return noms.find((n) => n.endsWith(String(annee))) ?? (noms.length === 1 ? noms[0] : undefined);
}

if (fichierSource) {
  const ext = path.extname(fichierSource).toLowerCase();
  let lignesCultures;
  let lignesPrecisions = null;
  let lignesTaillis = null;
  if (ext === '.ods') {
    const feuilles = lireOds(fichierSource);
    const fc = choisirFeuille(feuilles, 'n_cultures') ?? Object.keys(feuilles)[0];
    lignesCultures = enObjets(feuilles[fc]);
    const fp = choisirFeuille(feuilles, 'precisions');
    if (fp) lignesPrecisions = enObjets(feuilles[fp]);
    const ft = choisirFeuille(feuilles, 'taillis');
    if (ft) lignesTaillis = enObjets(feuilles[ft]);
    rapport.infos.push(
      `Feuilles lues : ${[fc, fp, ft].filter(Boolean).join(', ')} (${Object.keys(feuilles).join(', ')} disponibles).`,
    );
  } else if (ext === '.csv') {
    lignesCultures = enObjets(lireCsv(fichierSource));
  } else {
    erreur(`Format non géré : ${ext} (attendu .ods ou .csv)`);
  }

  const col = (o, ...noms) => {
    for (const n of noms) if (o[n] !== undefined) return o[n];
    return undefined;
  };
  const sourceCultures = {};
  const sourceDerobees = {};
  const sourceChapitres = {};
  for (const r of lignesCultures) {
    const code = nettoyer(col(r, 'code_culture', 'code'));
    if (!code || !/^[A-Z0-9]{3}$/.test(code)) continue;
    const numChap = nettoyer(col(r, 'num_chapitre'));
    const nomChap = nettoyer(col(r, 'nom_chapitre'));
    const libelle = nettoyer(col(r, 'nom_culture', 'libelle_culture', 'libelle'));
    if (/^3(\.|$)/.test(numChap ?? '') || /d[ée]rob/i.test(nomChap ?? '')) {
      sourceDerobees[code] = { libelle };
      continue;
    }
    const surfBrut = col(r, 'categorie_surf_agricole', 'categorie_surface');
    const surface = normaliserCategorieSurface(surfBrut);
    if (surface === undefined) erreur(`${code} : catégorie de surface inconnue « ${surfBrut} » (voir scripts/lib/normalisation.mjs)`);
    sourceCultures[code] = {
      libelle,
      chapitre: numChap,
      categorie_surface: surface,
      categorie_ecoregime: normaliserCategorieEcoregime(col(r, 'categorie_ecoregime')),
    };
    if (numChap && nomChap) sourceChapitres[numChap] = nomChap;
  }
  const nbSource = Object.keys(sourceCultures).length;
  if (!nbSource) erreur('Aucune culture lue : vérifier le fichier et ses en-têtes (code_culture, nom_culture…).');

  // Précisions (feuille precisions_<année>) et essences TCR (feuille taillis_<année>).
  const avecPrecisions = lignesPrecisions !== null;
  if (avecPrecisions) {
    for (const r of lignesPrecisions) {
      const code = nettoyer(r.code_culture);
      const p = nettoyer(r.code_precision);
      if (!code || !p || !sourceCultures[code]) {
        if (code && p) rapport.avertissements.push(`Précision ${code}/${p} ignorée : culture absente de la feuille des cultures.`);
        continue;
      }
      (sourceCultures[code].precisions ??= {})[p.padStart(3, '0')] = nettoyer(r.libelle_precision);
    }
  }
  if (lignesTaillis && sourceCultures.TCR) {
    for (const r of lignesTaillis) {
      const p = nettoyer(r.code_tcr);
      if (p) (sourceCultures.TCR.precisions ??= {})[p.padStart(3, '0')] = nettoyer(r.libelle_culture);
    }
  }

  // Fusion des cultures.
  const nouvellesCultures = {};
  for (const [code, src] of Object.entries(sourceCultures)) {
    const avant = existant.cultures[code];
    const nouvelle = { ...structuredClone(avant ?? {}), ...src };
    delete nouvelle.hors_notice;
    if (!avecPrecisions) {
      if (avant?.precisions) nouvelle.precisions = avant.precisions;
      else delete nouvelle.precisions;
    } else if (!src.precisions) delete nouvelle.precisions;
    if (!('groupe_rpg' in nouvelle)) nouvelle.groupe_rpg = null;
    appliquerCorrections(code, avant, nouvelle, 'cultures');
    comparer('cultures', code, avant, nouvelle);
    nouvellesCultures[code] = nouvelle;
  }
  for (const [code, e] of Object.entries(existant.cultures)) {
    if (nouvellesCultures[code]) continue;
    if (e.hors_notice) nouvellesCultures[code] = e; // codes RPG hors notice : gérés par --groupes-ign
    else rapport.supprimes.push(`cultures ${code} ${e.libelle ?? ''}`.trim());
  }
  if (!avecPrecisions) {
    rapport.avertissements.push(
      'La source ne contient pas de feuille des précisions : les précisions existantes sont conservées telles quelles. ' +
        'Les vérifier dans la notice PDF de l’année.',
    );
  }
  resultat.cultures = nouvellesCultures;
  resultat.chapitres = sourceChapitres;
  ecrits.add('cultures').add('chapitres');

  // Dérobées listées dans la notice (chapitre 3 des fichiers 2023 et 2024).
  if (Object.keys(sourceDerobees).length) {
    const nouvelles = {};
    for (const [code, src] of Object.entries(sourceDerobees)) {
      const avant = existant.derobees[code];
      const nouvelle = { ...structuredClone(avant ?? {}), ...src };
      delete nouvelle.hors_notice;
      appliquerCorrections(code, avant, nouvelle, 'derobees');
      comparer('derobees', code, avant, nouvelle);
      nouvelles[code] = nouvelle;
    }
    for (const [code, e] of Object.entries(existant.derobees)) {
      if (nouvelles[code]) continue;
      if (e.hors_notice) nouvelles[code] = e;
      else rapport.supprimes.push(`derobees ${code} ${e.libelle ?? ''}`.trim());
    }
    resultat.derobees = nouvelles;
    resultat.derobeesDansNotice = new Set(Object.keys(sourceDerobees));
    ecrits.add('derobees');
  } else {
    rapport.infos.push('Pas de liste de dérobées dans la source : derobees.yml n’est pas modifié par ce fichier.');
  }
  rapport.infos.push(
    `${nbSource} cultures et ${Object.keys(sourceDerobees).length} dérobées lues dans ${path.basename(fichierSource)}.`,
  );
}

// ---------------------------------------------------------------- 2. table IGN des groupes
if (options.groupesIgn) {
  const lignes = enObjets(lireCsv(options.groupesIgn));
  const nomTable = path.basename(options.groupesIgn);
  const libellesGroupes = {};
  const mapping = {};
  const ign = {};
  for (const r of lignes) {
    const code = nettoyer(r.code_culture);
    if (!code || !/^\d+$/.test(r.code_groupe_culture ?? '')) continue;
    const g = Number(r.code_groupe_culture);
    const libG = nettoyer(r.libelle_groupe_culture);
    libellesGroupes[g] ??= {};
    libellesGroupes[g][libG] = (libellesGroupes[g][libG] ?? 0) + 1;
    ign[code] = { libelle: nettoyer(r.libelle_culture), groupe: g, actif: r.actif === undefined || /^oui$/i.test(r.actif) };
    mapping[code] = g;
  }
  // Libellé de groupe : le plus fréquent dans la table (la table 2023 contient des incohérences).
  const groupes = {};
  for (const [g, libs] of Object.entries(libellesGroupes)) {
    const tries = Object.entries(libs).sort((a, b) => b[1] - a[1]);
    groupes[g] = tries[0][0];
    if (tries.length > 1) {
      rapport.avertissements.push(
        `Groupe ${g} : plusieurs libellés dans ${nomTable} (${tries.map(([l, n]) => `« ${l} » ×${n}`).join(', ')}) ; retenu « ${tries[0][0]} ».`,
      );
    }
  }
  for (const [g, lib] of Object.entries(groupes)) comparer('groupes', g, existant.groupes[g] ? { libelle: existant.groupes[g] } : undefined, { libelle: lib });
  for (const g of Object.keys(existant.groupes)) if (!groupes[g]) rapport.supprimes.push(`groupes ${g} ${existant.groupes[g]}`);
  resultat.groupes = groupes;

  const cultures = resultat.cultures;
  for (const [code, e] of Object.entries(cultures)) {
    if (e.hors_notice && !ign[code]) {
      rapport.supprimes.push(`cultures ${code} (hors notice, absent de ${nomTable})`);
      delete cultures[code];
      continue;
    }
    const avant = { ...e };
    e.groupe_rpg = mapping[code] ?? null;
    if (mapping[code] === undefined) rapport.avertissements.push(`cultures ${code} : absent de ${nomTable}, groupe_rpg laissé à null.`);
    if (existant.cultures[code] && !egal(avant.groupe_rpg, e.groupe_rpg)) comparer('cultures', code, avant, e);
  }
  for (const [code, x] of Object.entries(ign)) {
    if (cultures[code]) continue;
    if (!x.actif) continue; // table 2023 : historique complet, on ne garde que les codes actifs
    if (fichierSource || Object.keys(cultures).length) {
      const nouvelle = {
        libelle: x.libelle,
        chapitre: null,
        categorie_surface: null,
        categorie_ecoregime: null,
        groupe_rpg: x.groupe,
        hors_notice: true,
        note: `Code présent dans la table IGN ${nomTable}, absent de la notice telepac de l’année.`,
      };
      comparer('cultures', code, undefined, nouvelle);
      cultures[code] = nouvelle;
    }
  }
  ecrits.add('cultures').add('groupes');
}

// ---------------------------------------------------------------- 3. table IGN des dérobées
if (options.derobeesIgn) {
  const lignes = enObjets(lireCsv(options.derobeesIgn));
  const nomTable = path.basename(options.derobeesIgn);
  const derobees = resultat.derobees;
  const dansNotice = resultat.derobeesDansNotice;
  const vus = new Set();
  for (const r of lignes) {
    const code = nettoyer(r.code_culture_derobee);
    const lib = nettoyer(r.libelle_culture_derobee ?? r.libelle_code_culture_derobee);
    if (!code) continue;
    vus.add(code);
    const avant = derobees[code];
    if (avant) {
      if (normaliserTexte(avant.libelle) !== normaliserTexte(lib)) {
        rapport.avertissements.push(
          `derobees ${code} : libellé IGN « ${lib} » différent du libellé existant « ${avant.libelle} » (existant conservé, à vérifier).`,
        );
      }
      continue;
    }
    const nouvelle = { libelle: lib };
    // Les tables IGN récentes sont sans accents (« Phacelie ») : on reprend le libellé accentué
    // d’une année précédente quand il est identique aux accents près.
    const anterieures = anneesDisponibles()
      .filter((a) => a < annee)
      .reverse()
      .map((a) => ({ a, e: lire(a, 'derobees')[code] }))
      .filter((x) => x.e);
    const precedent = anterieures.find((x) => normaliserTexte(x.e.libelle) === normaliserTexte(lib));
    if (precedent && precedent.e.libelle !== lib) {
      nouvelle.libelle = precedent.e.libelle;
      rapport.infos.push(
        `derobees ${code} : libellé IGN « ${lib} » remplacé par « ${precedent.e.libelle} » (identique aux accents près, data/${precedent.a}).`,
      );
    }
    // Sans liste de dérobées dans la notice de l’année (cas depuis 2025), un code est « hors notice »
    // s’il ne figurait dans aucune notice antérieure.
    const horsNotice = dansNotice ? !dansNotice.has(code) : !anterieures.length || Boolean(anterieures[0].e.hors_notice);
    if (horsNotice) {
      nouvelle.hors_notice = true;
      nouvelle.note = `Code présent dans la table IGN ${nomTable}, absent de la notice telepac.`;
    }
    comparer('derobees', code, undefined, nouvelle);
    derobees[code] = nouvelle;
  }
  for (const code of Object.keys(derobees)) {
    if (!vus.has(code)) {
      rapport.supprimes.push(`derobees ${code} ${derobees[code].libelle ?? ''} (absent de ${nomTable})`);
      delete derobees[code];
    }
  }
  ecrits.add('derobees');
}

// ---------------------------------------------------------------- écriture et résumé
delete resultat.derobeesDansNotice;
if (!options.dryRun) for (const nom of ecrits) ecrire(annee, nom, resultat[nom]);

const titre = (t, l) => {
  if (!l.length) return;
  console.log(`\n${t} (${l.length})`);
  for (const x of l) console.log(`  ${x}`);
};
console.log(`Import ${annee}${options.dryRun ? ' (simulation, rien n’est écrit)' : ''}`);
titre('ℹ Informations', rapport.infos);
titre('＋ Ajoutés', rapport.ajoutes);
titre('－ Supprimés', rapport.supprimes);
titre('～ Modifiés', rapport.modifies);
titre('⚠ À relire', rapport.avertissements);
if (!options.dryRun && ecrits.size) {
  console.log(`\nFichiers écrits : ${[...ecrits].map((n) => path.relative(RACINE, `data/${annee}/${n}.yml`)).join(', ')}`);
  console.log(`Relire le diff : git diff -- data/${annee}   puis   npm run validate`);
}
