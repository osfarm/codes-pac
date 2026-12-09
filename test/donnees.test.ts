import { describe, expect, it } from 'vitest';
// Scripts d’outillage en JavaScript (non typés) : on teste ici les données et leur schéma.
// @ts-expect-error module .mjs sans déclaration de types
import { creerValidateurs, validerAnnee } from '../scripts/validate.mjs';
// @ts-expect-error module .mjs sans déclaration de types
import { anneesDisponibles, lireAnnee, lireCampagne } from '../scripts/lib/donnees.mjs';

const annees: number[] = anneesDisponibles();
const validateurs = creerValidateurs();

describe('validation des YAML contre le schéma', () => {
  it('au moins 2023 à 2026', () => {
    expect(annees).toEqual(expect.arrayContaining([2023, 2024, 2025, 2026]));
  });

  it.each(annees)('data/%i est valide (schéma + références croisées)', (annee) => {
    expect(validerAnnee(annee, validateurs)).toEqual([]);
  });

  it('le schéma rejette les entrées invalides', () => {
    const v = validateurs.cultures;
    const ok = { libelle: 'X', chapitre: '1.1', categorie_surface: 'TA', categorie_ecoregime: 'CP', groupe_rpg: 1 };
    expect(v({ BTH: ok })).toBe(true);
    expect(v({ bth: ok })).toBe(false); // code en minuscules
    expect(v({ BTHX: ok })).toBe(false); // 4 caractères
    expect(v({ BTH: { ...ok, categorie_surface: 'XX' } })).toBe(false);
    expect(v({ BTH: { ...ok, categorie_ecoregime: 'TA - Céréales d’hiver' } })).toBe(false); // tiret non normalisé
    expect(v({ BTH: { ...ok, precisions: { '1': 'a' } } })).toBe(false);
    expect(v({ BTH: { ...ok, champ_inconnu: 1 } })).toBe(false);
    expect(v({ BTH: { ...ok, corrections: { libelle: { valeur_source: 'Y' } } } })).toBe(false); // motif manquant
  });

  it('chaque campagne a des cultures et des chapitres (sauf la nomenclature historique, sans notice)', () => {
    for (const a of annees) {
      const d = lireAnnee(a);
      expect(Object.keys(d.cultures).length).toBeGreaterThan(100);
      if (!lireCampagne(a).historique) expect(Object.keys(d.chapitres).length).toBeGreaterThan(10);
    }
  });

  it('nomenclature historique 2015-2022 : 352 codes de la table IGN', () => {
    expect(annees).toContain(2022);
    expect(lireCampagne(2022)).toMatchObject({ historique: true, premiere_annee: 2015 });
    expect(Object.keys(lireAnnee(2022).cultures)).toHaveLength(352);
  });

  it('le schéma de campagne.yml rejette les clés inconnues', () => {
    expect(validateurs.campagne({ historique: true })).toBe(true);
    expect(validateurs.campagne({ historique: false })).toBe(false);
    expect(validateurs.campagne({ autre: 1 })).toBe(false);
  });
});
