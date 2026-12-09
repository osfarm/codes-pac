// codes-pac : conversion des codes cultures PAC en libellés et métadonnées, toutes campagnes.
// Pour ne charger qu’une campagne : import … from '@osfarm/codes-pac/2025'.
import { creerApi } from './core.js';
import { TOUTES_LES_ANNEES } from './generated/toutes.js';
import type { CodeCulture, CodeDerobee } from './generated/toutes.js';
import type { Culture, Derobee, Options, Precision } from './types.js';

export type * from './types.js';
export type * from './generated/toutes.js';
export { creerApi, normaliser } from './core.js';
export type { ApiCodesPac } from './core.js';

const api = creerApi(TOUTES_LES_ANNEES);

/** Culture principale (CODE_CULTU du RPG), ou null si le code est inconnu. */
export const getCulture: (code: CodeCulture | (string & {}), options?: Options) => Culture | null = api.getCulture;
/** Culture dérobée (CULTURE_D1 / CULTURE_D2 du RPG), ou null si le code est inconnu. */
export const getDerobee: (code: CodeDerobee | (string & {}), options?: Options) => Derobee | null = api.getDerobee;
/** Précision d’une culture (ex. getPrecision('PPH', '002')), ou null. */
export const getPrecision: (
  culture: CodeCulture | (string & {}),
  precision: string | number,
  options?: Options,
) => Precision | null = api.getPrecision;

export const { isDerobee, getGroupe, decodeParcelle, searchCultures, anneesDisponibles, donneesAnnee } = api;
