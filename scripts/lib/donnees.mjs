// Lecture / écriture des fichiers YAML de data/<année>/.
// Outillage uniquement (Node) : rien ici n'est embarqué dans le package au runtime.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

export const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const DOSSIER_DATA = path.join(RACINE, 'data');

export const FICHIERS = ['cultures', 'derobees', 'groupes', 'chapitres'];

const ENTETES = {
  cultures: (a) =>
    ` Cultures principales – campagne PAC ${a}.\n` +
    ` Une entrée par code, triée par code. Sources : voir SOURCES.md.\n` +
    ` Les champs « note » et « corrections » sont saisis à la main et conservés par « npm run import ».`,
  derobees: (a) =>
    ` Cultures dérobées (CULTURE_D1 / CULTURE_D2 du RPG) – campagne ${a}.\n` +
    ` Une entrée par code, triée par code. Sources : voir SOURCES.md.`,
  groupes: (a) =>
    ` Groupes de cultures du RPG (champ CODE_GROUP) – campagne ${a}.\n` +
    ` Nomenclature propre à la diffusion du RPG par l’IGN. Sources : voir SOURCES.md.`,
  chapitres: (a) =>
    ` Chapitres de la partie 1 de la notice « Cultures et précisions » – campagne ${a}.\n` +
    ` Libellés tels qu’écrits dans la source de l’année (la casse varie d’une année à l’autre).`,
};

export function anneesDisponibles() {
  if (!fs.existsSync(DOSSIER_DATA)) return [];
  return fs
    .readdirSync(DOSSIER_DATA)
    .filter((d) => /^\d{4}$/.test(d) && fs.statSync(path.join(DOSSIER_DATA, d)).isDirectory())
    .map(Number)
    .sort((a, b) => a - b);
}

export function cheminFichier(annee, nom) {
  return path.join(DOSSIER_DATA, String(annee), `${nom}.yml`);
}

/** Lit un fichier YAML de l’année ; renvoie {} si absent ou vide. Les clés en double sont refusées. */
export function lire(annee, nom) {
  const f = cheminFichier(annee, nom);
  if (!fs.existsSync(f)) return {};
  const doc = YAML.parseDocument(fs.readFileSync(f, 'utf8'), { uniqueKeys: true });
  if (doc.errors.length) {
    throw new Error(`${path.relative(RACINE, f)} : ${doc.errors.map((e) => e.message).join('\n')}`);
  }
  return doc.toJS() ?? {};
}

export function lireAnnee(annee) {
  return Object.fromEntries(FICHIERS.map((n) => [n, lire(annee, n)]));
}

/** Paramètres facultatifs de la campagne (data/<année>/campagne.yml), ex. { historique: true }. */
export function lireCampagne(annee) {
  return lire(annee, 'campagne');
}

const comparerCles = (a, b) => {
  // Entiers, puis numéros de chapitre (« 1.2 » avant « 1.10 », segment par segment).
  if (/^\d+$/.test(a) && /^\d+$/.test(b) && String(Number(a)) === a && String(Number(b)) === b) {
    return Number(a) - Number(b);
  }
  if (/^\d+(\.\d+)*$/.test(a) && /^\d+(\.\d+)*$/.test(b)) {
    const pa = a.split('.').map(Number);
    const pb = b.split('.').map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const d = (pa[i] ?? -1) - (pb[i] ?? -1);
      if (d) return d;
    }
    return 0;
  }
  return a < b ? -1 : a > b ? 1 : 0;
};

export const trierCles = (obj) =>
  Object.fromEntries(Object.keys(obj).sort(comparerCles).map((k) => [k, obj[k]]));

// Les objets « dictionnaire » (codes → …) sont triés ; les entrées gardent l’ordre de ORDRE_CHAMPS.
const profondeurTriee = (v) => !Object.keys(v).some((k) => ORDRE_CHAMPS.includes(k) || k === 'valeur_source' || k === 'motif');

const ORDRE_CHAMPS = [
  'libelle',
  'chapitre',
  'categorie_surface',
  'categorie_ecoregime',
  'precisions',
  'groupe_rpg',
  'hors_notice',
  'note',
  'corrections',
];

function ordonnerEntree(e) {
  if (e === null || typeof e !== 'object') return e;
  const out = {};
  for (const k of ORDRE_CHAMPS) if (k in e && e[k] !== undefined) out[k] = e[k];
  for (const k of Object.keys(e)) if (!(k in out) && e[k] !== undefined) out[k] = e[k];
  if (out.precisions && typeof out.precisions === 'object') out.precisions = trierCles(out.precisions);
  if (out.corrections && typeof out.corrections === 'object') out.corrections = trierCles(out.corrections);
  return out;
}

/** Écrit un fichier YAML de l’année, trié par code, avec un format stable (pas de repli de ligne). */
export function ecrire(annee, nom, contenu) {
  const f = cheminFichier(annee, nom);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const trie = trierCles(contenu);
  for (const k of Object.keys(trie)) trie[k] = ordonnerEntree(trie[k]);
  // Map plutôt qu’objet : JavaScript place les clés entières (« 100 ») avant « 001 ».
  const enMap = (v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? new Map(
          (profondeurTriee(v) ? Object.keys(v).sort(comparerCles) : Object.keys(v)).map((k) => [k, enMap(v[k])]),
        )
      : v;
  let racine = enMap(trie);
  if (nom === 'groupes') racine = new Map([...racine].map(([k, v]) => [Number(k), v])); // CODE_GROUP : entier
  const doc = new YAML.Document(racine);
  doc.commentBefore = ENTETES[nom](annee);
  let texte = Object.keys(trie).length
    ? doc.toString({ lineWidth: 0, minContentWidth: 0, singleQuote: true, flowCollectionPadding: false })
    : `#${ENTETES[nom](annee).replace(/\n/g, '\n#')}\n{}\n`;
  // Une ligne vide entre deux entrées de premier niveau : plus lisible, diffs plus propres.
  if (nom === 'cultures' || nom === 'derobees') texte = texte.replace(/\n(?=[^\s#][^\n]*:\s*$)/gm, '\n\n').replace(/\n{3,}/g, '\n\n');
  fs.writeFileSync(f, texte);
  return f;
}

/** Normalisation pour comparer deux libellés « à l’œil » (casse, accents, apostrophes, ponctuation). */
export const normaliserTexte = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const canonique = (v) =>
  v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canonique(v[k])]))
    : v ?? null;

/** Égalité profonde, insensible à l’ordre des clés. */
export const egal = (a, b) => JSON.stringify(canonique(a)) === JSON.stringify(canonique(b));
