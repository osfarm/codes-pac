// Lecture minimale des fichiers .ods (OpenDocument) et .csv, sans dépendance.
// Utilisé par scripts/import.mjs pour les fichiers data.gouv « Codes cultures PAC » et les tables IGN.
import fs from 'node:fs';
import zlib from 'node:zlib';

/** Extrait une entrée d’une archive ZIP (lecture du répertoire central). */
function lireEntreeZip(buf, nom) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('Fichier ZIP/ODS invalide (EOCD introuvable)');
  const nb = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < nb; i++) {
    const methode = buf.readUInt16LE(p + 10);
    const tailleComp = buf.readUInt32LE(p + 20);
    const lgNom = buf.readUInt16LE(p + 28);
    const lgExtra = buf.readUInt16LE(p + 30);
    const lgComm = buf.readUInt16LE(p + 32);
    const offsetLocal = buf.readUInt32LE(p + 42);
    const n = buf.toString('utf8', p + 46, p + 46 + lgNom);
    if (n === nom) {
      const lgNomL = buf.readUInt16LE(offsetLocal + 26);
      const lgExtraL = buf.readUInt16LE(offsetLocal + 28);
      const debut = offsetLocal + 30 + lgNomL + lgExtraL;
      const data = buf.subarray(debut, debut + tailleComp);
      if (methode === 0) return data;
      if (methode === 8) return zlib.inflateRawSync(data);
      throw new Error(`Méthode de compression ZIP non gérée : ${methode}`);
    }
    p += 46 + lgNom + lgExtra + lgComm;
  }
  throw new Error(`Entrée ${nom} absente de l’archive`);
}

const decoderEntites = (s) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, '&');

const attr = (balise, nom) => {
  const m = balise.match(new RegExp(`${nom}="([^"]*)"`));
  return m ? m[1] : null;
};

/** Texte d’une cellule : paragraphes séparés par « / » (comme un retour à la ligne). */
function texteCellule(xml) {
  const paras = [];
  const re = /<text:p\b[^>]*?(?:\/>|>([\s\S]*?)<\/text:p>)/g;
  let m;
  while ((m = re.exec(xml))) {
    const contenu = (m[1] ?? '')
      .replace(/<text:s\b[^>]*?c="(\d+)"[^>]*\/>/g, (_, n) => ' '.repeat(Number(n)))
      .replace(/<text:s\b[^>]*\/>/g, ' ')
      .replace(/<text:(tab|line-break)\b[^>]*\/>/g, ' ')
      .replace(/<[^>]+>/g, '');
    paras.push(decoderEntites(contenu));
  }
  return paras.join(' / ').replace(/\s+/g, ' ').trim();
}

/** Lit un .ods et renvoie { nomFeuille: string[][] }. */
export function lireOds(fichier) {
  const xml = lireEntreeZip(fs.readFileSync(fichier), 'content.xml').toString('utf8');
  const feuilles = {};
  const reTable = /<table:table\b([^>]*)>([\s\S]*?)<\/table:table>/g;
  let t;
  while ((t = reTable.exec(xml))) {
    const nom = decoderEntites(attr(t[1], 'table:name') ?? `feuille${Object.keys(feuilles).length + 1}`);
    const lignes = [];
    const reLigne = /<table:table-row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/table:table-row>)/g;
    let l;
    while ((l = reLigne.exec(t[2]))) {
      const cellules = [];
      const reCell = /<table:(?:covered-)?table-cell\b([^>]*?)(?:\/>|>([\s\S]*?)<\/table:(?:covered-)?table-cell>)/g;
      let c;
      while ((c = reCell.exec(l[2] ?? ''))) {
        const rep = Math.min(Number(attr(c[1], 'table:number-columns-repeated') ?? 1), 64);
        const v = texteCellule(c[2] ?? '');
        for (let i = 0; i < rep; i++) cellules.push(v);
      }
      while (cellules.length && cellules[cellules.length - 1] === '') cellules.pop();
      if (cellules.length) lignes.push(cellules);
    }
    feuilles[nom] = lignes;
  }
  return feuilles;
}

/** Décode un fichier texte en UTF-8, ou en Windows-1252 s’il n’est pas de l’UTF-8 valide. */
export function lireTexte(fichier) {
  const buf = fs.readFileSync(fichier);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^\uFEFF/, '');
  } catch {
    return decoderWindows1252(buf);
  }
}

// Windows-1252 : comme latin-1 sauf 0x80–0x9F (« … », « œ », « ’ »…). Décodé à la main car certains
// builds de Node traitent « windows-1252 » comme du latin-1 (0x85 devient alors un saut de ligne NEL).
const CP1252 =
  '\u20ac\ufffd\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\ufffd\u017d\ufffd' +
  '\ufffd\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\ufffd\u017e\u0178';
function decoderWindows1252(buf) {
  let s = '';
  for (const o of buf) s += o >= 0x80 && o <= 0x9f ? CP1252[o - 0x80] : String.fromCharCode(o);
  return s;
}

/** Parse un CSV (séparateur « ; », « , » ou tabulation détecté sur la 1re ligne, guillemets gérés). */
export function lireCsv(fichier) {
  const texte = lireTexte(fichier);
  const premiere = texte.split(/\r?\n/, 1)[0];
  const sep = [';', '\t', ','].sort((a, b) => premiere.split(b).length - premiere.split(a).length)[0];
  const lignes = [];
  let ligne = [];
  let champ = '';
  let guillemets = false;
  for (let i = 0; i < texte.length; i++) {
    const ch = texte[i];
    if (guillemets) {
      if (ch === '"' && texte[i + 1] === '"') {
        champ += '"';
        i++;
      } else if (ch === '"') guillemets = false;
      else champ += ch;
    } else if (ch === '"') guillemets = true;
    else if (ch === sep) {
      ligne.push(champ);
      champ = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && texte[i + 1] === '\n') i++;
      ligne.push(champ);
      champ = '';
      if (ligne.some((x) => x.trim() !== '')) lignes.push(ligne.map((x) => x.trim()));
      ligne = [];
    } else champ += ch;
  }
  ligne.push(champ);
  if (ligne.some((x) => x.trim() !== '')) lignes.push(ligne.map((x) => x.trim()));
  // Colonnes vides en fin de ligne (fréquentes dans les exports tableur).
  return lignes.map((l) => {
    const c = [...l];
    while (c.length && c[c.length - 1] === '') c.pop();
    return c;
  });
}

/** Transforme un tableau (1re ligne = en-têtes) en objets ; en-têtes passés en minuscules. */
export function enObjets(lignes) {
  const [entetes, ...reste] = lignes;
  const cles = entetes.map((h) => h.trim().toLowerCase());
  return reste.map((l) => Object.fromEntries(cles.map((k, i) => [k, (l[i] ?? '').trim()])));
}
