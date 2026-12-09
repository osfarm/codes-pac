import { describe, expect, it } from 'vitest';
import {
  anneesDisponibles,
  decodeParcelle,
  getCulture,
  getDerobee,
  getGroupe,
  getPrecision,
  isDerobee,
  normaliser,
  searchCultures,
} from '../src/index.js';
import * as campagne2024 from '../src/generated/annee-2024.js';

const DERNIERE = Math.max(...anneesDisponibles());

describe('cultures principales', () => {
  it('terre arable (TA) : BTH', () => {
    const c = getCulture('BTH', { annee: 2025 });
    expect(c).toMatchObject({
      code: 'BTH',
      libelle: 'Blé tendre d’hiver',
      categorie_surface: 'TA',
      categorie_ecoregime: 'TA – Céréales d’hiver',
      chapitre: { numero: '1.1' },
      groupe_rpg: { code: 1, libelle: 'Blé tendre', annee: 2025 },
      annee: 2025,
      annee_demandee: 2025,
    });
    expect(c?.precisions).toEqual({ '001': 'Récolte en grains', '002': 'Récolte plante entière' });
  });

  it('prairie permanente (PP) : PPH', () => {
    const c = getCulture('PPH', { annee: 2025 });
    expect(c?.libelle).toBe('Prairie de 6 ans et plus (couvert herbacé)');
    expect(c?.categorie_surface).toBe('PP');
    expect(c?.groupe_rpg?.code).toBe(18);
  });

  it('culture permanente (CP) : VRC', () => {
    const c = getCulture('VRC', { annee: 2025 });
    expect(c?.libelle).toBe('Vigne (sauf vigne rouge)');
    expect(c?.categorie_surface).toBe('CP');
    expect(c?.groupe_rpg?.libelle).toBe('Vignes');
  });

  it('accepte la casse et les espaces', () => {
    expect(getCulture(' bth ')?.code).toBe('BTH');
  });

  it('applique les corrections manuelles (ODS 2026 « Blé tendre » → notice « Blé tendre d’hiver »)', () => {
    expect(getCulture('BTH', { annee: 2026 })?.libelle).toBe('Blé tendre d’hiver');
  });

  it('code hors notice présent dans le RPG : CSE', () => {
    const c = getCulture('CSE', { annee: 2025 });
    expect(c?.hors_notice).toBe(true);
    expect(c?.categorie_surface).toBeNull();
    expect(c?.note).toMatch(/IGN/);
  });
});

describe('cultures dérobées', () => {
  it('DPH = Phacélie (notice 2024)', () => {
    expect(getDerobee('DPH', { annee: 2024 })).toMatchObject({ code: 'DPH', libelle: 'Phacélie', annee: 2024 });
    expect(isDerobee('DPH')).toBe(true);
    expect(isDerobee('dvs')).toBe(true);
  });

  it('une culture principale n’est pas une dérobée', () => {
    expect(isDerobee('BTH')).toBe(false);
    expect(getDerobee('BTH')).toBeNull();
  });
});

describe('codes inconnus : null, jamais d’exception', () => {
  it.each([['XYZ'], [''], ['  '], ['B'], ['BTHX']])('getCulture(%j)', (code) => {
    expect(getCulture(code)).toBeNull();
  });
  it('autres fonctions', () => {
    expect(getDerobee('ZZY')).toBeNull();
    expect(getGroupe(99)).toBeNull();
    expect(getGroupe('abc')).toBeNull();
    expect(getPrecision('BTH', '999')).toBeNull();
    expect(getPrecision('XYZ', '001')).toBeNull();
    // Valeurs inattendues venant d’un SIG ou d’un CSV
    expect(getCulture(null as unknown as string)).toBeNull();
    expect(getCulture(123 as unknown as string)).toBeNull();
    expect(searchCultures('')).toEqual([]);
  });
});

describe('recherche insensible à la casse et aux accents', () => {
  it('« ble tendre » trouve « Blé tendre d’hiver »', () => {
    const codes = searchCultures('ble tendre').map((c) => c.code);
    expect(codes).toContain('BTH');
    expect(codes).toContain('BTP');
  });
  it('« BLÉ TENDRE HIVER » en majuscules accentuées', () => {
    expect(searchCultures('BLÉ TENDRE HIVER').map((c) => c.code)).toEqual(['BTH']);
  });
  it('« epeautre » et « oeillette » (É, Œ)', () => {
    expect(searchCultures('epeautre').map((c) => c.code)).toContain('EPE');
    expect(searchCultures('oeillette').map((c) => c.code)).toContain('OEI');
  });
  it('recherche par code', () => {
    expect(searchCultures('pph')[0].code).toBe('PPH');
  });
  it('normaliser()', () => {
    expect(normaliser('Châtaigneraie d’Œillette')).toBe('chataigneraie d oeillette');
  });
});

describe('choix de la campagne', () => {
  it('sans année : la plus récente', () => {
    expect(getCulture('BTH')?.annee).toBe(DERNIERE);
    expect(getCulture('BTH')?.annee_demandee).toBeNull();
  });
  it('année future : repli sur la plus récente en dessous', () => {
    const c = getCulture('BTH', { annee: 2099 });
    expect(c?.annee).toBe(DERNIERE);
    expect(c?.annee_demandee).toBe(2099);
  });
  it('année antérieure à toutes : la plus ancienne', () => {
    expect(getCulture('BTH', { annee: 2010 })?.annee).toBe(2015);
  });
  it('dérobées 2026 non publiées : repli sur 2025', () => {
    expect(getDerobee('DPH', { annee: 2026 })?.annee).toBe(2025);
  });
  it('sans année, un code absent de la dernière campagne est cherché dans les précédentes', () => {
    expect(getCulture('CSE')?.annee).toBe(2025);
    expect(getCulture('SGE')?.annee).toBe(2023);
  });
  it('groupe RPG 2026 non publié : groupe de 2025, avec son année', () => {
    const c = getCulture('PPH', { annee: 2026 });
    expect(c?.annee).toBe(2026);
    expect(c?.groupe_rpg).toMatchObject({ code: 18, annee: 2025 });
  });
  it('point d’entrée par campagne (codes-pac/2024)', () => {
    expect(campagne2024.annee).toBe(2024);
    expect(campagne2024.getCulture('BTH', { annee: 2026 })?.annee).toBe(2024);
    expect(campagne2024.anneesDisponibles()).toEqual([2024]);
  });
});

describe('campagnes 2015 à 2022 (data.gouv + table IGN RPG.2022:codes_cultures)', () => {
  it('une campagne par année', () => {
    for (let annee = 2015; annee <= 2022; annee++) {
      expect(getCulture('BTH', { annee })).toMatchObject({ annee, annee_demandee: annee, categorie_ecoregime: null });
    }
    expect(getCulture('BTH', { annee: 2018 })?.chapitre).toBeNull(); // pas de chapitre avant 2020
    expect(getCulture('BTH', { annee: 2021 })?.chapitre).toEqual({ numero: '1.1', libelle: 'CÉRÉALES ET PSEUDO-CÉRÉALES' });
  });
  it('codes disparus en 2023 (MIE, J6S)', () => {
    expect(getCulture('MIE', { annee: 2019 })).toMatchObject({
      libelle: 'Maïs ensilage',
      categorie_surface: 'TA',
      groupe_rpg: { code: 2, annee: 2019 },
      annee: 2019,
    });
    expect(getCulture('J6S', { annee: 2016 })?.groupe_rpg?.code).toBe(11);
    expect(getCulture('MIE')?.annee).toBe(2022); // sans année : la campagne la plus récente qui le connaît
    expect(getCulture('MIE', { annee: 2024 })).toBeNull();
  });
  it('codes qui ont changé de sens en 2023 (MPC, JNO)', () => {
    expect(getCulture('JNO', { annee: 2020 })?.libelle).toBe('Jachère noire');
    expect(getCulture('JNO', { annee: 2023 })?.libelle).toBe('Jachère sanitaire imposée par l’administration');
    expect(getCulture('JNO')?.annee).toBe(DERNIERE);
    expect(getCulture('MPC', { annee: 2021 })?.libelle).toMatch(/^Mélange de protéagineux prépondérants/);
  });
  it('catégorie de surface de l’année (data.gouv)', () => {
    expect(getCulture('J6P', { annee: 2017 })?.categorie_surface).toBe('CP');
    expect(getCulture('J6P', { annee: 2021 })?.categorie_surface).toBe('PP');
    expect(getCulture('AVO', { annee: 2019 })?.categorie_surface).toBe('TA');
    expect(getCulture('AVO', { annee: 2020 })?.categorie_surface).toBe('CP');
  });
  it('catégorie absente de la source : déduite du groupe RPG', () => {
    expect(getCulture('BCA', { annee: 2019 })?.categorie_surface).toBe('CP'); // groupe 20
    expect(getCulture('JNO', { annee: 2019 })?.categorie_surface).toBe('TA'); // « -- » dans la source, groupe 11
    expect(getCulture('ACA', { annee: 2019 })?.categorie_surface).toBeNull(); // groupe 28 : catégories mêlées
  });
  it('code absent du fichier de l’année mais dans la table IGN : hors notice', () => {
    expect(getCulture('FF5', { annee: 2015 })?.hors_notice).toBe(false);
    expect(getCulture('FF5', { annee: 2020 })).toMatchObject({ annee: 2020, hors_notice: true, groupe_rpg: { code: 16 } });
  });
  it('code inconnu de l’année : campagnes suivantes, jusqu’à 2023', () => {
    expect(getCulture('JAC', { annee: 2018 })).toMatchObject({ annee: 2023, annee_demandee: 2018 });
    expect(getCulture('BTH', { annee: 2020 })?.precisions).toEqual({}); // pas de précisions de 2023
    expect(getPrecision('BTH', '001', { annee: 2020 })).toBeNull();
  });
  it('groupes et dérobées', () => {
    expect(getGroupe(18, { annee: 2017 })).toMatchObject({ libelle: 'Prairies permanentes', annee: 2017 });
    expect(getDerobee('DPH', { annee: 2022 })).toMatchObject({ libelle: 'Phacélie', annee: 2022 });
    expect(getDerobee('DPH', { annee: 2018 })?.annee).toBe(2021); // pas de dérobées avant 2021
    const p = decodeParcelle({ code_cultu: 'MIE', code_group: '2' }, { annee: 2018 });
    expect(p.culture?.libelle).toBe('Maïs ensilage');
    expect(p.inconnus).toEqual([]);
  });
  it('recherche', () => {
    expect(searchCultures('mais ensilage', { annee: 2018 }).map((c) => c.code)).toContain('MIE');
    expect(searchCultures('mais ensilage', { annee: 2024 }).map((c) => c.code)).not.toContain('MIE');
  });
});

describe('précisions et parcelles', () => {
  it('un même code précision dépend de la culture', () => {
    expect(getPrecision('BTH', '001')?.libelle).toBe('Récolte en grains');
    expect(getPrecision('PPH', 1)?.libelle).toBe('Prairie essentiellement de fauche');
  });
  it('les précisions changent selon la campagne (AAR 003)', () => {
    expect(getPrecision('AAR', '003', { annee: 2024 })?.libelle).toBe('Carvi, Cerfeuil, Ciboulette');
    expect(getPrecision('AAR', '003', { annee: 2025 })).toBeNull();
  });
  it('decodeParcelle (champs RPG en majuscules)', () => {
    const p = decodeParcelle({ CODE_CULTU: 'BTH', CODE_GROUP: '1', CULTURE_D1: 'DPH', CULTURE_D2: 'DVS' }, { annee: 2024 });
    expect(p.culture?.libelle).toBe('Blé tendre d’hiver');
    expect(p.groupe?.libelle).toBe('Blé tendre');
    expect(p.derobee_1?.libelle).toBe('Phacélie');
    expect(p.derobee_2?.libelle).toBe('Vesce');
    expect(p.inconnus).toEqual([]);
  });
  it('decodeParcelle (minuscules, champs vides, code inconnu)', () => {
    const p = decodeParcelle({ code_cultu: 'PPH', code_group: null, culture_d1: '', culture_d2: 'QQQ' });
    expect(p.culture?.code).toBe('PPH');
    expect(p.groupe?.code).toBe(18); // déduit du code culture
    expect(p.derobee_1).toBeNull();
    expect(p.derobee_2).toBeNull();
    expect(p.inconnus).toEqual(['QQQ']);
  });
});
