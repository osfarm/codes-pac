#!/usr/bin/env node
// Valide tous les fichiers data/<année>/*.yml : schémas JSON + cohérence entre fichiers.
// Sortie non nulle en cas d’erreur (utilisé en CI et par les tests).
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import Ajv2020 from 'ajv/dist/2020.js';
import { anneesDisponibles, cheminFichier, DOSSIER_DATA, FICHIERS, lireCampagne, RACINE } from './lib/donnees.mjs';

const DOSSIER_SCHEMAS = path.join(DOSSIER_DATA, 'schema');

export function creerValidateurs() {
  const ajv = new Ajv2020({ allErrors: true, strict: true });
  for (const f of fs.readdirSync(DOSSIER_SCHEMAS)) {
    ajv.addSchema(JSON.parse(fs.readFileSync(path.join(DOSSIER_SCHEMAS, f), 'utf8')));
  }
  return Object.fromEntries(
    [...FICHIERS, 'campagne'].map((n) => [n, ajv.getSchema(`https://codes-pac/schema/${n}.schema.json`)]),
  );
}

/** Valide une année ; renvoie la liste des erreurs (chaînes). */
export function validerAnnee(annee, validateurs = creerValidateurs()) {
  const erreurs = [];
  const rel = (n) => path.relative(RACINE, cheminFichier(annee, n));
  const donnees = {};
  for (const nom of FICHIERS) {
    const f = cheminFichier(annee, nom);
    if (!fs.existsSync(f)) {
      erreurs.push(`${rel(nom)} : fichier manquant`);
      continue;
    }
    const doc = YAML.parseDocument(fs.readFileSync(f, 'utf8'), { uniqueKeys: true });
    if (doc.errors.length) {
      for (const e of doc.errors) erreurs.push(`${rel(nom)} : ${e.message}`);
      continue;
    }
    const d = doc.toJS() ?? {};
    donnees[nom] = d;
    const valider = validateurs[nom];
    if (!valider(d)) {
      for (const e of valider.errors) {
        erreurs.push(`${rel(nom)} : ${e.instancePath || '/'} ${e.message}${e.params?.allowedValues ? ` (${e.params.allowedValues.join(' | ')})` : ''}${e.params?.propertyName ? ` [${e.params.propertyName}]` : ''}`);
      }
    }
    // Ordre des clés : trié par code (les clés numériques sont déjà ordonnées par JavaScript).
    const cles = doc.contents?.items?.map((p) => String(p.key?.value ?? p.key)) ?? [];
    const triees = [...cles].sort((a, b) => (/^\d/.test(a) && /^\d/.test(b) ? a.localeCompare(b, 'fr', { numeric: true }) : a < b ? -1 : a > b ? 1 : 0));
    const i = cles.findIndex((k, j) => k !== triees[j]);
    if (i >= 0) erreurs.push(`${rel(nom)} : entrées non triées (« ${cles[i]} » devrait venir après « ${triees[i]} »)`);
  }
  // campagne.yml : facultatif.
  let historique = false;
  if (fs.existsSync(cheminFichier(annee, 'campagne'))) {
    try {
      const campagne = lireCampagne(annee);
      if (!validateurs.campagne(campagne)) {
        for (const e of validateurs.campagne.errors) erreurs.push(`${rel('campagne')} : ${e.instancePath || '/'} ${e.message}`);
      }
      historique = campagne.historique === true;
    } catch (e) {
      erreurs.push(e.message);
    }
  }
  if (!fs.existsSync(path.join(DOSSIER_DATA, String(annee), 'SOURCES.md'))) {
    erreurs.push(`data/${annee}/SOURCES.md : fichier manquant`);
  }

  const { cultures = {}, derobees = {}, groupes = {}, chapitres = {} } = donnees;
  for (const [code, e] of Object.entries(cultures)) {
    if (!e || typeof e !== 'object') continue;
    if (e.chapitre != null && !(e.chapitre in chapitres)) {
      erreurs.push(`${rel('cultures')} : ${code}.chapitre « ${e.chapitre} » absent de chapitres.yml`);
    }
    // Nomenclature historique (table IGN, sans notice) : ni chapitre, ni catégorie pour tous les codes.
    if (e.chapitre == null && !e.hors_notice && !historique) erreurs.push(`${rel('cultures')} : ${code} sans chapitre doit avoir hors_notice: true`);
    if (e.categorie_surface == null && !e.hors_notice && !historique) {
      erreurs.push(`${rel('cultures')} : ${code}.categorie_surface ne peut être null que pour un code hors notice (sinon ajouter une note)`);
    }
    if (e.groupe_rpg != null && !(String(e.groupe_rpg) in groupes)) {
      erreurs.push(`${rel('cultures')} : ${code}.groupe_rpg ${e.groupe_rpg} absent de groupes.yml`);
    }
    for (const chemin of Object.keys(e.corrections ?? {})) {
      const [champ, sous] = chemin.split('.');
      if (sous && e.precisions?.[sous] === undefined && e.corrections[chemin].valeur_source === null) {
        erreurs.push(`${rel('cultures')} : ${code}.corrections.${chemin} ne corrige rien (valeur absente des deux côtés)`);
      }
      if (!sous && !(champ in e) && e.corrections[chemin].valeur_source == null) {
        erreurs.push(`${rel('cultures')} : ${code}.corrections.${chemin} ne corrige rien`);
      }
    }
    if (code in derobees && !(e.hors_notice && derobees[code].hors_notice)) {
      erreurs.push(`${code} est à la fois dans cultures.yml et derobees.yml (${annee}) ; admis seulement pour un code technique hors notice`);
    }
  }
  return erreurs;
}

// Exécution directe
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const annees = anneesDisponibles();
  if (!annees.length) {
    console.error('✖ Aucune année dans data/');
    process.exit(1);
  }
  const validateurs = creerValidateurs();
  let total = 0;
  for (const a of annees) {
    const erreurs = validerAnnee(a, validateurs);
    total += erreurs.length;
    if (erreurs.length) {
      console.error(`✖ ${a} : ${erreurs.length} erreur(s)`);
      for (const e of erreurs) console.error(`  ${e}`);
    } else {
      console.log(`✔ ${a}`);
    }
  }
  process.exit(total ? 1 : 0);
}
