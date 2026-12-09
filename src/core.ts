// Logique de l’API, indépendante des données : aucune API Node (fs, path…), aucun import dynamique.
import type {
  Culture,
  Derobee,
  DonneesAnnee,
  Groupe,
  Options,
  ParcelleDecodee,
  ParcelleRpg,
  Precision,
} from './types.js';

/** Normalise un texte pour la recherche : minuscules, sans accents, ponctuation réduite à des espaces. */
export function normaliser(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/œ/gi, 'oe')
    .replace(/æ/gi, 'ae')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const normaliserCode = (code: unknown): string =>
  typeof code === 'string' || typeof code === 'number' ? String(code).trim().toUpperCase() : '';

type Table = 'cultures' | 'derobees' | 'groupes';

export function creerApi(catalogue: readonly DonneesAnnee[]) {
  const parAnnee = [...catalogue].sort((a, b) => a.annee - b.annee);
  if (!parAnnee.length) throw new Error('codes-pac : aucune campagne chargée');

  /** Campagnes à interroger, dans l’ordre, pour une table donnée. */
  function candidates(table: Table, annee: number | undefined): DonneesAnnee[] {
    const couvertes = parAnnee.filter((d) => Object.keys(d[table]).length > 0);
    if (!couvertes.length) return [];
    if (annee === undefined || annee === null) return [...couvertes].reverse();
    let i = 0;
    while (i + 1 < couvertes.length && couvertes[i + 1].annee <= annee) i++;
    // Campagnes d’avant 2023 : un code absent est cherché dans les campagnes suivantes, jusqu’à la
    // première campagne non historique (2023) comprise.
    const res = [couvertes[i]];
    for (let j = i; couvertes[j].historique && j + 1 < couvertes.length; j++) res.push(couvertes[j + 1]);
    return res;
  }

  const demandee = (o?: Options) => (o?.annee === undefined || o?.annee === null ? null : Number(o.annee));

  function construireGroupe(d: DonneesAnnee, code: number, o?: Options): Groupe | null {
    const libelle = d.groupes[String(code)];
    if (libelle === undefined) return null;
    return { type: 'groupe', code, libelle, annee: d.annee, annee_demandee: demandee(o) };
  }

  function groupeDeCulture(d: DonneesAnnee, code: string, o?: Options): Groupe | null {
    const g = d.cultures[code]?.groupe_rpg;
    if (g !== null && g !== undefined) return construireGroupe(d, g, o);
    if (Object.keys(d.groupes).length) return null; // table IGN publiée : le code n’a pas de groupe
    // Table IGN pas encore publiée pour cette campagne : campagne antérieure la plus récente.
    for (const p of [...parAnnee].reverse()) {
      if (p.annee >= d.annee) continue;
      const gp = p.cultures[code]?.groupe_rpg;
      if (gp !== null && gp !== undefined) return construireGroupe(p, gp, o);
    }
    return null;
  }

  function construireCulture(d: DonneesAnnee, code: string, o?: Options): Culture {
    const e = d.cultures[code];
    return {
      type: 'culture',
      code,
      libelle: e.libelle,
      chapitre: e.chapitre ? { numero: e.chapitre, libelle: d.chapitres[e.chapitre] ?? null } : null,
      categorie_surface: e.categorie_surface,
      categorie_ecoregime: e.categorie_ecoregime,
      precisions: { ...(e.precisions ?? {}) },
      groupe_rpg: groupeDeCulture(d, code, o),
      hors_notice: e.hors_notice === true,
      note: e.note ?? null,
      annee: d.annee,
      annee_demandee: demandee(o),
    };
  }

  /** Culture principale (CODE_CULTU). Renvoie null pour un code inconnu, sans lever d’exception. */
  function getCulture(code: string, options?: Options): Culture | null {
    const c = normaliserCode(code);
    if (!c) return null;
    const d = candidates('cultures', options?.annee).find((x) => c in x.cultures);
    return d ? construireCulture(d, c, options) : null;
  }

  /** Culture dérobée (CULTURE_D1, CULTURE_D2). Renvoie null pour un code inconnu. */
  function getDerobee(code: string, options?: Options): Derobee | null {
    const c = normaliserCode(code);
    if (!c) return null;
    const d = candidates('derobees', options?.annee).find((x) => c in x.derobees);
    if (!d) return null;
    const e = d.derobees[c];
    return {
      type: 'derobee',
      code: c,
      libelle: e.libelle,
      hors_notice: e.hors_notice === true,
      note: e.note ?? null,
      annee: d.annee,
      annee_demandee: demandee(options),
    };
  }

  /** Vrai si le code est une culture dérobée connue (toutes campagnes, ou la campagne demandée). */
  function isDerobee(code: string, options?: Options): boolean {
    return getDerobee(code, options) !== null;
  }

  /** Groupe de cultures du RPG (CODE_GROUP), par ex. 1, "1" ou "01". */
  function getGroupe(codeGroupe: string | number, options?: Options): Groupe | null {
    const n = Number(String(codeGroupe ?? '').trim());
    if (!Number.isInteger(n) || String(codeGroupe).trim() === '') return null;
    for (const d of candidates('groupes', options?.annee)) {
      const g = construireGroupe(d, n, options);
      if (g) return g;
    }
    return null;
  }

  /** Libellé d’un code précision : le code n’a de sens qu’avec sa culture (001 de BTH ≠ 001 de PPH). */
  function getPrecision(culture: string, precision: string | number, options?: Options): Precision | null {
    const c = normaliserCode(culture);
    const p = String(precision ?? '').trim().padStart(3, '0');
    if (!c || !/^\d{3}$/.test(p)) return null;
    // Campagne qui connaît la culture : sans année, la plus récente qui a cette précision.
    const d =
      options?.annee === undefined || options?.annee === null
        ? candidates('cultures', undefined).find((x) => x.cultures[c]?.precisions?.[p] !== undefined)
        : candidates('cultures', options.annee).find((x) => c in x.cultures);
    if (!d || d.cultures[c].precisions?.[p] === undefined) return null;
    return {
      type: 'precision',
      culture: c,
      code: p,
      libelle: d.cultures[c].precisions![p],
      annee: d.annee,
      annee_demandee: demandee(options),
    };
  }

  /** Décode les champs d’une parcelle du RPG. */
  function decodeParcelle(parcelle: ParcelleRpg, options?: Options): ParcelleDecodee {
    const lireChamp = (nom: string) => {
      const v = parcelle?.[nom] ?? parcelle?.[nom.toLowerCase()];
      return v === null || v === undefined ? '' : String(v).trim();
    };
    const inconnus: string[] = [];
    const cu = lireChamp('CODE_CULTU');
    const culture = cu ? getCulture(cu, options) : null;
    if (cu && !culture) inconnus.push(cu);
    const cg = lireChamp('CODE_GROUP');
    let groupe: Groupe | null = null;
    if (cg && cg.toUpperCase() !== 'NR') {
      groupe = getGroupe(cg, options);
      if (!groupe) inconnus.push(cg);
    } else groupe = culture?.groupe_rpg ?? null;
    const derobee = (champ: string) => {
      const v = lireChamp(champ);
      if (!v) return null;
      const d = getDerobee(v, options);
      if (!d) inconnus.push(v);
      return d;
    };
    return { culture, groupe, derobee_1: derobee('CULTURE_D1'), derobee_2: derobee('CULTURE_D2'), inconnus };
  }

  /**
   * Recherche plein texte dans les libellés des cultures (insensible à la casse et aux accents).
   * Sans année : toutes les campagnes, la plus récente l’emportant pour un même code.
   */
  function searchCultures(texte: string, options?: Options & { limite?: number }): Culture[] {
    const q = normaliser(String(texte ?? ''));
    if (!q) return [];
    const mots = q.split(' ');
    const qCode = normaliserCode(texte);
    const vus = new Set<string>();
    const res: { c: Culture; score: number }[] = [];
    for (const d of candidates('cultures', options?.annee)) {
      for (const [code, e] of Object.entries(d.cultures)) {
        if (vus.has(code)) continue;
        const lib = normaliser(e.libelle);
        const motsLib = lib.split(' ');
        const estCode = code === qCode;
        // Chaque mot cherché doit commencer un mot du libellé (« ble tend » trouve « Blé tendre d’hiver »).
        if (!estCode && !mots.every((m) => motsLib.some((w) => w.startsWith(m)))) continue;
        vus.add(code);
        const score = estCode ? 0 : lib.startsWith(q) ? 1 : motsLib.some((w) => w === mots[0]) ? 2 : 3;
        res.push({ c: construireCulture(d, code, options), score });
      }
    }
    res.sort((a, b) => a.score - b.score || a.c.libelle.localeCompare(b.c.libelle, 'fr'));
    const out = res.map((r) => r.c);
    return options?.limite ? out.slice(0, options.limite) : out;
  }

  /** Campagnes disponibles, par ordre croissant. */
  function anneesDisponibles(): number[] {
    return parAnnee.map((d) => d.annee);
  }

  /** Données brutes d’une campagne (lecture seule), ou undefined. */
  function donneesAnnee(annee: number): Readonly<DonneesAnnee> | undefined {
    return parAnnee.find((d) => d.annee === annee);
  }

  return {
    getCulture,
    getDerobee,
    isDerobee,
    getGroupe,
    getPrecision,
    decodeParcelle,
    searchCultures,
    anneesDisponibles,
    donneesAnnee,
  };
}

export type ApiCodesPac = ReturnType<typeof creerApi>;
