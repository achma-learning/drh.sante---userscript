// Les deux vues de Concours.aspx. Adresses et titres : donnés par l'utilisateur. Lignes « centrales » 2023-2024 :
// texte indexé du site. HTML FICTIF ; contenu de Concours_.aspx inconnu, supposé être une liste de liens.
const test = require('node:test');
const eq = require('node:assert').strict;
const BARE = require('./bare.js');
const path = require('node:path');
const { chromium } = require('playwright');
const C = require('../drh-concours-stats.user.js');
const P = require('./pages.js');
const SHOTS = process.env.SHOTS;
const BASE = 'https://drh.sante.gov.ma/Pages/';
const page = (b) => `<!DOCTYPE html><meta charset="utf-8"><body>${b}`;
const hub = (c, r) => page(`<nav><a href="/Pages/Concours.aspx">Concours</a><a href="/Pages/MA_D.aspx">Mutation</a></nav>
  <a href="${c}"><span>Concours organisés par l'Administration&nbsp;Centrale</span></a> <a href="${r}">Concours organisés par les Directions Régionales</a>`);
const HUB = hub('/Pages/Concours_Ex_C.aspx', '/Pages/Concours_.aspx');
const table = (rows) => `<table><tr><td>Date de Session</td><td>Date de Publication</td><td>Grade</td><td>Avis</td><td>Postes Ouverts</td><td>Résultat</td></tr>${rows.map(([s, g, r, n, h]) => `<tr><td>${s}</td><td></td><td>${g}</td><td><a href="${h || '/a.pdf'}">${r}</a></td><td>${n}</td><td></td></tr>`).join('')}</table>`;
const CENTRAL = page(`${table([['07/05/2023', 'Pharmacien Premier Grade', '', '30'], ['19/03/2023', 'Infirmier(e) et Technicien de Santé 1ER GRADE', '', '18'],
  ['02/06/2024', "Ingénieur d'Etat 1er Grade", '', '10'], ['29/09/2024', 'Administrateur 2eme Grade', '', '192']])}<a href="/Pages/Concours_Ex_D_Adminstratif.aspx">Archives</a>`);
const SITE = {
  Concours: HUB, Concours_Ex_C: CENTRAL,
  Concours_: page('<a href="/Pages/ConcoursRegion/Oriental.aspx">Oriental</a><a href="/Pages/ConcoursRegion/Marrakech-Safi.aspx">Marrakech</a>'),
  // Page sans suffixe : une ligne déjà vue côté central, une autre que rien ne permet d'attribuer.
  Concours_Ex_D_Adminstratif: page(table([['29/09/2024', 'Administrateur 2eme Grade', '', '192', '/b.pdf'], ['13/10/2024', 'Administrateur 2eme Grade', '', '160']])),
  'ConcoursRegion/Oriental': P.oriental, 'ConcoursRegion/Marrakech-Safi': P.marrakech,
};

test('organisateur selon l’adresse', () => {
  const o = (u, h) => C.originOf(`${BASE + u}.aspx`, h);
  eq.equal(o('Concours_Ex_C'), 'central');
  eq.equal(o('Concours_'), 'regional');
  eq.equal(o('ConcoursRegion/Oriental'), 'regional');
  eq.equal(o('Concours_Ex_D_Adminstratif_C'), 'central');
  eq.equal(o('Concours_Ex_D_Medical_D'), 'regional');
  eq.equal(o('Concours_Ex_D_Adminstratif'), null);
  eq.equal(o('Concours'), null);
  eq.equal(o('Concours_Ex_D', { central: `${BASE}Concours_Ex_D.aspx` }), 'central', 'le lien du site prime sur le nom');
  eq.equal(C.profileOf(`${BASE}Concours_.aspx`).id, 'concours');
});

test('vues', { concurrency: true }, async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const open = async (file, site = SITE, opts = {}, role = '') => {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 1000 }, ...opts });
    await ctx.addInitScript((r) => { if (r !== null && localStorage.getItem('drh-concours-stats:role') === null) localStorage.setItem('drh-concours-stats:role', r); }, role);
    const p = await ctx.newPage();
    p.errors = []; p.seen = []; p.on('pageerror', (e) => p.errors.push(e.message));
    await p.clock.setFixedTime(new Date('2026-12-26T12:00:00Z'));
    await p.route('**/*', (r) => {
      const f = decodeURIComponent(r.request().url()).replace(BASE, '').replace('.aspx', '');
      p.seen.push(f); r.fulfill({ contentType: 'text/html; charset=utf-8', body: site[f] || page('') });
    });
    await p.goto(`${BASE + file}.aspx#drh-stats`);
    await p.addScriptTag({ content: BARE });
    return p;
  };
  const total = async (p) => (await p.locator('.tile .val').allTextContents())[0];
  const ready = (p) => p.getByRole('button', { name: 'Actualiser la rubrique' }).waitFor({ timeout: 15000 });
  const shot = (p, n) => (SHOTS ? p.screenshot({ path: `${SHOTS}/v21-${n}.png` }) : null);

  await Promise.all([
    t.test('page de choix → centrale, puis régionale', async () => {
      const p = await open('Concours');
      eq.deepEqual(await p.locator('.choose strong').allTextContents(), ['Administration centrale', 'Directions régionales', 'Les deux']);
      await shot(p, 'choix');
      await p.locator('.choose button').first().click();
      await ready(p);
      eq.ok(!p.seen.some((u) => u.startsWith('ConcoursRegion')), 'vue centrale : aucune page régionale lue');
      eq.deepEqual(await p.locator('main .tile .val').count(), 3);
      eq.equal(await total(p), '250'); // 30+18+10+192 ; les 160 non attribués sont exclus
      const n = p.seen.length;
      await p.getByLabel('Organisateur').selectOption('regional');
      await p.locator('header', { hasText: 'Directions régionales :' }).waitFor({ timeout: 15000 });
      eq.ok(p.seen.length > n && p.seen.includes('ConcoursRegion/Marrakech-Safi'));
      eq.equal(await total(p), '343'); // Oriental 240 + Marrakech 103
      eq.ok(!(await p.getByLabel('Région').locator('option').allTextContents()).includes('Administration centrale'));
      eq.deepEqual(p.errors, []);
    }),
    t.test('les deux : comparaison, puis filtre sans relire le site', async () => {
      const p = await open('Concours');
      await p.locator('.choose button').nth(2).click();
      await ready(p);
      eq.equal(await total(p), '753'); // 250 + 343 + 160 non attribués ; 192 compté une fois
      eq.deepEqual((await p.locator('.hbars').first().locator('.hb').allTextContents()), ['Administration centrale250', 'Directions régionales343']);
      await p.locator('.hbars').first().scrollIntoViewIfNeeded();
      await shot(p, 'deux');
      const n = p.seen.length;
      await p.getByLabel('Organisateur').selectOption('central');
      eq.equal(await total(p), '250');
      eq.equal(p.seen.length, n);
      await p.getByLabel('Organisateur').selectOption('');
      eq.ok((await p.locator('.warn').textContent()).includes('1 concours sans organisateur identifiable'));
      eq.deepEqual(p.errors, []);
    }),
    t.test('Concours_ : la vue régionale est proposée en premier', async () => {
      const p = await open('Concours_');
      eq.equal(await p.locator('.choose strong').first().textContent(), 'Directions régionales');
    }),
    t.test('Concours_Ex_C : lue directement', async () => {
      const p = await open('Concours_Ex_C', SITE, {}, 'pharmacien');
      eq.equal(await total(p), '30');
      eq.ok((await p.locator('header').textContent()).includes('Cette page : Administration centrale'));
    }),
    t.test('adresse renommée : retrouvée par le texte du lien', async () => {
      const p = await open('Concours', { ...SITE, Concours: hub('/Pages/Concours2027.aspx', '/Pages/Concours_.aspx'), Concours_Ex_C: '', Concours2027: CENTRAL }, {}, 'pharmacien');
      await p.locator('.choose button').first().click();
      await ready(p);
      eq.equal(await total(p), '30');
    }),
    t.test('mobile : trois filtres sans débordement', async () => {
      const p = await open('Concours', SITE, { viewport: { width: 375, height: 760 } });
      await p.locator('.choose button').nth(2).click();
      await ready(p);
      eq.ok(await p.locator('.panel').evaluate((m) => m.scrollWidth <= m.clientWidth));
      await shot(p, 'mobile');
    }),
  ]);
});
