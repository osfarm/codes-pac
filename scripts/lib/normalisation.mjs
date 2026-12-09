// Règles de normalisation appliquées à l’import (documentées dans MAINTENANCE.md).

/** Valeurs autorisées pour categorie_surface (cf. data/schema/cultures.schema.json). */
export const CATEGORIES_SURFACE = ['TA', 'PP', 'CP', 'TA/CP', 'TA/CP/PP', 'SB', 'NA', 'SELON_PARCELLE'];

/**
 * Catégorie de surface agricole telle qu’écrite dans la source → valeur normalisée.
 * Renvoie undefined si la valeur est inconnue (l’import s’arrête alors avec un message).
 */
export function normaliserCategorieSurface(v) {
  const s = String(v ?? '').trim();
  if (s === '') return null;
  const compact = s.toUpperCase().split(/[\s/,]+/).filter(Boolean).join('/'); // « TA CP », « TA / CP » → TA/CP
  if (CATEGORIES_SURFACE.includes(compact)) return compact;
  if (/^selon/i.test(s)) return 'SELON_PARCELLE'; // « Selon la catégorie de la parcelle associée », « Selon parcelle »
  return undefined;
}

/**
 * Catégorie écorégime : on garde le texte de la source, en normalisant uniquement
 * le tiret qui sépare le préfixe (TA, CP…) du libellé : « TA - Céréales » → « TA – Céréales ».
 */
export function normaliserCategorieEcoregime(v) {
  const s = String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  if (s === '') return null;
  return s.replace(/\s[-–—]\s/g, ' – ');
}

/** Nettoyage minimal d’un libellé : espaces multiples et espaces en bord. Rien d’autre n’est modifié. */
export const nettoyer = (v) => {
  const s = String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  return s === '' ? null : s;
};
