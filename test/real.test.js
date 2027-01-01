// Pages RÉELLES du site (code source fourni par l'utilisateur, 26/12/2026) : test/fixtures.
// Seul l'historique de Dakhla et les pages « Administratif » et « Paramédical » servis ici sont fabriqués.
const test = require('node:test');
const eq = require('node:assert').strict;
const BARE = require('./bare.js');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const SHOTS = process.env.SHOTS;
const BASE = 'https://drh.sante.gov.ma/Pages/';
const read = (f) => fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8')
  .replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style id="SPThemeHideForms"[\s\S]*?<\/style>/, ''); // scripts SharePoint absents ici
const R = { central: read('Concours_Ex_C.html'), dakhla: read('Dakhla.html'), medC: read('Concours_Ex_D_Medical_C.html') };
const map = `<!DOCTYPE html><meta charset="utf-8"><body>${read('carte-regions.html')}`;
// Historique FICTIF : les 12 lignes de la page de Dakhla, puis deux sessions de 2023 que la page ne montre plus.
const medTable = R.dakhla.match(/<table[^>]*cellspacing="0"[^>]*>(?:(?!<table)[\s\S])*?Pharmacien Premier Grade[\s\S]*?<\/table>/i)[0];
const older = medTable.match(/<tr[^>]*>(?:(?!<\/tr>)[\s\S])*21\/04\/2024[\s\S]*?<\/tr>/)[0];
const cut = older.slice(older.lastIndexOf('<tr'));
const past = (s, p, n) => cut.replace('21/04/2024', s).replace('19/03/2024', p).replace(/>0?6(<br>)?</, `>${n}<`);
const history = `<!DOCTYPE html><meta charset="utf-8"><body><span>Corps : Médical</span>${medTable.replace('</table>', `${past('15/10/2023', '20/09/2023', '05')}${past('05/02/2023', '10/01/2023', '03')}</table>`)}`;
const SITE = { Concours_Ex_C: R.central, 'ConcoursRegion/Dakhla-Oued-Ed-Dahab': R.dakhla, Concours_Ex_D_Medical_C: R.medC,
  'ConcoursRegion/Concours_Ex_D_Medical_D_DOAD': history, Concours_: map };

test('pages réelles', { concurrency: true }, async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const open = async (file, role = null, { opts = {}, site = SITE } = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 1000 }, ...opts });
    if (role !== null) await ctx.addInitScript((r) => { if (localStorage.getItem('drh-concours-stats:role') === null) localStorage.setItem('drh-concours-stats:role', r); }, role);
    const p = await ctx.newPage();
    p.seen = []; p.errors = []; p.on('pageerror', (e) => p.errors.push(e.message));
    await p.clock.setFixedTime(new Date('2026-12-26T12:00:00Z'));
    await p.route('**/*', (r) => {
      if (r.request().resourceType() !== 'document' && r.request().resourceType() !== 'fetch') return r.fulfill({ status: 404, body: '' });
      const f = decodeURIComponent(r.request().url()).replace(BASE, '').replace('.aspx', '');
      p.seen.push(f);
      return site[f] ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: site[f] }) : r.fulfill({ status: 503, body: 'x' });
    });
    await p.goto(`${BASE + file}.aspx#drh-stats`);
    await p.addScriptTag({ content: BARE });
    return p;
  };
  const tiles = (p) => p.locator('.tile .val').allTextContents();
  const line = async (p, n) => (await p.locator('tbody tr', { has: p.locator('th', { hasText: n }) }).locator('td').allTextContents()).join(' | ');
  const settled = (p) => p.waitForFunction(() => !/^Lecture/.test(document.getElementById('drh-stats-host').shadowRoot.querySelector('[aria-live]')?.textContent || 'Lecture'));
  const text = (p, s) => p.locator(s).innerText();
  const shot = (p, n) => (SHOTS ? p.screenshot({ path: `${SHOTS}/v3-${n}.png` }) : null);
  const long = async (p, n) => { if (!SHOTS) return; await p.setViewportSize({ width: p.viewportSize().width, height: 2600 }); await shot(p, n); };

  await Promise.all([
    t.test('première ouverture : le métier est demandé, puis retenu', async () => {
      const p = await open('Concours_Ex_C');
      eq.equal(await p.locator('.choose button').count(), 7);
      eq.equal(p.seen.length, 1, 'rien n’est lu avant la réponse');
      await shot(p, 'metier');
      await p.locator('.choose button', { hasText: 'Médecin' }).click();
      await p.locator('.choose button', { hasText: 'Tous les grades' }).click();
      await settled(p);
      eq.deepEqual(p.seen, ['Concours_Ex_C', 'Concours_Ex_D_Medical_C'], 'un seul historique utile à un médecin');
      eq.equal(await p.evaluate(() => localStorage.getItem('drh-concours-stats:role')), 'medecin');
      eq.deepEqual(p.errors, []);
    }),
    t.test('centrale, médecin : liste publiée = dépôt clos', async () => {
      const p = await open('Concours_Ex_C', 'medecin');
      await settled(p);
      eq.deepEqual((await tiles(p)).slice(0, 2), ['74', '0']);
      const b = await text(p, '.brief');
      for (const s of ['Aucun dépôt encore ouvert', 'épreuve à venir : 74 postes, le 03/01/2027', "Rien n'a été proposé pour ce choix de 2023 à 2026"]) eq.ok(b.includes(s), `${s} ← ${b}`);
      const item = p.locator('.live li');
      eq.equal(await item.count(), 1);
      eq.ok((await item.getByRole('link', { name: 'Liste des candidats' }).getAttribute('href')).endsWith('/MG/RC-MG-LP.pdf%202.pdf'));
      await long(p, 'centrale-medecin');
    }),
    t.test('centrale, pharmacien : deux années avec postes sur quatre', async () => {
      const p = await open('Concours_Ex_C', 'pharmacien');
      await settled(p);
      eq.equal(await line(p, 'Pharmacien'), '34 | 2 | 0 | 7,5 | 0 | 0 – 30');
      eq.ok((await text(p, '.brief')).includes('1 année sur 4 avec des postes : 30 en 2023'), await text(p, '.brief'));
    }),
    t.test('centrale, technicien : tableau coupé dont l’historique échoue', async () => {
      const p = await open('Concours_Ex_C', 'technicien');
      await settled(p);
      eq.deepEqual(await tiles(p), ['850', '470', '—']); // 70+120+160+120 encore ouverts
      eq.equal(await p.locator('.live li').count(), 4);
      eq.ok((await text(p, '.rel')).includes("l'historique n'est pas lu"));
      eq.ok((await text(p, '.warn')).includes('Concours_Ex_D_Adminstratif_C (HTTP 503)'));
      await long(p, 'centrale-technicien');
    }),
    t.test('Dakhla, médecin : l’historique corrige la moyenne', async () => {
      const p = await open('ConcoursRegion/Dakhla-Oued-Ed-Dahab', 'medecin');
      await settled(p);
      eq.equal(await line(p, 'Médecin 1er grade'), '36 | 8 | 0 | 9 | 9 | 8 – 10'); // 2023 : 5+3, 2024 : 10, 2025 : 8, 2026 : 10
      eq.deepEqual(await p.locator('figure').first().locator('.tick').allTextContents(), ['2023', '2024', '2025', '2026']);
      eq.equal(await p.locator('.warn').count(), 0);
      await long(p, 'dakhla-medecin');
      const n = p.seen.length;
      await p.getByRole('button', { name: 'Métier : Médecin' }).click();
      await p.locator('.choose button', { hasText: 'Pharmacien' }).click();
      await p.locator('.choose button', { hasText: 'Tous les grades' }).click();
      eq.equal(await line(p, 'Pharmacien'), '5 | 4 | 0 | 1,3 | 1 | 0 – 3'); // 2023 : 0, 2024 : 1, 2025 : 2+1, 2026 : 1
      eq.equal(p.seen.length, n, 'même corps : rien à relire');
    }),
    t.test('Dakhla, infirmier : 8 lignes, tableau complet', async () => {
      const p = await open('ConcoursRegion/Dakhla-Oued-Ed-Dahab', 'infirmier', { site: { ...SITE, Concours_Ex_D_ParaMedical_D_DOAD: R.dakhla.replace(/Corps : [\s\S]{0,4}Médical/, 'x') } });
      await settled(p);
      eq.equal(await line(p, 'Infirmier'), '496 | 8 | 0 | 99,2 | 85 | 39 – 197');
      await long(p, 'dakhla-infirmier');
    }),
    t.test('Dakhla, tout voir : 606 postes, spécialité affichée', async () => {
      const p = await open('ConcoursRegion/Dakhla-Oued-Ed-Dahab', '', { site: { 'ConcoursRegion/Dakhla-Oued-Ed-Dahab': R.dakhla } });
      await settled(p);
      eq.equal((await tiles(p))[0], '606');
      await p.getByRole('tab', { name: 'Données' }).click();
      eq.equal(await p.locator('.data tbody tr').count(), 32);
      for (const s of ['Mécanique Auto', 'Chauffeur', 'Aide soignant']) eq.equal(await p.locator('.data .hint', { hasText: s }).count(), 1, s);
      await shot(p, 'dakhla-donnees');
    }),
    t.test('historique central réel : page lue seule', async () => {
      const p = await open('Concours_Ex_D_Medical_C', 'pharmacien');
      eq.equal(await line(p, 'Pharmacien'), '34 | 2 | 0 | 7,5 | 0 | 0 – 30');
      eq.equal(p.seen.length, 1);
    }),
    t.test('carte réelle : les 12 régions sont suivies, l’ancienne page ne l’est pas', async () => {
      const p = await open('Concours_', 'medecin', { site: new Proxy(SITE, { get: (s, k) => s[k] || (String(k).startsWith('ConcoursRegion/') && !String(k).includes('Ex_D') ? R.dakhla.replace(/Da(kh|hk)la-Oued Eddahab/g, '') : undefined) }) });
      await p.locator('.choose button', { hasText: 'Directions régionales' }).click();
      await p.getByRole('button', { name: 'Actualiser la rubrique' }).waitFor({ timeout: 40000 });
      await settled(p);
      eq.equal(p.seen.filter((u) => u.startsWith('ConcoursRegion/') && !u.includes('Ex_D')).length, 12);
      eq.ok(!p.seen.includes('Concours_Ex_D') && !p.seen.includes('Concours_Ex_C'));
      eq.ok(!p.seen.some((u) => /ParaMedical|Adminstratif/.test(u)), 'historiques inutiles à un médecin');
      eq.ok((await text(p, 'header')).includes('12 régions sur 12'));
      eq.equal(await p.locator('.warn').count(), 0, 'Concours.aspx en panne : aucun poste perdu');
      eq.equal(await p.getByLabel('Région').locator('option').count(), 13);
      await long(p, 'regions-medecin');
    }),
    t.test('mobile, clair et sombre : rien ne déborde', async () => {
      for (const colorScheme of ['light', 'dark']) {
        const p = await open('Concours_Ex_C', '', { opts: { viewport: { width: 375, height: 760 }, colorScheme } });
        await settled(p);
        for (const tab of ['Données', 'Guide', 'Rapport']) {
          await p.getByRole('tab', { name: tab }).click();
          eq.ok(await p.locator('main').evaluate((m) => m.scrollWidth <= m.clientWidth), `${colorScheme} ${tab}`);
          if (tab === 'Guide') await long(p, `mobile-guide-${colorScheme}`);
        }
        await long(p, `mobile-${colorScheme}`);
      }
    }),
  ]);
});
