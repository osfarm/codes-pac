/** Catégorie de surface agricole (valeurs normalisées, voir MAINTENANCE.md). */
export type CategorieSurface = 'TA' | 'PP' | 'CP' | 'TA/CP' | 'TA/CP/PP' | 'SB' | 'NA' | 'SELON_PARCELLE';

// ------------------------------------------------------------------ données brutes (une campagne)

export interface EntreeCulture {
  libelle: string;
  chapitre: string | null;
  categorie_surface: CategorieSurface | null;
  categorie_ecoregime: string | null;
  precisions?: Record<string, string>;
  groupe_rpg: number | null;
  hors_notice?: true;
  note?: string;
}

export interface EntreeDerobee {
  libelle: string;
  hors_notice?: true;
  note?: string;
}

export interface DonneesAnnee {
  annee: number;
  /**
   * Campagne d’avant la PAC 2023 (2015-2022) : fichier data.gouv de l’année complété par la table IGN
   * RPG.2022:codes_cultures. Pas de catégorie écorégime ni de précisions ; pas de chapitre avant 2020.
   * Un code absent est cherché dans les campagnes suivantes.
   */
  historique?: true;
  cultures: Record<string, EntreeCulture>;
  derobees: Record<string, EntreeDerobee>;
  /** CODE_GROUP du RPG → libellé */
  groupes: Record<string, string>;
  /** numéro de chapitre de la notice → libellé */
  chapitres: Record<string, string>;
}

// ------------------------------------------------------------------ résultats de l’API

export interface Options {
  /**
   * Campagne PAC. Absente : on cherche de la plus récente à la plus ancienne et on garde la première
   * qui connaît le code. Présente : on prend cette campagne, ou la plus proche en dessous si elle
   * n’est pas couverte (la plus ancienne si l’année demandée est antérieure à toutes).
   * De 2015 à 2022 : un code absent de la campagne est cherché dans les campagnes suivantes.
   */
  annee?: number;
}

interface Resolution {
  /** Campagne dont proviennent les données. */
  annee: number;
  /** Campagne demandée (null si non précisée). */
  annee_demandee: number | null;
}

export interface Groupe extends Resolution {
  type: 'groupe';
  code: number;
  libelle: string;
}

export interface Culture extends Resolution {
  type: 'culture';
  code: string;
  libelle: string;
  chapitre: { numero: string; libelle: string | null } | null;
  categorie_surface: CategorieSurface | null;
  categorie_ecoregime: string | null;
  /** Codes précision de cette culture → libellé (objet vide si aucune). */
  precisions: Record<string, string>;
  /**
   * Groupe RPG. Si la table IGN de la campagne n’est pas encore publiée, groupe de la campagne
   * la plus récente qui le connaît (son année est dans groupe_rpg.annee).
   */
  groupe_rpg: Groupe | null;
  /** Code présent dans les tables IGN du RPG mais absent de la notice telepac. */
  hors_notice: boolean;
  note: string | null;
}

export interface Derobee extends Resolution {
  type: 'derobee';
  code: string;
  libelle: string;
  hors_notice: boolean;
  note: string | null;
}

export interface Precision extends Resolution {
  type: 'precision';
  culture: string;
  code: string;
  libelle: string;
}

/** Une parcelle du RPG (noms de champs en majuscules ou en minuscules selon les versions). */
export interface ParcelleRpg {
  CODE_CULTU?: string | null;
  CODE_GROUP?: string | number | null;
  CULTURE_D1?: string | null;
  CULTURE_D2?: string | null;
  code_cultu?: string | null;
  code_group?: string | number | null;
  culture_d1?: string | null;
  culture_d2?: string | null;
  [champ: string]: unknown;
}

export interface ParcelleDecodee {
  culture: Culture | null;
  /** Groupe tiré de CODE_GROUP, ou à défaut du code culture. */
  groupe: Groupe | null;
  derobee_1: Derobee | null;
  derobee_2: Derobee | null;
  /** Codes renseignés dans la parcelle mais introuvables. */
  inconnus: string[];
}
