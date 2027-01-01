// Test de bout en bout : le vrai script, dans Chromium, sur un site simulé.
const test = require('node:test');
const eq = require('node:assert').strict;
const BARE = require('./bare.js');
const path = require('node:path');
const { chromium } = require('playwright');
const P = require('./pages.js');
const SHOTS = process.env.SHOTS; // dossier facultatif pour les captures
const BASE = 'https://drh.sante.gov.ma/Pages/';

async function open(browser, file, { opts = {}, broken = [], late, role = '' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 1000 }, ...opts });
  await ctx.addInitScript((r) => { if (r !== null && localStorage.getItem('drh-concours-stats:role') === null) localStorage.setItem('drh-concours-stats:role', r); }, role);
  const page = await ctx.newPage();
  const seen = [], errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-12-26T12:00:00Z'));
  await page.route('**/*', (r) => {
    const u = decodeURIComponent(r.request().url()).replace(BASE, '');
    seen.push(u);
    if (broken.some((b) => u.includes(b))) return r.fulfill({ status: 503, body: 'x' });
    const html = u.includes('Oriental') ? P.oriental : u.includes('Marrakech') ? P.marrakech : u.includes('Souss') ? P.souss
      : u.includes('Medical_D') ? P.medical : u.includes('Concours_Ex_C') ? P.national : P.vide;
    return r.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
  });
  await page.goto(`${BASE + file}#drh-stats`); // ouvre directement le rapport
  // Playwright n'intercepte pas la suite d'une redirection : on imite la réponse finale de fetch.
  await page.evaluate(([on, to]) => {
    const real = window.fetch;
    window.fetch = (u, o) => (on && u.includes('Guelmim') ? Promise.resolve({ ok: true, url: to, text: async () => '' }) : real(u, o));
  }, [broken.length > 0, `${BASE}Accueil.aspx`]);
  await page.addScriptTag({ content: BARE });
  if (late) await page.evaluate((html) => setTimeout(() => { document.querySelector('p').outerHTML = html; }, 1500), late);
  return { page, ctx, seen, errors };
}
const tiles = (p) => p.locator('.tile .val').allTextContents();
const line = async (p, name) => (await p.locator('tbody tr', { has: p.locator('th', { hasText: name }) }).locator('td').allTextContents()).join(' | ');
const shot = (p, n) => (SHOTS ? p.screenshot({ path: `${SHOTS}/${n}.png` }) : null);

test('interface', { concurrency: true }, async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());

  await Promise.all([
    t.test('une page : totaux, statuts, moyenne', async () => {
      const { page, errors } = await open(browser, 'ConcoursRegion/Oriental.aspx', { role: 'medecin' });
      eq.deepEqual(await tiles(page), ['94', '12', '20,5']); // (38 + 44 + 0 + 0) / 4 : 2025 et 2026 sont de vrais zéros
      eq.equal(await line(page, 'Médecin 1er grade'), '94 | 5 | 12 | 20,5 | 19 | 0 – 44');
      eq.equal(await page.locator('tbody th', { hasText: 'Pharmacien' }).count(), 0);
      eq.deepEqual(await page.locator('.live .chip').allTextContents(), ['!À vérifier vite']);
      eq.deepEqual(await page.locator('figure').first().locator('.tick').allTextContents(), ['2023', '2024', '2025', '2026', '2027*']);
      eq.deepEqual(await page.locator('figure').first().locator('.cap').allTextContents(), ['38', '44', '0', '0', '12']);
      await shot(page, 'page');
      await page.getByRole('button', { name: 'Métier : Médecin' }).click();
      await page.locator('.choose button', { hasText: 'Tout voir' }).click();
      eq.equal((await tiles(page))[0], '240'); // + 108 + 35 ; la table de mise en page n'est pas comptée
      eq.deepEqual(errors, []);
    }),
    t.test('toutes les régions : doublons, échecs, cache, lien piégé', async () => {
      const { page, seen, errors, ctx } = await open(browser, 'ConcoursRegion/Oriental.aspx', { broken: ['Casablanca'] });
      await page.getByRole('button', { name: 'Lire tous les concours' }).click();
      await page.getByRole('button', { name: 'Actualiser la rubrique' }).waitFor();
      eq.deepEqual(await tiles(page), ['457', '55', '270']); // seule 2024 est couverte par les trois corps : 127 + 108 + 35
      eq.equal(await line(page, 'Médecin 1er grade'), '267 | 10 | 52 | 53,8 | 46,5 | 0 – 122');
      eq.equal(await line(page, 'Pharmacien 1er grade'), '47 | 6 | 3 | 10 | 2,5 | 0 – 35');
      const warn = await page.locator('.warn').textContent();
      for (const s of ['Casablanca-Settat (HTTP 503)', 'Guelmim-Oued-Noun (redirigée)', 'Rien de reconnu sur', 'Dakhla', 'sans nombre de postes']) eq.ok(warn.includes(s), s);
      eq.ok(!seen.some((u) => u.includes('EAP')), 'les promotions internes ne sont pas lues');
      eq.equal(seen.filter((u) => u.includes('Casablanca')).length, 2, 'panne : un seul nouvel essai');
      eq.equal(new Set(seen).size, seen.length - 1, 'aucune autre page lue deux fois');
      await shot(page, 'regions');
      await page.locator('main').evaluate((m) => { m.scrollTop = 620; });
      await shot(page, 'regions2');
      await page.locator('main').evaluate((m) => { m.scrollTop = 99999; });
      await shot(page, 'regions3');
      await page.getByRole('tab', { name: 'Données' }).click();
      eq.equal(await page.locator('.panel a[href^="javascript"]').count(), 0);
      eq.equal(await page.locator('.data tbody tr').count(), 18);
      const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /CSV/ }).click()]);
      const csv = require('node:fs').readFileSync(await dl.path(), 'utf8');
      eq.equal(csv.split('\r\n').length, 19);
      eq.ok(csv.includes('Médecin 1er grade;L\'Oriental;12;À vérifier vite'));
      await shot(page, 'donnees');
      await page.getByRole('tab', { name: 'Guide' }).click();
      await shot(page, 'guide');
      await page.keyboard.press('Escape');
      eq.equal(await page.locator('.panel').isVisible(), false);
      eq.deepEqual(errors, []);
      await ctx.close();
    }),
    t.test('cache : pas de seconde lecture si tout a réussi', async () => {
      const { page, seen } = await open(browser, 'ConcoursRegion/Marrakech-Safi.aspx');
      await page.getByRole('button', { name: 'Lire tous les concours' }).click();
      await page.getByRole('button', { name: 'Cette page' }).click({ timeout: 20000 });
      const n = seen.length;
      await page.getByRole('button', { name: 'Lire tous les concours' }).click();
      await page.getByRole('button', { name: 'Actualiser la rubrique' }).waitFor();
      eq.equal(seen.length, n);
      eq.equal((await tiles(page))[0], '457');
    }),
    t.test('page vide, puis liste chargée en retard', async () => {
      const a = await open(browser, 'ConcoursRegion/Dakhla.aspx');
      eq.ok((await a.page.locator('main').textContent()).includes('Aucun tableau reconnu'));
      await a.page.getByRole('button', { name: 'Copier le diagnostic' }).waitFor();
      const late = P.marrakech.match(/<table><tr>[\s\S]*?<\/table>/)[0];
      const b = await open(browser, 'ConcoursRegion/Dakhla.aspx', { late });
      await b.page.locator('.tile').first().waitFor({ timeout: 6000 });
      eq.equal((await tiles(b.page))[0], '103');
    }),
    t.test('mobile sombre : rien ne déborde', async () => {
      const { page } = await open(browser, 'ConcoursRegion/Oriental.aspx', { opts: { viewport: { width: 375, height: 760 }, colorScheme: 'dark' } });
      for (const tab of ['Rapport', 'Données', 'Guide']) {
        await page.getByRole('tab', { name: tab }).click();
        eq.ok(await page.locator('main').evaluate((m) => m.scrollWidth <= m.clientWidth), tab);
      }
      await page.getByRole('tab', { name: 'Rapport' }).click();
      await shot(page, 'mobile');
    }),
  ]);
});
