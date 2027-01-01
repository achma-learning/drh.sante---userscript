// Les quatre autres rubriques. Dates, types et nombres 2020-2024 : texte indexé du site ;
// HTML, lignes 2026-2027 et dates marquées (f) : FICTIFS.
const test = require('node:test');
const eq = require('node:assert').strict;
const BARE = require('./bare.js');
const path = require('node:path');
const { chromium } = require('playwright');
const C = require('../drh-concours-stats.user.js');
const SHOTS = process.env.SHOTS;
const BASE = 'https://drh.sante.gov.ma/Pages/';
const a = (t, h = '/d.pdf') => `<a href="${h}">${t}</a>`;
const table = (head, rows) => `<table><tr>${head.map((x) => `<td>${x}</td>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>`;
const MENU = `<div class="menuside deroulant"><ul id="zz4_RootAspMenu"><li><a href="/Pages/Concours.aspx">Concours</a></li><li><a href="/Pages/EAP_D.aspx">Examens</a></li><li><a href="/Pages/AAC_D.aspx">Avancement au choix</a></li><li><a href="/Pages/MA_D.aspx">Mutation</a></li><li><a href="/Pages/AC_D.aspx">Postes de responsabilité</a></li><li><a href="/Pages/Caps.aspx">Paramédical</a></li></ul></div>`;
const wrap = (b) => `<!DOCTYPE html><meta charset="utf-8"><body>${MENU}<table><tr><td>${b}</td></tr></table>`;

const MA = ['Date Session', 'Date Publication', 'type mouvement', 'Titre', 'Avis', 'Planning', 'Inscription', 'postes ouverts', 'Liste des participants', 'Résultat final'];
const ma = (s, p, t, title, res, h) => [s, p, t, title, a('Avis', h), a('Planning'), a('Inscription'), a('Postes ouverts'), '\u200b', res ? a('Résultat') : ''];
const zad = (h) => ma('04/07/2023', '13/06/2023', "Zone d'accès difficile", 'ZAD 2023', 1, h);
const eap = (s, g, n) => [s, '', g, a('Avis'), n, ''];
const PAGES = {
  MA_D: wrap(`<h3>Corps : Médical</h3>${table(MA, [
    ma('20/12/2026', '10/12/2026', 'Régulier', 'Mouvement 2026'),
    ma('13/05/2024', '16/04/2024', 'Réunion de conjoint', 'Mouvement 2024', 1),
    ma('07/09/2023', '31/08/2023', 'Régulier', "mouvement de mutation régulier du corps médical au titre de l'année 2022-2023"),
    zad('/a.pdf')])}
    <h3><strong>Corps : Paramédical</strong></h3>${table(MA, [ma('15/01/2027', '20/12/2026', 'Réunion de conjoint', 'Mouvement 2027')])}`),
  MA_D_Medical_Ts: wrap(table(MA, [zad('/b.pdf'), ma('14/04/2023', '', 'Raisons de santé', 'Mouvement 2023')])),
  EAP_D: wrap(table(['Date de Session', 'Date de Publication', 'Grade', 'Avis', 'Postes Ouverts', 'Résultat'], [
    eap('22/10/2023', 'Pharmacien Grade Principal', '26'), eap('22/10/2023', 'Pharmacien Grade Exceptionnel', '20'),
    eap('22/01/2023', 'Médecin HORS Grade', '816'), eap('22/01/2023', 'Pharmacien HORS Grade', '153'),
    eap('04/12/2022', 'Pharmacien Grade Principal', '18'), eap('04/12/2022', 'Pharmacien Grade Exceptionnel', '27'),
    eap('26/12/2021', 'Pharmacien Grade Principal', '12'), eap('27/12/2020', 'Pharmacien Grade Principal', '17'),
    eap('22/10/2023', 'Infirmier Grade Principal', '500')])), // (f)
  AAC_D: wrap(table(['Date CAP', 'Date Publication', 'Grade', 'Liste', 'Résultat CAP'], [
    ['20/01/2027', '', 'Assistant médical Grade Principal', a('Liste'), ''], // (f)
    ['02/05/2024', '22/05/2024', 'Administrateur 2ème Grade', a('Liste'), a('Sans Quota')], // publication (f)
    ['02/05/2024', '12/05/2024', 'Technicien 2ème Grade', a('Liste'), '']])),
  AC_D: wrap(table(['Date Session', 'Date Publication', 'Titre', 'Avis', 'Formulaire', 'Planning', 'Résultat'], [
    ['15/12/2026', '15/12/2026', "Appel à candidature pour le poste de chef de pôle à l'hôpital d'Agadir", a('Avis'), '', '', ''], // (f)
    ['02/05/2024', '02/05/2024', 'Appel à candidature pour le poste de directeur régional de la région de Dakhla-Oued Eddahab', a('Avis'), a('F'), '', ''],
    ['02/05/2024', '02/05/2024', 'Appel à candidature pour les postes de chefs de division et de service aux services centraux', a('Avis'), a('F'), '', ''],
    ['06/03/2024', '06/03/2024', 'Appel à candidature pour le poste de directeur du CHU de la région de Marrakech', a('Avis'), a('F'), '', a('Résultat')]])),
};

test('adresses → rubrique', () => {
  const id = (u) => C.profileOf(BASE + u)?.id ?? null;
  eq.equal(id('Concours.aspx'), 'concours');
  eq.equal(id('ConcoursRegion/F%C3%A9s-Mekn%C3%A8s.aspx'), 'concours');
  eq.equal(id('EAP_D_Medical.aspx'), 'eap');
  eq.equal(id('MA_D.aspx'), 'mutation');
  eq.equal(id('AAC_D.aspx'), 'avancement');
  eq.equal(id('AC_D_Admin.aspx'), 'avancement');
  eq.equal(id('AC_D.aspx'), 'responsabilite');
  for (const u of ['Dol%C3%A9ances-et-R%C3%A9clamations.aspx', 'Bibliotheque.aspx', 'Caps.aspx', 'Accueil.aspx']) eq.equal(id(u), null, u);
});
test('corps', () => {
  eq.equal(C.corpsOf('MA_D_Medical_Ts'), 'Médical');
  eq.equal(C.corpsOf('EAP_D_ParaMedical'), 'Paramédical');
  eq.equal(C.corpsOf('Concours_Ex_D_Adminstratif_D'), 'Administratif et technique');
  eq.equal(C.corpsOf('Infirmier(e) et Technicien de Santé 1er Grade'), 'Paramédical');
  eq.equal(C.corpsOf('Technicien 2ème Grade'), 'Administratif et technique');
  eq.equal(C.corpsOf('Mouvement 2024'), null);
});
test('types de poste', () => {
  const f = C.PROFILES.find((p) => p.id === 'responsabilite').classify;
  const k = (t) => f(() => t).label;
  eq.equal(k('chef de la division des marchés aux services centraux'), 'Chef de division');
  eq.equal(k('chef de service des urgences'), 'Chef de service');
  eq.equal(k('Appel à candidature pour le poste de directeur du CHU'), 'Directeur de CHU');
  eq.equal(k("directeur de l'hôpital provincial"), 'Directeur');
  eq.equal(k('Appel à candidature'), 'Autre poste');
});

test('variantes dans le navigateur', { concurrency: true }, async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const open = async (file, html, role = '') => {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 1000 } });
    await ctx.addInitScript((r) => { if (r !== null && localStorage.getItem('drh-concours-stats:role') === null) localStorage.setItem('drh-concours-stats:role', r); }, role);
    const page = await ctx.newPage();
    page.errors = []; page.on('pageerror', (e) => page.errors.push(e.message));
    await page.clock.setFixedTime(new Date('2026-12-26T12:00:00Z'));
    await page.route('**/*', (r) => {
      const f = decodeURIComponent(r.request().url()).replace(BASE, '').replace('.aspx', '');
      r.fulfill({ contentType: 'text/html; charset=utf-8', body: html || PAGES[f] || wrap('') });
    });
    await page.goto(`${BASE + file}.aspx#drh-stats`);
    await page.addScriptTag({ content: BARE });
    return page;
  };
  const go = (file, role) => open(file, null, role);
  const tiles = (p) => p.locator('.tile .val').allTextContents();
  const line = async (p, n) => (await p.locator('tbody tr', { has: p.locator('th', { hasText: n }) }).locator('td').allTextContents()).join(' | ');
  const shot = (p, n) => (SHOTS ? p.screenshot({ path: `${SHOTS}/v2-${n}.png` }) : null);

  await Promise.all([
    t.test('mutation', async () => {
      const p = await go('MA_D');
      eq.deepEqual(await tiles(p), ['5', '2', '1']); // 2023 : 2, 2024 : 1, 2025 : 0
      eq.deepEqual(await p.locator('.live .chip').allTextContents(), ['!À vérifier vite', '!À vérifier vite']);
      eq.equal(await line(p, 'Mouvement régulier'), '2 | 1 | 0,3 | 0');
      eq.deepEqual(await p.getByLabel('Corps').locator('option').allTextContents(), ['Tous les corps', 'Médical', 'Paramédical']);
      await p.getByRole('button', { name: 'Lire toute la rubrique' }).click();
      await p.getByRole('button', { name: 'Actualiser la rubrique' }).waitFor();
      eq.equal((await tiles(p))[0], '6'); // ZAD présent sur deux pages : compté une fois
      await shot(p, 'mutation');
      await p.getByRole('tab', { name: 'Guide' }).click();
      await shot(p, 'mutation-guide');
      eq.deepEqual(p.errors, []);
    }),
    t.test('examens', async () => {
      const p = await go('EAP_D', 'pharmacien');
      eq.equal((await tiles(p))[0], '273'); // 26+20+153+18+27+12+17 : médecins et infirmiers sont filtrés
      eq.equal(await line(p, 'Pharmacien grade principal'), '73 | 4 | 0 | 18,3 | 17,5 | 12 – 26');
      await shot(p, 'eap');
      eq.deepEqual(p.errors, []);
    }),
    t.test('avancement', async () => {
      const p = await go('AAC_D');
      eq.deepEqual(await tiles(p), ['3', '1', '2']); // corps administratif : 2 en 2024, rien ensuite, donc 2025 n'est pas compté comme un zéro
      eq.ok((await p.locator('.keys').textContent()).includes('15 jours')); // médiane de 20 et 10
      eq.equal(await p.locator('.live .chip').textContent(), '→CAP à venir');
      eq.deepEqual(p.errors, []);
    }),
    t.test('postes de responsabilité', async () => {
      const p = await go('AC_D');
      eq.deepEqual(await tiles(p), ['4', '1', '1,5']);
      for (const n of ['Directeur régional', 'Directeur de CHU', 'Chefs de division et de service', 'Chef de pôle']) eq.ok(await line(p, n), n);
      eq.deepEqual((await p.locator('.hb span').allTextContents()).sort(), ['Dakhla-Oued Ed-Dahab', 'Marrakech-Safi', 'Services centraux', 'Souss-Massa']);
      eq.deepEqual(await p.locator('figure .cap').allTextContents(), ['3', '0', '1']);
      eq.equal(await p.getByRole('button', { name: 'Lire toute la rubrique' }).count(), 0);
      await shot(p, 'responsabilite');
      eq.deepEqual(p.errors, []);
    }),
    t.test('onglets groupés avant les tableaux : corps non deviné', async () => {
      const tabs = '<a>Médical</a><a>Paramédical</a>';
      const p = await open('MA_D', wrap(tabs + table(MA, [ma('07/09/2023', '', 'Régulier', 'Mouvement 2023')])));
      await p.getByRole('tab', { name: 'Données' }).click();
      eq.ok((await p.locator('.data').textContent()).includes('Corps non précisé'));
    }),
    t.test('page hors rubrique : assistant sans rapport', async () => {
      const p = await open('Caps');
      await p.getByRole('button', { name: 'Assistant DRH' }).click();
      eq.deepEqual(await p.getByRole('tab').allTextContents(), ['En ce moment', 'Statistiques', 'Liens', 'Guide']);
      eq.deepEqual(p.errors, []);
    }),
  ]);
});
