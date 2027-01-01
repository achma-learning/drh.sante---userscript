// Pages RÉELLES (test/fixtures, 26/12/2026) : examens, mutations, postes de responsabilité, et l'assistant qui les réunit.
// FICTIFS : AAC_D, EAP_D_Paramedical, EAP_D_D, MA_D_* et l'écran 2 de AC_D (contenu jamais vu).
const test = require('node:test');
const eq = require('node:assert').strict;
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const SHOTS = process.env.SHOTS;
const BASE = 'https://drh.sante.gov.ma/Pages/';
const SRC = path.join(__dirname, '../drh-concours-stats.user.js');
const read = (f) => fs.readFileSync(path.join(__dirname, 'fixtures', `${f}.html`), 'utf8')
  .replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style id="SPThemeHideForms"[\s\S]*?<\/style>/, '');
const R = Object.fromEntries(['Concours_Ex_C', 'EAP_D', 'EAP_D_Medical', 'EAP_D_Medical_Ts', 'MA_D', 'AC_D'].map((f) => [f, read(f)]));
R['ConcoursRegion/Dakhla-Oued-Ed-Dahab'] = read('Dakhla');
const doc = (b) => `<!DOCTYPE html><meta charset="utf-8"><body>${b}`;
const table = (head, rows) => `<table><tr>${head.map((x) => `<td>${x}</td>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>`;
const CAP = doc(table(['Date CAP', 'Date Publication', 'Grade', 'Liste', 'Résultat CAP'], [['20/01/2027', '20/12/2026', 'Technicien 2ème Grade', '<a href="/l.pdf">Liste</a>', '']]));
const quiet = doc(table(['Date de Session', 'Date de Publication', 'Grade', 'Avis', 'Postes Ouverts', 'Résultat'], [['16/06/2024', '20/05/2024', 'Medecin Premier Grade', '<a href="/a.pdf">Avis</a>', '5', '<a href="/r.pdf">R</a>']]));
const REGIONS = ['Tanger-Tétouan-Al-Houceima', 'Oriental', 'Fés-Meknès', 'Rabat-Salé-Kénitra', 'Béni-Mellal-Khenifra', 'Casablanca-Settat', 'Marrakech-Safi', 'Drâa-Tafilalet', 'Souss-Massa', 'Guelmim-Oued-Noun', 'Laâyoune-Saguia-al-Hamra'];
const SITE = { ...Object.fromEntries(REGIONS.map((x) => [`ConcoursRegion/${x}`, quiet])), ...R, AAC_D: CAP };

test('assistant et pages réelles', { concurrency: true }, async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const start = async (file, { role = null, site = SITE, hash = '', opts = {}, post } = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 1000 }, ...opts });
    if (role !== null) await ctx.addInitScript((r) => { if (localStorage.getItem('drh-concours-stats:role') === null) localStorage.setItem('drh-concours-stats:role', r); }, role);
    const p = await ctx.newPage();
    p.seen = []; p.errors = []; p.on('pageerror', (e) => p.errors.push(e.message));
    await p.clock.setFixedTime(new Date('2026-12-26T12:00:00Z'));
    p.site = { ...site };
    await p.route('**/*', (r) => {
      const q = r.request();
      if (!['document', 'fetch'].includes(q.resourceType())) return r.fulfill({ status: 404, body: '' });
      const f = decodeURIComponent(q.url().split('#')[0]).replace(BASE, '').replace('.aspx', '');
      p.seen.push(q.method() === 'POST' ? `POST ${f}` : f);
      if (q.method() === 'POST') return r.fulfill({ contentType: 'text/html; charset=utf-8', body: post(new URLSearchParams(q.postData()), p) });
      return p.site[f] ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: p.site[f] }) : r.fulfill({ status: 404, body: 'x' });
    });
    await p.goto(`${BASE + file}.aspx${hash}`);
    await p.addScriptTag({ path: SRC });
    return p;
  };
  const fab = (p) => p.getByRole('button', { name: 'Assistant DRH' });
  const settled = (p) => p.waitForFunction(() => { const x = document.getElementById('drh-stats-host').shadowRoot.querySelector('[aria-live]'); return x && !/^Lecture|pas encore/.test(x.textContent); }, null, { timeout: 40000 });
  const text = (p, s) => p.locator(s).first().innerText();
  const tiles = (p) => p.locator('.tile .val').allTextContents();
  const line = async (p, n) => (await p.locator('tbody tr', { has: p.locator('th', { hasText: n }) }).locator('td').allTextContents()).join(' | ');
  const fits = (p) => p.locator('main').evaluate((m) => m.scrollWidth <= m.clientWidth);
  const long = async (p, n) => { if (!SHOTS) return; const v = p.viewportSize(); await p.setViewportSize({ width: v.width, height: 2400 }); await p.screenshot({ path: `${SHOTS}/a-${n}.png` }); await p.setViewportSize(v); };
  /** Lit une page réelle avec le code du script, sans interface. */
  const parse = async (file) => {
    const p = await browser.newPage();
    const src = fs.readFileSync(SRC, 'utf8');
    const core = src.slice(src.indexOf('const Core ='), src.indexOf('/** Mots de l'));
    return p.evaluate(([c, h, u]) => { const Core = new Function(`${c}; return Core;`)(); const d = new DOMParser().parseFromString(h, 'text/html');
      return { rows: Core.parseDoc(d, u).map((r) => ({ ...r, st: Core.statusOf(r, '2026-12-26'), y: Core.yearOf(r) })), near: Core.related(d, u), short: Core.shortTables(d, u, Core.parseDoc(d, u)), next: Core.nextScreen(d)?.toString() }; },
    [core, R[file], `${BASE + file}.aspx`]);
  };
  const by = (rows, f, v = (r) => r.posts) => rows.reduce((o, r) => { o[f(r)] = (o[f(r)] || 0) + v(r); return o; }, {});

  await Promise.all([
    t.test('EAP_D : 30 lignes, 5308 postes, cellules réparties additionnées', async () => {
      const { rows, short } = await parse('EAP_D');
      eq.equal(rows.length, 30);
      eq.deepEqual(by(rows, (r) => r.corps), { Médical: 2120, Paramédical: 2936, 'Administratif et technique': 252 });
      eq.deepEqual(short.map((x) => x.url.split('/').pop()), ['EAP_D_Medical.aspx', 'EAP_D_Paramedical.aspx', 'EAP_D_D.aspx']);
      eq.ok(rows.every((r) => !/^.+[A-ZÉ]{3}|1 ére|Redac|Ingenieur/.test(r.gradeLabel)), [...new Set(rows.map((r) => r.gradeLabel))].join(' / '));
    }),
    t.test('EAP_D_Medical : totaux par exercice', async () => {
      const { rows } = await parse('EAP_D_Medical');
      eq.equal(rows.length, 60);
      eq.deepEqual(by(rows, (r) => r.y), { 2020: 2313, 2021: 1054, 2022: 2169, 2023: 955, 2024: 992, 2025: 2219, 2026: 2060 });
      eq.equal(rows.filter((r) => r.st === 'open').reduce((s, r) => s + r.posts, 0), 1460, 'date limite lue dans l’avis');
    }),
    t.test('boutons des corps : le texte dit le corps, pas le nom du fichier', async () => {
      const { near } = await parse('EAP_D_Medical_Ts');
      eq.deepEqual(near.map((x) => [x.url.split('/').pop(), x.corps]).sort(), [['EAP_D_D.aspx', 'Administratif et technique'], ['EAP_D_Medical.aspx', 'Médical'], ['EAP_D_Paramedical.aspx', 'Paramédical']]);
    }),
    t.test('MA_D : 24 lignes, type lu dans le titre du bloc', async () => {
      const { rows } = await parse('MA_D');
      eq.equal(rows.length, 24);
      eq.deepEqual(by(rows, (r) => r.gradeLabel, () => 1), { 'Réunion de conjoint': 6, 'Mouvement régulier': 6, 'Raisons de santé': 6, 'Appel à candidature': 6 });
      eq.deepEqual(by(rows, (r) => r.region, () => 1), { Médical: 8, Paramédical: 8, 'Administratif et technique': 8 });
      eq.ok(rows.every((r) => r.st === 'done'), 'rien d’ouvert');
    }),
    t.test('AC_D : 10 lignes, écran suivant reconnu', async () => {
      const { rows, next } = await parse('AC_D');
      eq.equal(rows.length, 10);
      eq.equal(rows.filter((r) => /ISPITS/.test(r.gradeLabel)).length, 7);
      const f = new URLSearchParams(next);
      eq.ok(f.get('__EVENTTARGET').startsWith('ctl00$PlaceHolderMain$g_'));
      eq.ok(f.get('__EVENTARGUMENT').includes('p_Date_Session=20251223 00:00:00'), f.get('__EVENTARGUMENT'));
      eq.equal(f.get('__VIEWSTATE'), 'VS');
    }),

    t.test('médecin : ce qui est d’actualité sur tout le site', async () => {
      const p = await start('Accueil', { site: { ...SITE, Accueil: doc('<h1>Accueil</h1>') } });
      eq.deepEqual(await fab(p).allTextContents(), ['Assistant DRH']);
      await fab(p).click();
      eq.equal(p.seen.length, 1, 'rien n’est lu avant le choix du métier');
      await p.locator('.choose button', { hasText: 'Médecin' }).click();
      eq.deepEqual(await p.locator('.choose strong').allTextContents(), ['Tous les grades', 'Pas encore recruté', '1er grade : étape 1/4', 'Grade principal : étape 2/4', 'Grade exceptionnel : étape 3/4', 'Hors grade : étape 4/4']);
      eq.equal(p.seen.length, 1, 'rien n’est lu avant le choix du grade');
      await long(p, 'grades');
      await p.locator('.choose button', { hasText: 'Tous les grades' }).click();
      await settled(p);
      const b = await text(p, '.brief');
      for (const s of ['2 annonces à vérifier pour « Médecin », 1 225 postes', 'épreuve le 10/01/2027, dans 15 jours', 'Dépôt clos, épreuve à venir : 1 annonce, 74 postes']) eq.ok(b.replace(/\u202f|\u00a0/g, ' ').includes(s), `${s} ← ${b}`);
      eq.equal(await p.locator('main > .live li').count(), 2);
      eq.equal(await p.locator('.miss').count(), 0, (await p.locator('.miss').allTextContents()).join());
      eq.equal(await p.locator('.new').count(), 0, 'première lecture : rien n’est « nouveau »');
      eq.deepEqual(await p.locator('.card strong').allTextContents(), ['Concours de la Santé', "Examens d'aptitude", 'Mutations', 'Avancement au choix', 'Postes de responsabilité']);
      await long(p, 'medecin');
      eq.equal(p.seen.filter((x) => x === 'EAP_D').length, 1);
      const n = p.seen.length;
      await p.getByRole('button', { name: 'Fermer' }).click();
      eq.equal(await fab(p).textContent(), 'Assistant DRH2');
      await fab(p).click();
      eq.equal(p.seen.length, n, 'lecture gardée : rien n’est relu');
      await p.getByRole('tab', { name: 'Liens' }).click();
      const out = await p.locator('.links:not(.gsts):not(.texts) a[target=_blank]').evaluateAll((l) => l.map((a) => [a.textContent, a.rel, a.protocol]));
      const ep = await p.locator('.links a[href*="concours-liste"]').evaluateAll((l) => l.map((a) => decodeURIComponent(a.search)));
      eq.deepEqual(ep.slice(0, 2), ['?stat=service_etat&corps=9911&establishment[]=16&procedure=avis',
        '?stat=etab_publics&establishment[]=593&establishment[]=63&establishment[]=61&establishment[]=53&establishment[]=68&establishment[]=246&establishment[]=616&establishment[]=759&establishment[]=763&procedure=avis']);
      eq.equal(out.filter((x) => !/^(Ministère|Hôpitaux|Provinces)/.test(x[0]))[0][0], 'Médicaments (AMMPS)');
      eq.ok(out.every((x) => x[1].includes('noopener') && x[2] === 'https:'));
      await p.locator('summary', { hasText: 'Concours' }).click();
      eq.equal(await p.locator('details[open] .links').nth(1).locator('li').count(), 12);
      await long(p, 'liens');
      eq.deepEqual(p.errors, []);
    }),
    t.test('technicien : tableau plein et d’actualité → la suite est lue ; annonce nouvelle signalée', async () => {
      const more = doc(`<span>Corps : Administratif et Technique</span>${table(['Date de Session', 'Date de Publication', "Grade d'accès", 'Avis', 'Postes Ouverts', 'Résultat'], [['17/01/2027', '21/12/2026', 'Technicien 1er grade', '<a href="/t.pdf">Avis</a>', '33', '']])}`);
      const p = await start('Accueil', { role: 'technicien', site: { ...SITE, Accueil: doc('x'), EAP_D_D: more } });
      await fab(p).click();
      await settled(p);
      eq.ok(p.seen.includes('EAP_D_D') && !p.seen.includes('EAP_D_Medical'), 'seul le tableau plein est complété');
      const b = (await text(p, '.brief')).replace(/\u202f|\u00a0/g, ' ');
      eq.ok(b.startsWith('6 annonces à vérifier'), b); // 4 concours + 1 examen caché + 1 CAP
      p.site.AAC_D = CAP.replace('</table>', '<tr><td>25/01/2027</td><td>24/12/2026</td><td>Technicien 1er Grade</td><td><a href="/n.pdf">Liste</a></td><td></td></tr></table>');
      await p.locator('[data-id=refresh]').click();
      await p.locator('.new').waitFor({ timeout: 40000 });
      await settled(p);
      eq.equal(await p.locator('.new').count(), 1);
      await long(p, 'technicien');
      eq.deepEqual(p.errors, []);
    }),
    t.test('panne : la page est nommée, ses annonces précédentes restent', async () => {
      const p = await start('Accueil', { role: 'medecin', site: { ...SITE, Accueil: doc('x') } });
      await fab(p).click();
      await settled(p);
      delete p.site.EAP_D;
      await p.locator('[data-id=refresh]').click();
      await p.locator('.miss').waitFor({ timeout: 40000 });
      eq.ok((await p.locator('.miss').textContent()).includes('EAP_D (HTTP 404)'));
      eq.equal(await p.locator('main > .live li').count(), 2);
    }),
    t.test('grade : l’étape suivante est montrée, le reste est annoncé, le rapport suit', async () => {
      const p = await start('EAP_D', { role: 'medecin' });
      const names = () => p.locator('main > .live li strong').allTextContents();
      const pickGrade = async (t) => { await p.locator('[data-id=mygrade]').click(); await p.locator('.choose button', { hasText: t }).click(); };
      await fab(p).click();
      await settled(p);
      eq.deepEqual((await names()).sort(), ['Médecin grade exceptionnel', 'Médecin hors grade'], 'sans grade choisi, tout reste affiché');
      eq.equal(await p.locator('.grade').count(), 0);
      const n = p.seen.length;
      await pickGrade('Grade principal : ');
      eq.equal(p.seen.length, n, 'choisir un grade ne relit rien');
      eq.deepEqual(await names(), ['Médecin grade exceptionnel'], 'l’examen porte le grade d’accès : étape 3');
      const b = (await text(p, '.brief')).replace(/\u202f|\u00a0/g, ' ');
      eq.ok(b.includes('Votre grade : grade principal, étape 2/4. Prochaine étape : grade exceptionnel (3/4).') && b.includes("Pour d'autres grades : 1 autre annonce à vérifier."), b);
      eq.equal(await text(p, '[data-id=mygrade]'), 'Grade : grade principal, étape 2/4');
      await long(p, 'grade-principal');
      await p.getByRole('tab', { name: 'Rapport' }).click();
      const rows = () => p.locator('main table:not(.exams) tbody th').allTextContents();
      eq.deepEqual(await rows(), ['Médecin grade exceptionnel']);
      const results = () => p.locator('.exams tbody tr').evaluateAll((l) => l.map((tr) => [...tr.cells].map((c) => c.textContent.replace(/[\u202f\u00a0]/g, ' ')).join(' | ')));
      eq.deepEqual((await results()).slice(0, 2), ['10/01/2027 | Médecin grade exceptionnel | ? / 645 | — | 05/01/2027', '12/10/2025 | Médecin grade exceptionnel | 352 / 462 | 367 | 06/10/2025']);
      eq.equal((await results()).length, 7, 'seulement le grade visé');
      const select = p.locator('select[data-id=grade]');
      eq.equal(await select.inputValue(), 'mine');
      const options = await select.locator('option').allTextContents();
      eq.ok(options[0] === 'Pour votre grade : grade exceptionnel, étape 3/4' && options.includes('Médecin hors grade, étape 4/4'), options.join(' | '));
      await select.selectOption('all');
      eq.equal((await rows()).length, 3);
      await p.reload();
      await p.addScriptTag({ path: SRC });
      await fab(p).click();
      eq.deepEqual(await names(), ['Médecin grade exceptionnel'], 'choix gardé');
      await pickGrade('Hors grade : ');
      eq.deepEqual(await names(), []);
      eq.ok((await text(p, '.grade')).includes('dernier grade'));
      await p.getByRole('tab', { name: 'Rapport' }).click();
      eq.equal((await rows()).length, 3, 'rien au-dessus : le rapport montre tout');
      await p.getByRole('tab', { name: 'En ce moment' }).click();
      await p.getByRole('button', { name: 'Voir tous les grades' }).click();
      eq.equal((await names()).length, 2);
      await pickGrade('Grade principal : ');
      await p.getByRole('button', { name: /^Métier/ }).click();
      await p.locator('.choose button', { hasText: 'Infirmier' }).click();
      eq.deepEqual(await p.locator('main h3').allTextContents(), ['Quel est votre grade actuel ?', 'Infirmier auxiliaire', 'Infirmier ou technicien de santé']);
      await p.locator('.choose button', { hasText: 'Pas encore recruté' }).click();
      eq.ok((await text(p, '.grade')).includes('seuls les concours'), 'le grade de médecin est oublié');
      eq.equal(await p.evaluate(() => localStorage.getItem('drh-concours-stats:grade')), '0');
      eq.deepEqual(p.errors, []);
    }),
    t.test('concours vérifiés : par année, région et métier, selon les choix', async () => {
      const p = await start('Concours_Ex_C', { role: 'medecin', hash: '#drh-stats' });
      await settled(p);
      const grid = (i) => p.locator('.contests').nth(i).locator('tbody tr').evaluateAll((l) => l.map((tr) => [...tr.cells].map((c) => c.textContent.replace(/[\u202f\u00a0]/g, ' ')).join(' | ')));
      const list = p.locator('details table.exams tbody tr');
      await p.getByRole('button', { name: 'Lire tous les concours' }).click();
      await p.waitForFunction(() => /régions sur 12/.test(document.getElementById('drh-stats-host').shadowRoot.querySelector('[aria-live]').textContent));
      eq.equal(await p.locator('.contests').count(), 2, 'un seul métier : pas de tableau par métier');
      eq.ok((await grid(0)).includes('2024 | 30 | 702 | 1* | 252 / 607*'), (await grid(0)).join('\n'));
      eq.ok((await grid(1)).includes('Drâa-Tafilalet | 17 | 587 | 0,3 | 50 / 587'), (await grid(1)).join('\n'));
      await long(p, 'concours-medecin');
      await p.locator('details summary', { hasText: 'un par un' }).click();
      const fes = await list.filter({ hasText: '03/11/2024' }).innerText();
      eq.ok(/30\s+28\s+15\s+01\/11\/2024/.test(fes) && !/Avis seul/.test(fes), fes);
      eq.ok(/\s0\s+—\s/.test(await list.filter({ hasText: '08/03/2026' }).innerText()), 'personne convoqué = 0, admis = inconnu');
      await long(p, 'concours-liste');
      await p.locator('select[data-id=region]').selectOption('Dakhla-Oued Ed-Dahab');
      eq.equal(await p.locator('.contests').count(), 1, 'une région choisie : seulement par année');
      eq.ok((await p.locator('details table.exams tbody tr').allTextContents()).every((x) => x.includes('Dakhla')));
      eq.deepEqual(p.errors, []);
      // La page d'une région ne montre que cette région ; un infirmier voit ceux des infirmiers.
      const d = await start('ConcoursRegion/Dakhla-Oued-Ed-Dahab', { role: '', hash: '#drh-stats' });
      await settled(d);
      eq.ok((await d.locator('details table.exams tbody tr').allTextContents()).every((x) => x.includes('Dakhla')));
      eq.equal(await d.locator('.contests').count(), 2, 'par année et par métier');
      eq.deepEqual(d.errors, []);
      const n = await start('ConcoursRegion/Dakhla-Oued-Ed-Dahab', { role: 'infirmier', hash: '#drh-stats' });
      await settled(n);
      eq.equal(await n.locator('.contests').count(), 1);
      eq.ok((await n.locator('details table.exams tbody tr').allTextContents()).every((x) => x.includes('Infirmier et technicien de santé, Dakhla')));
      const mob = await start('ConcoursRegion/Dakhla-Oued-Ed-Dahab', { role: '', hash: '#drh-stats', opts: { viewport: { width: 375, height: 760 } } });
      await settled(mob);
      await mob.locator('details summary', { hasText: 'un par un' }).click();
      eq.ok(await fits(mob), 'mobile');
      await long(mob, 'concours-mobile');
    }),
    t.test('infirmiers : concours et examens vérifiés, octobre 2022 reporté pour les médecins', async () => {
      const read = async (role) => {
        const p = await start('Concours_Ex_C', { role, hash: '#drh-stats' });
        await settled(p);
        await p.getByRole('button', { name: 'Lire tous les concours' }).click();
        await p.waitForFunction(() => /régions sur 12/.test(document.getElementById('drh-stats-host').shadowRoot.querySelector('[aria-live]').textContent));
        return p;
      };
      const flat = async (p) => (await p.locator('main').innerText()).replace(/[\u202f\u00a0]/g, ' ');
      const p = await read('infirmier');
      const main = await flat(p);
      eq.deepEqual((await p.locator('.contests').first().locator('tbody tr').allInnerTexts()).map((x) => x.replace(/[\u202f\u00a0]/g, ' ').split('\t').join(' | ')), [
        '2027 | 1 | 439 | 4,9 | —', '2026 | 14 | 5 361 | 4,3 | 5 337 / 5 361', '2025 | 19 | 4 225 | 4,1 | 4 155 / 4 225',
        '2024 | 16 | 3 056 | 1,8 | 2 712 / 3 056', '2023 | 25 | 3 241 | 1,2 | 2 507 / 3 241', '2022 | 13 | 2 971 | 1,2 | 2 355 / 2 971']);
      for (const s of ['19 293', "D'octobre 2022 à janvier 2027", 'Source : avis officiels vérifiés.']) eq.ok(main.includes(s), s);
      eq.ok(!main.includes('Reportés :') && !main.includes('à Rabat était'), main);
      await long(p, 'concours-infirmier');
      const m = await read('medecin');
      const note = await flat(m);
      eq.ok(note.includes("Reportés : 4 concours (155 postes) d'octobre 2022") && note.includes('Casablanca-Settat (16/10/2022, tenu le 22/01/2023)') && note.includes('une seule fois, en 2023'), note);
      eq.ok(/2022\s+3\s+130\s/.test((await m.locator('.contests').first().innerText())), 'les reportés n’y sont pas');
      await long(m, 'concours-medecin');
      await m.getByRole('tab', { name: 'Données' }).click();
      eq.equal(await m.locator('.data tbody tr', { hasText: 'Reporté à 2023, non compté ici' }).count(), 4);
      eq.deepEqual([...p.errors, ...m.errors], []);
      const mob = await start('EAP_D', { role: 'infirmier', hash: '#drh-stats', opts: { viewport: { width: 375, height: 760 } } });
      await settled(mob);
      await mob.locator('.jobs summary').click();
      eq.ok(await fits(mob), 'mobile');
      await long(mob, 'eap-infirmier-mobile');
    }),
    t.test('GST : les 12 régions, où chacune publie, selon le choix des régions', async () => {
      const p = await start('Accueil', { role: 'medecin', site: { ...SITE, Accueil: doc('x') } });
      await fab(p).click();
      await p.getByRole('tab', { name: 'Liens' }).click();
      const items = p.locator('.gsts > li');
      eq.equal(await items.count(), 12);
      const all = await items.allInnerTexts();
      eq.equal(all.filter((x) => x.includes('en service depuis')).length, 6);
      const hrefs = await p.locator('.gsts a').evaluateAll((l) => l.map((a) => a.href));
      for (const u of ['https://gst-tta.ma/appels-a-candidatures/', 'https://www.gst-rsk.ma/recrutement/', 'https://gst-fm.ma/annonces/']) eq.ok(hrefs.includes(u), u);
      eq.ok(hrefs.every((u) => u.startsWith('https://')));
      eq.equal(hrefs.filter((u) => u.includes('drh.sante.gov.ma/Pages/ConcoursRegion/')).length, 12, 'chaque région garde sa page DRH');
      await long(p, 'gst');
      await p.evaluate(() => localStorage.setItem('drh-concours-stats:regions', '{"list":["Fès-Meknès"],"central":true}'));
      await p.reload();
      await p.addScriptTag({ path: SRC });
      await fab(p).click();
      eq.equal(await p.locator('.gst a').getAttribute('href'), 'https://gst-fm.ma/annonces/');
      await p.getByRole('tab', { name: 'Liens' }).click();
      eq.deepEqual(await items.locator('strong').allTextContents(), ['Fès-Meknès']);
      eq.deepEqual(p.errors, []);
    }),
    t.test('régions : choix gardé, annonces filtrées, le reste est annoncé', async () => {
      const exam = (g, n) => doc(table(['Date de Session', 'Date de Publication', 'Grade', 'Avis', 'Postes Ouverts', 'Résultat'], [['24/01/2027', '20/12/2026', g, '<a href="/s.pdf">Avis</a>', n, '']]));
      const site = { ...SITE, Accueil: doc('x'), 'ConcoursRegion/Souss-Massa': exam('Medecin Premier Grade', '7'), 'ConcoursRegion/Marrakech-Safi': exam('Medecin Premier Grade', '9') };
      const p = await start('Accueil', { role: 'medecin', site });
      await fab(p).click();
      await settled(p);
      eq.equal(await p.locator('main > .live li').count(), 4);
      eq.equal(await p.locator('.link').count(), 0);
      const n = p.seen.length;
      await p.getByRole('button', { name: 'Régions : toutes' }).click();
      eq.equal(await p.locator('.ticks').first().locator('.tick').count(), 12);
      eq.equal((await p.locator('.tick', { hasText: 'Souss-Massa' }).textContent()), 'Souss-Massa1 à vérifier');
      await long(p, 'regions');
      await p.getByLabel('Souss-Massa').check();
      await p.getByRole('button', { name: 'Afficher', exact: true }).click();
      const live = async () => (await p.locator('main > .live li strong').allTextContents()).length;
      const b = (await text(p, '.brief')).replace(/\u202f|\u00a0/g, ' ');
      eq.ok(b.includes('région Souss-Massa') && b.includes('Hors de votre choix de régions : 1 autre annonce à vérifier.'), b);
      eq.equal(await live(), 3, 'la région choisie et les 2 annonces nationales');
      eq.equal(await p.locator('main > .live li', { hasText: 'Marrakech-Safi' }).count(), 0);
      eq.equal(p.seen.length, n, 'filtrer ne relit rien');
      await long(p, 'regions-souss');
      await p.getByRole('button', { name: 'Fermer' }).click();
      eq.equal(await fab(p).textContent(), 'Assistant DRH3', 'le badge suit le choix');
      await p.reload();
      await p.addScriptTag({ path: SRC });
      await fab(p).click();
      eq.equal(await p.getByRole('button', { name: 'Régions : Souss-Massa' }).count(), 1, 'choix gardé');
      await p.getByRole('button', { name: 'Tout afficher' }).click();
      eq.equal(await live(), 4);
      eq.deepEqual(p.errors, []);
    }),
    t.test('liste nationale citée par une page de région : elle ne prend pas cette région, rien n’est compté deux fois', async () => {
      const row = (d, n) => [d, '26/11/2026', 'Medecin Premier Grade', '<a href="/central.pdf">Avis</a>', n, ''];
      const head = ['Date de Session', 'Date de Publication', 'Grade', 'Avis', 'Postes Ouverts', 'Résultat'];
      const all = '<a href="/Pages/Concours_Ex_D_Medical_D.aspx">Toutes les Sessions</a>';
      const site = { ...SITE, 'ConcoursRegion/Oriental': doc(table(head, [row('16/06/2024', '5')]) + all), 'ConcoursRegion/Souss-Massa': doc(table(head, [row('16/06/2024', '5')]) + all),
        Concours_Ex_D_Medical_D: doc(table(head, [row('03/01/2027', '74')])) }; // le concours central, sans nom de région
      const p = await start('Concours_Ex_C', { role: 'medecin', site, hash: '#drh-stats' });
      await settled(p);
      await p.getByRole('button', { name: 'Lire tous les concours' }).click();
      await p.waitForFunction(() => /régions sur 12/.test(document.getElementById('drh-stats-host').shadowRoot.querySelector('[aria-live]').textContent));
      eq.ok(p.seen.includes('Concours_Ex_D_Medical_D'), 'la liste nationale est lue');
      await p.getByRole('tab', { name: 'Données' }).click();
      const jan = await p.locator('.data tbody tr', { hasText: '03/01/2027' }).allInnerTexts();
      eq.equal(jan.length, 1, jan.join('\n'));
      eq.ok(jan[0].includes('Administration centrale') && jan[0].includes('74'), jan[0]);
      eq.deepEqual(p.errors, []);
    }),
    t.test('régions : rapport limité au choix, page régionale ouverte exprès jamais vidée', async () => {
      const p = await start('Concours_Ex_C', { role: 'medecin' });
      await p.evaluate(() => localStorage.setItem('drh-concours-stats:regions', '{"list":["Souss-Massa","<b>x</b>"],"central":false}'));
      await p.reload();
      await p.addScriptTag({ path: SRC });
      await fab(p).click();
      await p.getByRole('tab', { name: 'Rapport' }).click();
      eq.notEqual((await tiles(p))[0], '0', 'page centrale ouverte exprès');
      await p.getByRole('button', { name: 'Lire tous les concours' }).first().click();
      await p.waitForFunction(() => /page/.test(document.getElementById('drh-stats-host').shadowRoot.querySelector('[aria-live]').textContent) && !/Lecture/.test(document.getElementById('drh-stats-host').shadowRoot.querySelector('[aria-live]').textContent), null, { timeout: 40000 });
      await p.getByRole('tab', { name: 'Données' }).click();
      eq.deepEqual([...new Set(await p.locator('main tbody td:nth-child(3)').allTextContents())], ['Souss-Massa']);
      const d = await start('ConcoursRegion/Dakhla-Oued-Ed-Dahab', { role: 'medecin' });
      await d.evaluate(() => localStorage.setItem('drh-concours-stats:regions', '{"list":["Souss-Massa"],"central":true}'));
      await d.reload();
      await d.addScriptTag({ path: SRC });
      await fab(d).click();
      await d.getByRole('tab', { name: 'Rapport' }).click();
      eq.ok(await d.locator('.tiles').count(), 'la région affichée garde ses chiffres');
      eq.deepEqual([...p.errors, ...d.errors], []);
    }),
    t.test('copie de secours : une panne n’efface pas la dernière bonne lecture', async () => {
      const p = await start('EAP_D', { role: 'medecin', hash: '#drh-stats' });
      await settled(p);
      const before = await line(p, 'Médecin grade principal');
      const again = async () => { await p.evaluate(() => sessionStorage.clear()); await p.reload(); await p.addScriptTag({ path: SRC }); await settled(p); };
      delete p.site.EAP_D_Medical;
      await again();
      eq.equal(await line(p, 'Médecin grade principal'), before, 'mêmes chiffres');
      const w = await text(p, '.warn');
      eq.ok(w.includes('EAP_D_Medical, copie du 26/12/2026 (HTTP 404)') && !w.includes('totaux incomplets'), w);
      const cut = R.EAP_D_Medical.replace(/<tr/g, (m, i, all) => (i > all.length / 4 ? '<tr hidden data-cut' : m));
      const few = await p.evaluate((html) => { const d = new DOMParser().parseFromString(html, 'text/html'); d.querySelectorAll('[data-cut]').forEach((x) => x.remove()); return d.documentElement.outerHTML; }, cut);
      p.site.EAP_D_Medical = few;
      await again();
      eq.equal(await line(p, 'Médecin grade principal'), before);
      eq.ok(/lignes au lieu de 60/.test(await text(p, '.warn')), await text(p, '.warn'));
      await again();
      const w2 = (await p.locator('.warn').allTextContents()).join();
      eq.ok(!/lignes au lieu de/.test(w2), 'deux lectures identiques : la nouvelle liste est crue');
      eq.equal(await line(p, 'Médecin grade principal'), before, 'les années disparues du site viennent du relevé');
      eq.ok((await text(p, 'main')).includes('du relevé du 26/12/2026, car les pages lues ne les montrent pas'));
      eq.deepEqual(p.errors, []);
    }),
    t.test('diagnostic : pages lues et pannes, sans rien de personnel', async () => {
      const p = await start('Accueil', { role: 'medecin', site: { ...SITE, Accueil: doc('x'), MA_D: undefined } });
      await fab(p).click();
      await settled(p);
      await p.getByRole('tab', { name: 'Guide' }).click();
      await p.locator('summary', { hasText: 'Diagnostic' }).click();
      const d = await p.locator('textarea').inputValue();
      const version = fs.readFileSync(SRC, 'utf8').match(/@version\s+(\S+)/)[1];
      for (const s of [`Assistant DRH ${version},`, 'Page : /Pages/Accueil.aspx', 'EAP_D : 30 lignes', 'ÉCHEC MA_D : HTTP 404']) eq.ok(d.includes(s), `${s} ← ${d}`);
      await p.getByRole('button', { name: 'Copier le diagnostic' }).click();
      await p.getByRole('button', { name: /Copié|Copiez/ }).waitFor();
      eq.deepEqual(p.errors, []);
    }),
    t.test('site muet : message clair, sans erreur', async () => {
      const p = await start('Accueil', { role: 'medecin', site: { Accueil: doc('x') } });
      await fab(p).click();
      await p.locator('.miss').waitFor({ timeout: 40000 });
      eq.ok((await text(p, '.brief')).includes('Rien à afficher'), await text(p, '.brief'));
      eq.deepEqual(p.errors, []);
    }),
    t.test('statistiques et version : sur toutes les pages, même quand le site ne répond pas', async () => {
      const version = fs.readFileSync(SRC, 'utf8').match(/@version\s+(\S+)/)[1].replace(/\.0$/, '');
      const cells = async (p, i, n) => (await p.locator('table.years').nth(i).locator('tbody tr', { has: p.locator('th', { hasText: n }) }).locator('td').allTextContents()).map((x) => x.replace(/\s/g, ''));
      const heads = (p, i) => p.locator('table.years').nth(i).locator('thead th').allTextContents();
      // Site lu : 5 postes FICTIFS en 2024 dans 11 régions (+55) ; l'épreuve du 27/12/2026 (8 postes) n'y est pas, donc pas comptée d'avance.
      for (const [file, site] of [['Accueil', { ...SITE, Accueil: doc('x') }], ['Accueil', { Accueil: doc('x') }], ['EAP_D', SITE], ['Concours_Ex_C', SITE]]) {
        const p = await start(file, { role: 'medecin', site });
        await fab(p).click();
        eq.equal(await text(p, 'h2'), `Assistant DRH - ver : ${version}`);
        const up = p.locator('[data-id=update]');
        eq.equal(await up.getAttribute('href'), fs.readFileSync(SRC, 'utf8').match(/@downloadURL\s+(\S+)/)[1], 'le bouton suit @downloadURL');
        eq.equal(await up.getAttribute('target'), '_blank');
        await p.getByRole('tab', { name: 'Statistiques' }).click();
        if (Object.keys(site).length === 1) await p.getByText("Pages non lues aujourd'hui").waitFor(); else await settled(p);
        eq.deepEqual(await heads(p, 0), ['Spécialité', '2022*', '2023', '2024', '2025', '2026*', '2027*'], file);
        eq.deepEqual((await cells(p, 0, 'Médecin 1er grade')).slice(0, 5), Object.keys(site).length === 1 ? ['130', '1057', '702', '824', '556'] : ['130', '1057', '757', '824', '548'], file);
        eq.deepEqual(await heads(p, 1), ['Grade', '2020', '2021', '2022', '2023', '2024', '2025', '2026*']);
        eq.deepEqual((await cells(p, 1, 'Total')).slice(0, 6), ['2120', '955', '1799', '862', '891', '1960']);
        eq.ok(await fits(p));
        if (file === 'Accueil') await long(p, `statistiques-${Object.keys(site).length}`);
        eq.deepEqual(p.errors, []);
        await p.context().close();
      }
    }),
    t.test('actualiser et mettre à jour : icônes en haut, nom au survol, sur chaque onglet et au choix du métier', async () => {
      for (const width of [1280, 360]) {
        const p = await start('EAP_D', { role: null, opts: { viewport: { width, height: 800 } } });
        const again = p.locator('[data-id=reload]');
        const both = async () => { 
          const tops = await p.locator('h2, .tools > *').evaluateAll((l) => l.map((x) => { const b = x.getBoundingClientRect(); return b.top + b.height / 2; }));
          eq.equal(tops.length, 4);
          eq.ok(Math.max(...tops) - Math.min(...tops) < 3, 'icônes sur la ligne du titre');
          const box = await again.boundingBox();
          eq.ok(Math.abs(box.width / box.height - (width > 480 ? 3 : 2)) < 0.05, `🔄 3:1 sur ordinateur, 2:1 sur téléphone : ${box.width} × ${box.height}`);
          const title = await p.locator('h2').evaluate((x) => x.scrollWidth <= x.clientWidth && x.getBoundingClientRect().height);
          eq.ok(title && title <= 52, `titre sur deux lignes au plus : ${title}`);
          eq.ok(await fits(p));
        };
        await fab(p).click();
        await both();
        eq.ok(await again.isDisabled(), 'rien à relire avant le choix du métier');
        await p.locator('.choose button', { hasText: 'Médecin' }).first().click();
        await p.locator('.choose button').last().click();
        await settled(p);
        for (const name of ['Statistiques', 'Rapport', 'Données', 'Liens', 'Guide']) {
          await p.getByRole('tab', { name }).click();
          await settled(p); // l'historique redessine le panneau
          await both();
          eq.ok(await again.isEnabled(), name);
        }
        for (const [k, name] of [['reload', 'Actualiser les annonces'], ['update', 'Mettre à jour le script'], ['close', 'Fermer']]) {
          await p.locator(`[data-id=${k}]`).hover();
          eq.equal(await text(p, '.tip'), name);
          const [icon, tip] = [await p.locator(`[data-id=${k}]`).boundingBox(), await p.locator('.tip').boundingBox()];
          eq.ok(tip.y >= icon.y + icon.height && tip.x + tip.width <= width, 'le nom ne cache pas l’icône');
        }
        const n = p.seen.length;
        await again.click(); // depuis « Guide » : la lecture se voit dans « En ce moment »
        eq.equal(await p.getByRole('tab', { name: 'En ce moment' }).getAttribute('aria-selected'), 'true');
        eq.ok(await again.isDisabled());
        eq.equal(await p.locator('.brief [data-id=update-long]').textContent(), '🔼 Mettre à jour le script');
        await p.getByRole('tab', { name: 'Liens' }).click();
        await again.and(p.locator(':enabled')).waitFor({ timeout: 40000 }); // la fin de lecture rend le bouton, même sur un autre onglet
        eq.ok(p.seen.length > n, 'le site est relu');
        eq.deepEqual(p.errors, []);
        await p.context().close();
      }
    }),
    t.test('statistiques : tous les métiers, puis une région', async () => {
      const p = await start('Accueil', { role: '', site: { ...SITE, Accueil: doc('x') }, opts: { viewport: { width: 390, height: 800 } } });
      await fab(p).click();
      await p.getByRole('tab', { name: 'Statistiques' }).click();
      await settled(p);
      const sum = async (i) => (await p.locator('table.years').nth(i).locator('tbody tr').last().locator('td').allTextContents()).map((x) => x.replace(/\s/g, ''));
      eq.deepEqual((await sum(0)).slice(0, 5), ['3675', '7935', '5843', '6622', '7083'], '140 + 564 + 2971 en 2022 ; 1250 + 3241 + 3444 en 2023 ; 55 postes FICTIFS en 2024');
      eq.ok(await fits(p));
      await long(p, 'statistiques-tous');
      await p.locator('[data-id=regions]').click();
      await p.locator('.tick', { hasText: 'Dakhla' }).locator('input').check();
      await p.locator('[data-id=central]').uncheck();
      await p.locator('[data-id=ok]').click();
      eq.equal(await p.getByRole('tab', { name: 'Statistiques' }).getAttribute('aria-selected'), 'true');
      eq.ok(+(await sum(0))[1] < 7935, 'la région choisie limite les concours');
      eq.deepEqual(p.errors, []);
    }),
    t.test('statistiques : avancement au choix, et les années finies gardées par le navigateur', async () => {
      const p = await start('Accueil', { role: 'infirmier', site: { Accueil: doc('x') }, opts: { viewport: { width: 390, height: 800 } } });
      const old = { kind: 'concours', corps: 'Paramédical', session: '2023-03-12', publication: '2023-02-20', posts: 1000, region: 'Souss-Massa', origin: 'regional', title: '', gradeLabel: 'Infirmier 1er grade' };
      await p.evaluate(() => localStorage.setItem('drh-concours-stats:grade', 'infirmier:1'));
      const open = async () => {
        await p.addScriptTag({ path: SRC });
        await fab(p).click();
        await p.getByRole('tab', { name: 'Statistiques' }).click();
        await p.getByText("Pages non lues aujourd'hui").waitFor();
      };
      const year = async () => (await p.locator('table.years').first().locator('tbody tr').last().locator('td').allTextContents())[1].replace(/\s/g, '');
      await p.reload();
      await open();
      eq.equal(await year(), '3241');
      const main = (await p.locator('main').innerText()).replace(/[\u202f\u00a0]/g, ' ');
      eq.ok(main.includes('Votre prochaine étape, grade principal, étape 2/3 : 292 personnes retenues en 2024, sur 1 283 proposables.'), main);
      const row = (await p.locator('table.steps tbody tr', { hasText: 'Infirmier et technicien de santé grade principal' }).locator('td').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim());
      eq.deepEqual(row, ['—', '790 sur 861', '422 sur 958', '365 sur 1 179', '362', '404', '475 sur 1 638', '292 sur 1 283', '— sur 2 582*']);
      eq.ok(await fits(p), 'mobile');
      await long(p, 'statistiques-infirmier');
      // Le site a effacé la ligne ; ce navigateur l'avait lue.
      await p.evaluate((r) => localStorage.setItem('drh-concours-stats:past:v1', JSON.stringify([r, { kind: 'abîmé' }])), old);
      await p.reload();
      await open();
      eq.equal(await year(), '4241');
      eq.deepEqual(p.errors, []);
      // Médecins : aucune liste relevée, on le dit.
      const m = await start('Accueil', { role: 'medecin', site: { Accueil: doc('x') } });
      await fab(m).click();
      await m.getByRole('tab', { name: 'Statistiques' }).click();
      eq.ok((await text(m, 'main')).includes('Aucun nombre relevé pour ce métier'));
      eq.deepEqual(m.errors, []);
    }),
    t.test('techniciens : concours administratifs vérifiés, convoqués et admis', async () => {
      const p = await start('Concours_Ex_C', { role: 'technicien', hash: '#drh-stats' });
      await settled(p);
      await p.getByRole('button', { name: 'Lire tous les concours' }).click();
      await p.waitForFunction(() => /régions sur 12/.test(document.getElementById('drh-stats-host').shadowRoot.querySelector('[aria-live]').textContent));
      const main = (await p.locator('main').innerText()).replace(/[\u202f\u00a0]/g, ' ');
      eq.ok(main.includes('avis officiels vérifiés'), main);
      eq.ok(await p.locator('.contests tbody tr').count() >= 5, main);
      const kept = await p.evaluate(() => localStorage.getItem('drh-concours-stats:past:v1'));
      eq.ok(!/href|http/.test(kept || ''), 'aucun lien gardé');
      await long(p, 'concours-technicien');
      eq.deepEqual(p.errors, []);
    }),
    t.test('carte de rubrique → rapport ouvert sur la page', async () => {
      const p = await start('EAP_D', { role: 'medecin' });
      await fab(p).click();
      await settled(p);
      const hrefs = await p.locator('.card').evaluateAll((l) => l.map((a) => a.href));
      eq.ok(hrefs[2].endsWith('/Pages/MA_D.aspx#drh-stats'));
      await p.locator('.card').nth(1).click(); // rubrique de la page affichée : pas de rechargement
      eq.equal(await p.getByRole('tab', { name: 'Rapport' }).getAttribute('aria-selected'), 'true');
      await settled(p);
      eq.ok(p.seen.includes('EAP_D_Medical'));
      eq.equal(await line(p, 'Médecin grade principal'), '3 958 | 7 | 0 | 549,7 | 570 | 341 – 750'.replace(/ (?=958)/, '\u202f'));
      await long(p, 'eap-medecin');
      const main = (await p.locator('main').innerText()).replace(/[\u202f\u00a0]/g, ' ');
      for (const s of ["Quand l'avis et le site diffèrent, l'avis est retenu : Médecin grade principal du 20/12/2026, 660 et non 550", 'Source : avis officiels vérifiés.', 'Dernier résultat connu (12/10/2025) : 352 admis pour 462 postes.', '6 874 admis pour 8 587 postes, soit 80 %, sur 17 résultats connus', 'Chiffres relus un par un']) eq.ok(main.includes(s), s);
      eq.ok(!main.includes('Le statut est estimé'), 'les deux dates limites sont connues');
      await p.getByRole('tab', { name: 'Données' }).click();
      eq.ok((await p.locator('.data tbody tr', { hasText: '21/12/2025' }).first().innerText()).includes("dépôt jusqu'au 16/12/2025"));
      eq.ok(/660\s*site : 550/.test(await p.locator('.data tbody tr', { hasText: '20/12/2026' }).first().innerText()));
      await p.getByRole('tab', { name: 'Liens' }).click();
      eq.deepEqual(await p.locator('.quick').first().locator('.btn').allTextContents(), ['Toutes les sessions : Médical', 'Toutes les sessions : Paramédical', 'Toutes les sessions : Administratif et technique']);
      await p.locator('button', { hasText: 'Métier : ' }).click();
      await p.locator('.choose button', { hasText: 'Infirmier' }).click();
      await p.locator('.choose button', { hasText: 'Pas encore recruté' }).click();
      await p.getByRole('tab', { name: 'Rapport' }).click();
      await settled(p);
      for (const d of await p.locator('main details:has(.exams) summary').all()) await d.click();
      const nurse = (await p.locator('main').innerText()).replace(/[\u202f\u00a0]/g, ' ');
      for (const s of ['Voir par métier : infirmier, sage-femme, technicien de santé, rééducateur et assistant médico-social', '7 613 admis pour 7 619 postes, soit 99 %', 'Source : avis officiels vérifiés.']) eq.ok(nurse.includes(s), s);
      eq.ok(/14\/12\/2025\s+Infirmier et technicien de santé grade principal\s+1 498 \/ 1 498\s+8 693\s+09\/12\/2025/.test(nurse), nurse);
      eq.ok(/14\/12\/2025\s+Sage-femme grade principal\s+278 \/ 278\s+1 560/.test(nurse), 'détail par métier');
      await long(p, 'eap-infirmier');
      eq.deepEqual(p.errors, []);
    }),
    t.test('EAP_D_Medical_Ts : la page complète est lue à la place des écrans', async () => {
      const p = await start('EAP_D_Medical_Ts', { role: 'medecin', hash: '#drh-stats' });
      await settled(p);
      eq.deepEqual(p.seen, ['EAP_D_Medical_Ts', 'EAP_D_Medical']);
      eq.equal(await p.locator('.warn').count(), 0);
      eq.equal(await line(p, 'Médecin hors grade').then((x) => x.split(' | ')[3]), '397,3');
      await p.getByRole('tab', { name: 'Liens' }).click();
      eq.deepEqual((await p.locator('.quick').first().locator('.btn').allTextContents()).sort(), ['Administratif et technique', 'Médical', 'Paramédical']);
      await long(p, 'liens-ts');
    }),
    t.test('AC_D : les écrans suivants sont lus par le formulaire de la page', async () => {
      const row = (d, n) => `<tr><td>${d}</td><td>${d}</td><td>Appel à candidature pour le poste de directeur ${n}</td><td><a href="/${n}.pdf">Avis</a></td><td></td><td></td><td></td></tr>`;
      const screen = (rows, more) => doc(`<form><table><tr><td>Date Session</td><td>Date Publication</td><td>Titre</td><td>Avis</td><td>Formulaire</td><td>Planning</td><td>Résultat</td></tr>${rows}</table><table><tr><td class="ms-paging">${more ? `<a href="javascript: __doPostBack('ctl00$x','${more}')"><img src="next.gif" alt="Suivant"></a>` : '11 - 13'}</td></tr></table></form>`);
      const post = (f) => (f.get('__EVENTARGUMENT') === 'p3' ? screen(row('05/03/2023', 'c'), '') : screen(row('10/06/2025', 'a') + row('11/06/2024', 'b'), 'p3'));
      const p = await start('AC_D', { role: 'medecin', hash: '#drh-stats', post });
      await settled(p);
      eq.deepEqual(p.seen, ['AC_D', 'AC_D', 'POST AC_D', 'POST AC_D']);
      eq.equal((await tiles(p))[0], '13');
      eq.equal(await p.locator('.warn').count(), 0);
      await long(p, 'ac');
      const q = await start('AC_D', { role: 'medecin', hash: '#drh-stats', post: () => R.AC_D }); // le site renvoie toujours le même écran
      await settled(q);
      eq.equal((await tiles(q))[0], '10');
      eq.ok((await text(q, '.warn')).includes('plusieurs écrans'));
      eq.deepEqual(q.errors, []);
    }),
    t.test('MA_D : rapport par type, historique du corps', async () => {
      const p = await start('MA_D', { role: 'infirmier', hash: '#drh-stats' });
      await settled(p);
      eq.deepEqual(p.seen, ['MA_D', 'MA_D_Paramedical']);
      eq.deepEqual(await tiles(p), ['8', '0', '—'], 'deux lignes par type : une année vide ne prouve rien');
      eq.ok((await text(p, '.warn')).includes('MA_D_Paramedical (HTTP 404)'));
      await long(p, 'ma-infirmier');
      eq.deepEqual(p.errors, []);
    }),
    t.test('l’essentiel : les textes du métier choisi, en français et en arabe, liens vers le wiki', async () => {
      const own = { medecin: ['Médecine', 'Chirurgie', 'Déontologie du médecin'], infirmier: ['Soins infirmiers', 'Sage-femme'], technicien: [], '': ['Médecine', 'Chirurgie', 'Soins infirmiers', 'Sage-femme', 'Déontologie du médecin'] };
      const size = { medecin: 11, infirmier: 10, technicien: 7, '': 13 };
      for (const role of Object.keys(own)) {
        const p = await start('EAP_D', { role, opts: { viewport: { width: 375, height: 760 } } });
        await fab(p).click();
        await settled(p);
        await p.getByRole('tab', { name: 'Liens' }).click();
        await p.locator('details[data-id=essentials] summary').click();
        const l = await p.locator('.texts a').evaluateAll((x) => x.map((a) => [a.textContent.split(' · ')[0], a.href, a.rel, a.querySelector('[lang=ar][dir=rtl]')?.textContent || '']));
        eq.equal(l.length, size[role], role);
        eq.deepEqual(l.map((x) => x[0]).filter((n) => own[''].includes(n)), own[role], role);
        eq.ok(l.every((x) => /^https:\/\/achma-learning\.github\.io\/msps-data\/documents\/[a-z0-9-]+\/$/.test(x[1]) && x[2].includes('noopener') && /[\u0600-\u06ff]/.test(x[3])));
        eq.equal((await text(p, 'details[data-id=essentials]')).includes('pas encore prêt'), role === 'technicien', role);
        eq.ok(await fits(p));
        if (SHOTS) await p.locator('details[data-id=essentials]').screenshot({ path: `${SHOTS}/ess-${role || 'tout'}.png` });
        eq.deepEqual(p.errors, []);
      }
    }),
    t.test('mobile, clair et sombre : rien ne déborde', async () => {
      for (const colorScheme of ['light', 'dark']) {
        const p = await start('EAP_D', { role: 'medecin', opts: { viewport: { width: 375, height: 760 }, colorScheme } });
        await fab(p).click();
        await settled(p);
        await long(p, `mobile-${colorScheme}`);
        for (const tab of ['Liens', 'Guide', 'Données', 'Rapport', 'En ce moment']) {
          await p.getByRole('tab', { name: tab }).click();
          eq.ok(await fits(p), `${colorScheme} ${tab}`);
          if (tab === 'Rapport') { await settled(p); await p.locator('.exams').first().scrollIntoViewIfNeeded(); await long(p, `mobile-rapport-${colorScheme}`); }
          if (tab === 'Liens') await long(p, `mobile-liens-${colorScheme}`);
        }
      }
    }),
  ]);
});
