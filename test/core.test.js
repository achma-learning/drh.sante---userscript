const test = require('node:test');
const eq = require('node:assert').strict;
const C = require('../drh-concours-stats.user.js');
const T = '2026-12-26';
const row = (o) => ({ kind: 'concours', title: '', session: '2024-07-14', publication: '2024-06-14', deadline: null, gradeKey: 'medecin1', gradeLabel: 'M', region: 'R', posts: 10, processed: false, href: 'a', page: 'p', ...o });

test('dates', () => {
  eq.equal(C.parseDate('22/09/2024'), '2024-09-22');
  eq.equal(C.parseDate('\u200b 22 / 09 / 2024 '), '2024-09-22');
  eq.equal(C.parseDate('1er août 2024'), '2024-08-01');
  eq.equal(C.parseDate('14/07/2024 reporté au 21/07/2024'), '2024-07-21');
  eq.equal(C.parseDate('31/02/2024'), null);
  eq.equal(C.parseDate(''), null);
});
test('postes : inconnu n’est pas zéro', () => {
  eq.equal(C.parsePosts('07'), 7);
  eq.equal(C.parsePosts('40 postes'), 40);
  eq.equal(C.parsePosts('1 200'), 1200);
  eq.equal(C.parsePosts('-'), null);
  eq.equal(C.parsePosts('\u200b'), null);
});
test('grades', () => {
  const k = (g, s) => C.classify(g, s).key;
  for (const g of ['Medecin Premier Grade', 'Médecin 1er grade', 'MÉDECINS DU 1 er GRADE', 'Médecins généralistes premier grade']) eq.equal(k(g), 'medecin1', g);
  eq.equal(k('Pharmacien Premier Grade'), 'pharmacien1');
  eq.notEqual(k('Technicien de santé 1er grade (préparateur en pharmacie)'), 'pharmacien1');
  eq.notEqual(k('Médecin principal'), 'medecin1');
  eq.notEqual(k('Médecin spécialiste 1er grade'), 'medecin1');
  eq.equal(k('Infirmier Premier Grade'), k('Infirmier 1er grade'));
  eq.notEqual(k('Administrateur 2eme Grade'), k('Administrateur 3eme Grade'));
});
test('régions, avec les orthographes du site', () => {
  eq.equal(C.pageRegion('https://drh.sante.gov.ma/Pages/ConcoursRegion/F%C3%A9s-Mekn%C3%A8s.aspx'), 'Fès-Meknès');
  eq.equal(C.pageRegion('https://drh.sante.gov.ma/Pages/ConcoursRegion/La%C3%A2youne-Saguia-al-Hamra.aspx'), 'Laâyoune-Sakia El Hamra');
  eq.equal(C.pageRegion('https://drh.sante.gov.ma/Pages/ConcoursRegion/Tanger-T%C3%A9touan-Al-Houceima.aspx'), 'Tanger-Tétouan-Al Hoceïma');
  eq.equal(C.pageRegion('https://drh.sante.gov.ma/Pages/ConcoursRegion/Concours_Ex_D_Adminstratif_D_BMK.aspx'), 'Béni Mellal-Khénifra');
  eq.equal(C.findRegion('Beni mellal-Khénifra'), 'Béni Mellal-Khénifra');
  eq.equal(C.pageRegion('https://drh.sante.gov.ma/Pages/ConcoursRegion/%E9.aspx'), null);
});
test('statut', () => {
  const s = (o) => C.statusOf(row(o), T);
  eq.equal(s({}), 'closed');
  eq.equal(s({ session: T }), 'closed');
  eq.equal(s({ session: '2026-12-29' }), 'check');
  eq.equal(s({ session: '2027-01-11' }), 'check');
  eq.equal(s({ session: '2027-02-02' }), 'check'); // 38 jours : plus long écart relevé entre clôture et épreuve
  eq.equal(s({ session: '2027-02-03' }), 'likely');
  eq.equal(s({ session: '2027-02-01', processed: true }), 'listed'); // liste publiée avant l'épreuve
  eq.equal(s({ processed: true }), 'closed');
  eq.equal(s({ session: '2027-02-01', deadline: T }), 'open');
  eq.equal(s({ session: '2027-02-01', deadline: '2026-12-25' }), 'listed'); // clôture passée, épreuve à venir
  eq.equal(s({ session: '2026-12-20', deadline: '2026-12-10' }), 'closed');
  eq.equal(s({ session: null }), 'unknown');
});
test('moyenne : année en cours exclue, année creuse = 0, indépendante du filtre', () => {
  const med = [['2022-05-01', 10], ['2024-05-01', 20], ['2026-05-01', 999]].map(([session, posts]) => row({ session, posts }));
  const pha = [row({ session: '2024-05-01', posts: 6, gradeKey: 'pharmacien1' })];
  const all = C.report([...med, ...pha], T);
  eq.deepEqual(all.years, [2022, 2023, 2024, 2025]); // des lignes 2026 existent : 2025 est un vrai zéro
  eq.equal(all.grades[0].perYear, 7.5);
  eq.equal(all.grades[1].perYear, 1.5);
  eq.equal(C.report(pha, T, [...med, ...pha]).grades[0].perYear, 1.5);
  eq.equal(C.report([med[2]], T).all.perYear, null);
});
test('postes inconnus : le concours compte, pas ses postes', () => {
  const r = C.report([row({ posts: 10 }), row({ posts: null })], T).all;
  eq.equal(r.total, 10); eq.equal(r.count, 2);
});
test('doublons', () => {
  eq.equal(C.dedupe([row({}), row({ page: 'q', href: 'b' })]).length, 1);
  eq.equal(C.dedupe([row({}), row({})]).length, 1);
  eq.equal(C.dedupe([row({}), row({ href: 'b' })]).length, 2);
  eq.equal(C.dedupe([row({}), row({ page: 'q', processed: true })])[0].processed, true);
});
test('CSV : formule neutralisée, guillemets, BOM', () => {
  const csv = C.toCsv([row({ gradeLabel: '=1+1', region: 'a;"b"' })], T);
  eq.ok(csv.startsWith('\ufeff')); eq.ok(csv.includes("'=1+1")); eq.ok(csv.includes('"a;""b"""'));
});
test('12 régions : adresses identiques à la liste du site', () => {
  const urls = require('node:fs').readFileSync(`${__dirname}/fixtures/regions.txt`, 'utf8').trim().split(/\s+/).map(decodeURIComponent).sort();
  const seeds = C.PROFILES[0].seeds.filter((x) => x.startsWith('ConcoursRegion/')).map((x) => `https://drh.sante.gov.ma/Pages/${x}.aspx`).sort();
  eq.equal(urls.length, 12);
  eq.deepEqual(seeds, urls);
  eq.equal(new Set(urls.map(C.pageRegion)).size, 12);
});
test('historiques « Toutes les Sessions » : corps et organisateur', () => {
  const u = (x) => `https://drh.sante.gov.ma/Pages/${x}.aspx`;
  eq.equal(C.historyCorps(u('Concours_Ex_D_ParaMedical_D_DOAD')), 'Paramédical');
  eq.equal(C.historyCorps(u('ConcoursRegion/Concours_Ex_D_Medical_D_DOAD')), 'Médical');
  eq.equal(C.historyCorps(u('Concours_Ex_D_Adminstratif_C')), 'Administratif et technique');
  eq.equal(C.historyCorps(u('Concours_Ex_C')), null);
  eq.equal(C.originOf(u('Concours_Ex_D_Adminstratif_D_DOAD')), 'regional');
  eq.equal(C.originOf(u('Concours_Ex_D_Adminstratif_C')), 'central');
  eq.equal(C.pageRegion(u('Concours_Ex_D_ParaMedical_D_DOAD')), 'Dakhla-Oued Ed-Dahab');
});
test('métiers : chacun voit ses concours, rien ne se perd', () => {
  const who = (gradeLabel, corps, kind = 'concours') => ['medecin', 'pharmacien', 'dentiste', 'infirmier', 'technicien', 'administratif'].filter((k) => C.forRole({ kind, gradeLabel, title: '', corps, region: '' }, k)).join();
  eq.equal(who('Médecin 1er grade'), 'medecin');
  eq.equal(who('Chirurgien-dentiste 1er grade'), 'dentiste');
  eq.equal(who('Médecin + Pharmacien (avis commun)'), 'medecin,pharmacien');
  eq.equal(who('Infirmier(e) et Technicien de Santé 1ER GRADE'), 'infirmier');
  eq.equal(who('Technicien 4eme Grade'), 'technicien');
  eq.equal(who('Adjoint Technique 3eme Grade'), 'technicien');
  for (const g of ['Administrateur 2eme Grade', "Ingénieur d'Etat 1er Grade", 'Architecte 1er grade']) eq.equal(who(g), 'administratif', g);
  eq.equal(who('Psychologue', 'Administratif et technique'), 'administratif', 'le titre du tableau tranche');
  eq.equal(who('Mouvement régulier', undefined, 'mutation').split(',').length, 6, 'sans précision : visible par tous');
});
test('grades : « (N.S) », capitales et numéros', () => {
  const g = (x) => C.classify(x);
  eq.equal(g('Technicien 3eme Grade (N.S)').key, g('Technicien 3ème grade').key);
  eq.equal(g('Technicien Troisième Grade').key, g('Technicien 3eme Grade').key);
  eq.notEqual(g('Technicien 3eme Grade').key, g('Technicien 4eme Grade').key);
  eq.equal(g('Technicien 4eme Grade').label, 'Technicien 4e grade');
  eq.equal(g('Infirmier(e) et Technicien de Santé 1ER GRADE').label, 'Infirmier(e) et Technicien de Santé 1er grade');
  eq.equal(g("INGENIEUR D'ETAT 1ER GRADE").label, "Ingenieur d'etat 1er grade");
});
test('spécialité écrite après la région', () => {
  eq.equal(C.detailOf('Dakhla-Oued Eddahab-Mécanique Auto'), 'Mécanique Auto');
  eq.equal(C.detailOf('Dahkla-Oued Eddahab chauffeur'), 'Chauffeur');
  eq.equal(C.detailOf('Dakhla-Oued Eddahab Avis'), '');
  eq.equal(C.detailOf('Avis de concours'), '');
});
test('statistiques vérifiées à la main', () => {
  const s = C.yearStats([5, 5, 5, 45]);
  eq.deepEqual([s.mean, s.median, s.min, s.max, s.spike, s.cover], [15, 5, 5, 45, 3, 0.6]);
  eq.equal(C.yearStats([8, 10, 12]).spike, -1);
  eq.equal(C.trend([1, 2, 3]), null, 'trois années ne prouvent rien');
  const t = C.trend([1, 3, 5, 7]);
  eq.deepEqual([t.slope, t.clear], [2, true]);
  eq.ok(Math.abs(t.p - 2 / 24) < 1e-12); // 2 ordres parfaits sur 4! = 24
  eq.ok(Math.abs(C.trend([10, 20, 15, 30]).p - 8 / 24) < 1e-12);
  eq.equal(C.trend([7, 7, 7, 7]).clear, false);
});
test('fiabilité : années, pages manquantes, tableau coupé, site en retard', () => {
  const f = (o) => C.reliability({ years: [2021, 2022, 2023, 2024, 2025], last: '2026-05-01', today: T, unreadable: 0, ...o }).level;
  eq.equal(f({}), 2);
  eq.equal(f({ years: [2023, 2024, 2025] }), 1);
  eq.equal(f({ years: [2025] }), 0);
  eq.equal(f({ partial: true }), 1);
  eq.equal(f({ cut: true }), 1);
  eq.equal(f({ last: '2024-10-01' }), 0);
});
test('tableau coupé : sa première année ne compte pas, et chaque corps a son début', () => {
  const r = (y, corps, posts) => row({ session: `${y}-05-01`, publication: null, region: 'R', corps, posts });
  const rows = [r(2024, 'A', 4), r(2025, 'A', 8), r(2026, 'A', 2), r(2022, 'B', 10), r(2023, 'B', 20), r(2024, 'B', 30), r(2025, 'B', 40), r(2026, 'B', 5)];
  const A = rows.filter((x) => x.corps === 'A');
  eq.deepEqual(C.report(A, T, rows).years, [2024, 2025]); // et non 2022-2025, qui diviserait par deux
  eq.equal(C.report(A, T, rows).all.perYear, 6);
  eq.deepEqual(C.report(A, T, rows, true, new Set(['R|A'])).years, [2025]);
  eq.deepEqual(C.report(rows, T, rows).years, [2024, 2025], 'total : années connues pour tous les corps');
});
test('année en cours : comptée seulement quand elle ne peut plus changer', () => {
  const r = [20, 25, 30].map((d, i) => row({ session: '2026-06-30', publication: `2026-06-${String(30 - d + 0).padStart(2, '0') === '00' ? '01' : String(30 - d).padStart(2, '0')}`, posts: i + 1 }));
  eq.equal(C.yearIsClosed(r, '2026-12-26'), true); // 5 jours restants, délai le plus court : 20
  eq.equal(C.yearIsClosed(r, '2026-12-01'), false); // 30 jours restants
  eq.equal(C.yearIsClosed(r.slice(1), '2026-12-26'), false, 'moins de 3 délais : prudence');
  eq.deepEqual(C.report(r, '2026-12-26').years, [2026]);
  eq.deepEqual(C.report(r, '2026-12-01').years, []);
});

test('la démo a les mêmes totaux que les pages réelles', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../demo/data.js'), 'utf8');
  const REAL = new Function(`${src}; return REAL;`)();
  const total = (page) => REAL[page].flatMap((t) => t.rows).reduce((sum, r) => sum + C.parsePosts(r[4]), 0);
  eq.equal(total('Concours_Ex_C'), 2475);
  eq.equal(total('ConcoursRegion/Dakhla-Oued-Ed-Dahab'), 606);
  eq.equal(total('EAP_D'), 5308); // « 720 30 TTA » collé en « 72030 » donnait 75 000 postes de trop
  eq.equal(total('EAP_D_Medical'), 11762);
});

test('régions : une annonce sans région n’est jamais cachée, la centrale a son propre réglage', () => {
  const at = (region) => ({ region });
  eq.ok(C.inRegions(at('Souss-Massa'), []));
  eq.ok(C.inRegions(at('Souss-Massa'), ['Souss-Massa', 'Marrakech-Safi']));
  eq.ok(!C.inRegions(at('Fès-Meknès'), ['Souss-Massa']));
  for (const x of [C.NO_REGION, 'Médical', '', null]) eq.ok(C.inRegions(at(x), ['Souss-Massa'], false), String(x));
  for (const x of [C.CENTRAL, 'Services centraux']) { eq.ok(C.inRegions(at(x), ['Souss-Massa'])); eq.ok(!C.inRegions(at(x), [], false)); }
});
test('dates limites d’emploi-public.ma : seulement si épreuve, grade et postes correspondent', () => {
  const adm = { session: '2027-01-31', gradeKey: 'administrateur 3eme grade', posts: 70 };
  const at = (day, o) => C.statusOf(row({ ...adm, ...o }), day);
  eq.equal(C.closingOf(row(adm)).date, '2027-01-13');
  eq.equal(at('2027-01-13'), 'open', 'le jour même, le dépôt est encore ouvert');
  eq.equal(at('2027-01-14'), 'listed', 'le lendemain, il ne doit plus sembler ouvert');
  eq.equal(at('2027-02-01'), 'closed');
  for (const o of [{ posts: 71 }, { posts: null }, { session: '2027-02-07' }, { gradeKey: 'administrateur 2eme grade' }, { kind: 'eap' }]) eq.equal(C.closingOf(row({ ...adm, ...o })), null, JSON.stringify(o));
  eq.equal(C.closingOf(row({ ...adm, deadline: '2027-01-20' })).date, '2027-01-20', 'la date du site passe avant');
  eq.ok(C.toCsv([row(adm)], T).includes('2027-01-13'));
  eq.equal(new Set(C.CLOSING.map((x) => x.slice(0, 3).join('|'))).size, C.CLOSING.length, 'une ligne ambiguë donnerait une fausse date');
  for (const [session, , , end] of C.CLOSING) { const n = C.daysBetween(end, session); eq.ok(n >= 0 && n <= C.GAP_MAX, `${end} → ${session}`); }
});

test('examens : date limite et répartition lues dans l’avis', () => {
  const med = { kind: 'eap', session: '2027-01-10', gradeKey: 'medecin-exceptionnel', posts: 645 };
  eq.equal(C.closingOf(row(med)).date, '2027-01-05');
  eq.equal(C.statusOf(row(med), '2027-01-05'), 'open');
  eq.equal(C.statusOf(row(med), '2027-01-06'), 'listed', 'dépôt clos, épreuve à venir');
  eq.ok(C.sharesOf(row(med)).startsWith('ministère 350, GST Rabat 70,'));
  for (const o of [{ posts: 646 }, { session: '2027-01-17' }, { kind: 'concours' }]) { eq.equal(C.closingOf(row({ ...med, ...o })), null); eq.equal(C.sharesOf(row({ ...med, ...o })), ''); }
  for (const x of C.EAP_NOTICES) { eq.equal(x[4].reduce((a, b) => a + b, 0), x[2], x[1]); eq.ok(x[3] < x[0]); }
});

test('grades : étape n/total et étape suivante', () => {
  const of = (gradeLabel) => { const x = C.stepOf({ gradeLabel }); return x && `${x.id} ${x.n}/${C.ladderOf(x.id).steps.length}`; };
  const cases = { 'Médecin 1er grade': 'medecin 1/4', 'Chirurgien-dentiste hors grade': 'dentiste 4/4', 'Infirmier auxiliare de deuxieme grade': 'auxiliaire 1/4', 'Infirmier Auxiliaire De Premier grade': 'auxiliaire 2/4',
    'Infirmier(e) et technicien(e) de santé grade principal': 'infirmier 2/3', 'Technicien 4e grade': 'technicien 1/4', 'Technicien 1er grade': 'technicien 4/4', 'Adjoint technique principal': 'adjoint-technique 3/3',
    'Administrateur 1e grade': 'administrateur 3/3', "Ingenieur d'etat 1er grade": 'ingenieur 1/4', 'Ingenieur En chef 1er grade': 'ingenieur 3/4', 'Rédacteur 2e grade': 'redacteur 3/4',
    'Adjoint Technique 3e grade': null, 'Assistant médical grade Principal': null, 'Médecin + Pharmacien (avis commun)': null, 'Mouvement régulier': null };
  for (const [label, want] of Object.entries(cases)) eq.equal(of(label), want, label);
  const see = (kind, gradeLabel, mine) => C.forGrade({ kind, gradeLabel }, mine);
  const tech3 = { id: 'technicien', n: 2 };
  eq.ok(see('eap', 'Technicien 2e grade', tech3) && !see('eap', 'Technicien 1er grade', tech3) && !see('eap', 'Technicien 3e grade', tech3));
  eq.ok(!see('concours', 'Technicien 4e grade', tech3) && see('concours', 'Adjoint Technique 2e grade', tech3), 'concours d’un autre corps : toujours montré');
  eq.ok(see('avancement', 'Assistant médical grade Principal', tech3), 'grade inconnu : dans le doute, on montre');
  eq.ok(see('mutation', 'Mouvement régulier', tech3) && !see('mutation', 'Mouvement régulier', { n: 0 }) && see('concours', 'Technicien 4e grade', { n: 0 }));
});

test('faits vérifiés : le script dit exactement ce que disent les fichiers de snapshot/', () => {
  const { block, current, parse } = require('../snapshot/embed.js');
  const read = (f) => require('node:fs').readFileSync(require('node:path').join(__dirname, '..', f), 'utf8');
  eq.equal(current(read('drh-concours-stats.user.js')), block(C.REGION_NAMES), 'relancer node snapshot/embed.js');
  const same = (csv, own) => eq.deepEqual(own.map((l) => l.map((x) => x ?? '').join('|')).sort(), csv.map((l) => l.join('|')).sort());
  const kind = (r) => ({ Concours: 'concours', "Examens d'aptitude": 'eap' })[r.rubrique];
  const facts = Object.entries({ medicaux: 'Médical', paramedicaux: 'Paramédical', administratifs: 'Administratif et technique' }).flatMap(([f, corps]) => parse(read(`snapshot/faits-${f}.csv`)).map((r) => ({ ...r, corps })));
  same(facts.map((r) => [kind(r), r.session, C.classify(`${r.metier} ${r.grade}`).key, r.region || r.corps, r.date_limite, r.postes, r.convoques, r.admis, r.annonce_site]),
    C.FACTS.flatMap((x) => x.parts || [x]).map((x) => [x.kind, x.session, x.gradeKey, x.region, x.closing, x.posts, x.invited, x.admitted, x.announced ? 'oui' : 'non']));
  same(parse(read('snapshot/annonces.csv')).filter(kind).map((r) => [kind(r), r.corps, r.session, r.publication, r.grade.replace(/ Total$/, ''), r.region || r.corps, r.postes]),
    C.SHOWN.map((x) => [x.kind, x.corps, x.session, x.publication, x.gradeLabel, x.region, x.posts]));
  eq.deepEqual([C.EXAMS.length, C.CONTESTS.length, C.SHOWN.length], [60 + 40, 246 + 88 + 314, 796]);
  for (const x of [...C.EXAMS, ...C.CONTESTS]) eq.equal(C.classify(x.gradeLabel).key, x.gradeKey);
  for (const { region } of C.CONTESTS) eq.ok(region === C.CENTRAL || C.REGION_NAMES.includes(region), region);
});

test('avancements au choix : comptés par grade, inconnu n’est pas zéro', () => {
  const { parse } = require('../snapshot/embed.js');
  const rows = parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '../snapshot/avancements.csv'), 'utf8'));
  const n = (l) => l.reduce((a, x) => a + (x || 0), 0);
  eq.equal(n(C.STEPS.flatMap((g) => [...g.years.values()].map((d) => d.promoted))), n(rows.flatMap((r) => [+r.quota, +r.hors_quota])), 'rien de perdu en réunissant les métiers');
  eq.equal(n(C.STEPS.flatMap((g) => [...g.years.values()].map((d) => d.waiting))), n(rows.map((r) => +r.proposables)));
  const nurse = C.STEPS.filter((g) => /^Infirmier et technicien/.test(g.gradeLabel));
  eq.deepEqual(nurse.map((g) => C.stepOf(g)).sort((a, b) => a.n - b.n), [{ id: 'infirmier', n: 2 }, { id: 'infirmier', n: 3 }]);
  const main = nurse.find((g) => C.stepOf(g).n === 2).years;
  eq.deepEqual([main.get(2024), main.get(2025)], [{ promoted: 292, waiting: 1283, draft: false }, { promoted: null, waiting: 2582, draft: true }]);
  eq.ok(!C.STEPS.some((g) => C.forRole(g, 'medecin')), 'aucune liste de médecins relevée');
});

test('année finie : son total ne baisse jamais, et ce que le navigateur a lu reste', () => {
  const site = siteThen('concours');
  const sum = (rows) => rows.reduce((n, r) => n + (r.posts || 0), 0);
  const past = (rows) => sum(rows.filter((r) => r.session < '2026-01-01'));
  const whole = past(C.merge(site));
  // Le site diminue, vide ou efface ses anciens nombres.
  for (const f of [(r) => ({ ...r, posts: 1 }), (r) => ({ ...r, posts: null })]) eq.equal(past(C.merge(site.map((r) => (r.session < '2026-01-01' ? f(r) : r)))), whole);
  eq.equal(past(C.merge(site.filter((r) => r.session >= '2026-01-01'))), whole);
  // Il augmente un nombre : on le suit. Épreuve à venir : le site décide, même à la baisse.
  const at = (o, want) => { const r = site.find(want); return C.merge([{ ...r, ...o }], null)[0].posts; };
  eq.equal(at({ posts: 900 }, (r) => r.session < '2025-01-01'), 900);
  eq.equal(at({ posts: 1 }, (r) => r.session > '2026-12-26'), 1);
  // « Total » en trop dans le grade : le même grade.
  eq.equal(C.classify('Administrateur 2ème grade Total').key, C.classify('Administrateur 2e grade').key);

  // Une ligne que l'instantané n'a pas : gardée une fois finie depuis un mois, puis rendue quand le site l'efface.
  const extra = { ...site[0], corps: 'Médical', session: '2027-01-17', publication: '2026-12-28', region: 'Souss-Massa', origin: 'regional', gradeKey: 'medecin1', gradeLabel: 'Médecin 1er grade', title: '', posts: 17 };
  const later = { ...extra, session: '2027-02-07', publication: '2027-01-10', posts: 5 };
  eq.deepEqual(C.remember([], [...site, later], '2027-02-20'), C.remember([], site, '2027-02-20'), 'trop récent : la date peut encore changer');
  eq.deepEqual(C.remember([], site, '2026-12-30'), [], 'l’instantané a déjà tout');
  const kept = C.remember([], [...site, extra, later], '2027-04-01').filter((r) => r.posts === 17 || r.posts === 5);
  eq.deepEqual(kept.map((r) => [r.session, r.posts]), [['2027-01-17', 17], ['2027-02-07', 5]]);
  eq.deepEqual(C.remember(kept, [{ ...extra, posts: 9 }], '2027-04-01'), kept, 'ne baisse pas');
  eq.equal(sum(C.remember(kept, [{ ...extra, posts: 20 }], '2027-04-01')), 25);
  const read = C.revive([...JSON.parse(JSON.stringify(kept)), null, { kind: 'x' }]);
  eq.equal(sum(C.merge(site, undefined, { kept: read })), sum(C.merge(site)) + 22);
  eq.equal(sum(C.merge([...site, extra, later], undefined, { kept: read })), sum(C.merge(site)) + 22, 'compté une fois');
  eq.deepEqual(C.merge(site, undefined, { kept: read }).filter((r) => r.added === 'memory').length, 2);
  eq.equal(sum(C.merge(site, undefined, { shown: [...C.SHOWN, extra, later], read: '2027-04-01', kept: read })), sum(C.merge(site, undefined, { shown: [...C.SHOWN, extra, later], read: '2027-04-01' })), 'nouvel instantané : la mémoire s’efface devant lui');
  // Le garde-fou de snapshot/embed.js.
  const { totals, drops } = require('../snapshot/embed.js');
  const now = totals(C);
  eq.deepEqual(drops(now, now), []);
  eq.deepEqual(drops(now, { ...now, 'concours, Paramédical, 2024': 1 }).length, 1);
});

test('faits médicaux : dates limites des épreuves passées, dernier résultat, admis sur postes', () => {
  const past = { kind: 'eap', session: '2025-10-12', gradeKey: 'medecin-exceptionnel', posts: 462, processed: true };
  eq.equal(C.closingOf(row(past)).date, '2025-10-06');
  eq.equal(C.closingOf(row({ ...past, gradeKey: 'infirmier-principal' })), null);
  eq.equal(C.closingOf(row({ session: '2024-04-21', region: 'Dakhla-Oued Ed-Dahab' })).date, '2024-04-15');
  eq.equal(C.closingOf(row({ session: '2024-04-21', region: 'Fès-Meknès' })), null, 'pas d’avis ce jour-là');
  eq.equal(C.closingOf(row({ kind: 'eap', session: '2027-01-10', gradeKey: 'medecin-hors', posts: 999 })), null, 'épreuve à venir dont les postes ont changé : on ne promet rien');
  const last = C.lastResult({ kind: 'eap', session: '2027-01-10', gradeKey: 'medecin-exceptionnel' });
  eq.deepEqual([last.session, last.admitted, last.posts], ['2025-10-12', 352, 462]);
  eq.equal(C.lastResult({ kind: 'eap', session: '2027-01-10', gradeKey: 'medecin-principal' }).session, '2025-12-21', 'celui du 20/12/2026 n’a pas encore de résultat');
  eq.equal(C.lastResult({ kind: 'eap', session: '2020-12-27', gradeKey: 'medecin-principal' }), null);
  eq.equal(C.lastResult({ kind: 'concours', session: '2027-01-10', gradeKey: 'medecin-principal' }), null);
  // Hors grade : 312 + 320 + 673 + 15 + 631 admis pour 380 + 410 + 816 + 30 + 748 postes ; janvier 2027 n'est pas compté.
  eq.deepEqual(C.admission(C.EXAMS.filter((x) => x.gradeKey === 'medecin-hors')), { exams: 5, admitted: 1951, posts: 2384, share: 82 });
  eq.equal(C.admission(C.EXAMS.filter((x) => x.session > '2026-01-01')), null);
  // Examen à venir le jour du relevé : la date de l'avis vaut tant que le site affiche les mêmes postes.
  const coming = { kind: 'eap', session: '2026-12-27', gradeKey: 'infirmier auxiliaire de grade principal', posts: 21 };
  eq.equal(C.closingOf(row(coming)).date, '2026-12-22');
  eq.equal(C.closingOf(row({ ...coming, posts: 22 })), null);
});

test('concours médicaux : convoqués par poste et admis, inconnu n’est pas zéro', () => {
  const only = (o) => C.CONTESTS.filter((x) => Object.entries(o).every(([k, v]) => x[k] === v));
  // Dentistes, additionnés à la main dans findings/medical.md : 42 concours au résultat connu, 149 postes, 1 622 convoqués, 144 admis.
  const dent = C.tally(only({ gradeKey: 'dentiste1' }).filter((x) => x.admitted !== null));
  eq.deepEqual([dent.count, dent.posts, dent.invited, dent.admitted, dent.resultPosts, dent.perPost.toFixed(1), dent.partialInvited], [42, 149, 1622, 144, 149, '10.9', false]);
  const doctors = C.tally(only({ gradeKey: 'medecin1' }).filter((x) => x.admitted !== null));
  eq.deepEqual([doctors.count, doctors.posts, doctors.invited, doctors.admitted], [97, 2751, 3124, 1296]);
  // Mars 2026 à Dakhla : la liste dit « personne » (0), et il n'y a donc pas de résultat (inconnu).
  const [none] = only({ session: '2026-03-08' });
  eq.deepEqual([none.invited, none.admitted], [0, null]);
  eq.deepEqual([C.tally([none]).perPost, C.tally([none]).admitted], [0, null]);
  // Laâyoune, octobre 2023, dentistes : l'avis seul, sans liste ni résultat publiés.
  const [laa] = only({ session: '2023-10-08', gradeKey: 'dentiste1' });
  eq.deepEqual([laa.posts, laa.invited, laa.admitted, laa.announced], [4, null, null, false]);
  eq.deepEqual([C.tally([laa]).perPost, C.tally([laa]).admitted, C.tally([laa]).resultPosts], [null, null, null]);
  // Un concours sans chiffre n'entre dans aucun rapport : ses 4 postes ne font pas baisser les convoqués par poste.
  const mix = C.tally([laa, ...only({ session: '2024-11-03', gradeKey: 'dentiste1' })]);
  eq.deepEqual([mix.posts, mix.perPost, mix.admitted, mix.resultPosts, mix.partialInvited], [6, 24.5, 2, 2, true]);
  // Trois métiers que seul l'avis annonce, 52 postes.
  eq.deepEqual(only({ announced: false }).map((x) => `${x.session} ${x.gradeKey} ${x.posts}`).sort(), ['2023-02-05 medecin1 45', '2023-10-08 dentiste1 4', '2024-02-25 dentiste1 3']);
  const dec = C.EXAMS.filter((x) => x.session === '2022-12-04' && /^medecin/.test(x.gradeKey)).map((x) => x.invited);
  eq.deepEqual(dec.sort(), [312, 501]);
});

const byYear = (rows) => rows.reduce((o, r) => { o[C.yearOf(r)] = (o[C.yearOf(r)] || 0) + (r.posts || 0); return o; }, {});
const medical = (rows) => rows.filter((r) => r.corps === 'Médical');
/** Le site tel qu'il était le jour de l'instantané. */
const siteThen = (kind) => C.SHOWN.filter((r) => r.kind === kind).map((r) => ({ ...r, page: 'p', table: 0, href: 'a', processed: false }));

test('postes par an : l’avis l’emporte, et rien n’est compté deux fois', () => {
  const contests = C.merge(siteThen('concours'));
  const sure = medical(contests).filter((r) => !C.postponed(r));
  eq.deepEqual(byYear(sure), { 2022: 140, 2023: 1250, 2024: 791, 2025: 933, 2026: 593, 2027: 137 });
  eq.ok(sure.every((r) => r.source === 'notice'), 'tous relus dans un avis');
  eq.deepEqual(contests.filter((r) => r.added).map((r) => [r.added, r.posts]).sort((a, b) => a[1] - b[1]), [['notice', 3], ['notice', 4], ['notice', 45]], 'le reste est encore sur le site');
  eq.deepEqual(byYear(contests.filter((r) => r.corps !== 'Médical')), byYear(siteThen('concours').filter((r) => r.corps !== 'Médical')), 'les autres corps ne changent pas');
  // Examens : année de publication ; seul le 20/12/2026 change (550, 30 et 20 sur le site ; 660, 55 et 51 dans l'avis).
  const exams = C.merge(siteThen('eap'));
  eq.deepEqual(byYear(medical(exams)), { 2020: 2313, 2021: 1054, 2022: 2169, 2023: 955, 2024: 992, 2025: 2219, 2026: 2226 });
  const { fixed, notice, site } = C.sources(medical(exams));
  eq.deepEqual(fixed.map((r) => [r.session, r.sitePosts, r.posts]).sort((a, b) => a[1] - b[1]), [['2026-12-20', 20, 51], ['2026-12-20', 30, 55], ['2026-12-20', 550, 660]]);
  eq.deepEqual([notice.count, site.count], [60, 0]);
  // Le même résultat si l'on réunit une deuxième fois.
  eq.deepEqual(byYear(C.merge(exams)), byYear(exams));
});

test('postes par an : lignes disparues, ajoutées, changées ou écrites autrement', () => {
  const all = siteThen('eap');
  // Le site ne montre plus que 2026 : les années passées viennent de l'instantané.
  const few = C.merge(all.filter((r) => r.publication >= '2026'));
  eq.deepEqual(byYear(few), byYear(C.merge(all)));
  eq.ok(few.some((r) => r.added === 'snapshot'));
  const rep = C.report(medical(few), '2026-12-26', few);
  eq.deepEqual(rep.years, [2020, 2021, 2022, 2023, 2024, 2025], 'historique entier : ces années comptent dans la moyenne');
  eq.equal(rep.all.total, 11928);
  // Corps dont l'historique est coupé dans l'instantané : ses années ajoutées s'affichent, mais n'entrent pas dans la moyenne.
  const adm = few.filter((r) => r.corps === 'Administratif et technique');
  eq.ok(!C.report(adm, '2026-12-26', few).years.includes(2024));
  // Tableau coupé : l'instantané le complète seulement s'il contient tout l'historique.
  eq.deepEqual([...C.openCuts(new Set(['Médical|Médical', 'Administratif et technique|Administratif et technique']), all)], ['Administratif et technique|Administratif et technique']);

  const one = all.find((r) => r.session === '2026-12-20' && r.gradeKey === 'medecin-principal');
  const at = (o) => C.merge([{ ...one, ...o }], null)[0];
  eq.deepEqual([at({}).posts, at({}).sitePosts, at({}).source], [660, 550, 'notice']);
  eq.deepEqual([at({ posts: 700 }).posts, at({ posts: 700 }).source], [700, 'site'], 'le site a changé après la relecture : son nombre est plus récent');
  eq.equal(at({ posts: null }).posts, 660);
  eq.equal(C.merge([one], null).length, 1, 'corriger sans rien ajouter');
  eq.equal(at({ publication: null }).publication, one.publication, 'sans elle, l’année serait fausse');

  // Un corps ou une région seulement ; une épreuve à venir retirée du site n'est pas rajoutée.
  eq.ok(C.merge([one], (r) => r.corps === 'Médical').every((r) => r.corps === 'Médical'));
  const contests = siteThen('concours');
  const gone = C.merge(contests.filter((r) => r.session <= '2026-12-26'));
  eq.ok(gone.every((r) => r.session <= '2026-12-26'), 'peut-être reportée ou annulée');

  // Rabat, 26/01/2025 : une fois, quelle que soit la façon dont le site l'affiche.
  const rabat = (list) => C.merge(list).filter((r) => r.session === '2025-01-26' && r.gradeKey === 'medecin1').map((r) => [r.region, r.posts].join(' '));
  const [[named], rest] = [true, false].map((v) => contests.filter((r) => (r.session === '2025-01-26' && r.gradeKey === 'medecin1') === v));
  const two = [named, { ...named, region: 'Région non précisée', origin: null }];
  for (const list of [two, [two[0]], [two[1]], []]) eq.deepEqual(rabat([...rest, ...list]), ['Rabat-Salé-Kénitra 30']);

  // Un grade écrit autrement reste la même épreuve ; pharmacien et dentiste, mêmes postes le même jour, restent deux épreuves.
  const nurse = (r) => /^infirmier/.test(r.gradeKey);
  const renamed = contests.map((r) => (nurse(r) ? { ...r, gradeKey: 'infirmier et technicien de sante 1er grade' } : r));
  eq.equal(C.merge(renamed).length, C.merge(contests).length);
  const typo = contests.map((r) => (nurse(r) ? { ...r, gradeKey: 'infirmiers techniciens sante' } : r));
  eq.equal(C.merge(typo).length, C.merge(contests).length);
  const july = (r) => r.session === '2026-07-19' && r.region === 'Souss-Massa';
  eq.equal(C.merge(contests.filter((r) => !(july(r) && r.gradeKey === 'dentiste1'))).filter((r) => july(r) && r.posts === 4).length, 2);
  eq.deepEqual(C.merge([]), []);
});

test('un autre corps se branche par ses données seulement', () => {
  const live = siteThen('concours');
  const nurse = live.find((r) => r.corps === 'Paramédical' && r.session === '2026-11-22' && r.region === "L'Oriental");
  const fact = { ...nurse, posts: 600, closing: '2026-11-15', invited: 900, admitted: null, announced: true, job: 'Infirmier' };
  eq.deepEqual([nurse.posts, C.merge([nurse], null, { facts: [] })[0].source], [594, 'site']);
  const [r] = C.merge([nurse], null, { facts: [fact] });
  eq.deepEqual([r.posts, r.sitePosts, r.source, r.processed], [600, 594, 'notice', false]);
  // Une épreuve que le site coupe en trois lignes : l'avis donne le total, il n'est compté qu'une fois.
  const split = siteThen('eap').filter((x) => x.session === '2025-12-14' && /principal/.test(x.gradeKey) && x.corps === 'Paramédical');
  eq.deepEqual(split.map((x) => x.posts).sort((a, b) => a - b), [16, 164, 1318]);
  const total = (posts) => C.merge(split, null, { facts: [{ ...split[0], posts, admitted: null }] }).map((x) => x.posts).reduce((a, b) => a + b, 0);
  eq.deepEqual([total(1498), total(1600)], [1498, 1600]);
});

test('infirmiers : postes par an des concours et des examens, chaque épreuve une fois', () => {
  const nurses = (rows) => rows.filter((r) => r.corps === 'Paramédical');
  const contests = C.merge(siteThen('concours'));
  const want = { 2022: 2971, 2023: 3241, 2024: 3056, 2025: 4225, 2026: 5361, 2027: 439 };
  eq.deepEqual(byYear(nurses(contests)), want);
  eq.deepEqual([nurses(contests).length, C.sources(nurses(contests)).notice.count], [88, 88]);
  eq.equal(new Set(nurses(contests).map((r) => r.fact)).size, 88, 'un avis par concours');
  // Convoqués et admis par année, additionnés dans findings/paramedical.md.
  const years = (k) => Object.keys(want).map((y) => C.tally(C.CONTESTS.filter((x) => x.corps === 'Paramédical' && x.session.startsWith(y)))[k]);
  eq.deepEqual(years('invited'), [3664, 4009, 5424, 17357, 23142, 2162]);
  eq.deepEqual(years('admitted'), [2355, 2507, 2712, 4155, 5337, null]);
  // Le même total partout : tuile, années, régions et niveau central.
  const rep = C.report(nurses(contests), '2026-12-27', contests);
  const central = nurses(contests).filter((r) => r.region === C.CENTRAL).reduce((n, r) => n + r.posts, 0);
  eq.deepEqual([rep.all.total, rep.regions.reduce((n, x) => n + x[1], 0) + central, [...rep.all.byYear.values()].reduce((n, x) => n + x.posts, 0)], [19293, 19293, 19293]);
  eq.equal(rep.grades.length, 1);
  eq.deepEqual(rep.years, [2023, 2024, 2025], 'les concours commencent en octobre 2022 : cette année-là n’est pas entière');
  // Le site ne montre plus qu'une page : le relevé rend les mêmes années.
  const few = C.merge(siteThen('concours').filter((r) => r.session >= '2026-06'));
  eq.deepEqual(byYear(nurses(few)), want);
  eq.deepEqual(C.report(nurses(few), '2026-12-27', few).years, rep.years);

  // Examens : année de publication. Une ligne du site, cinq métiers dans l'avis ; en décembre 2025, trois lignes du site pour un seul avis.
  const exams = nurses(C.merge(siteThen('eap')));
  eq.deepEqual(byYear(exams), { 2019: 589, 2020: 679, 2021: 679, 2022: 605, 2023: 1780, 2024: 1789, 2025: 1562, 2026: 1374 });
  eq.deepEqual([C.sources(exams).site.count, exams.filter((r) => r.added).length], [0, 0]);
  const dec = exams.filter((r) => r.session === '2025-12-14');
  eq.deepEqual([dec.length, new Set(dec.map((r) => r.fact)).size], [3, 1]);
  const { posts, invited, admitted, parts } = dec[0].fact;
  eq.deepEqual([posts, invited, admitted, parts.map((x) => `${x.job} ${x.posts}`)], [1498, 8693, 1498,
    ['Infirmier 909', 'Sage-femme 278', 'Technicien de santé 201', 'Rééducateur 78', 'Assistant médico-social 32']]);
  eq.equal(C.EXAMS.find((x) => x.session === '2026-12-20' && x.parts).admitted, null, 'résultat pas encore connu : jamais 0');
  const next = exams.find((r) => r.session === '2026-12-20');
  eq.deepEqual([C.lastResult(next).session, C.lastResult(next).admitted, C.closingOf(next).date], ['2025-12-14', 1498, '2026-12-15']);
});

test('concours d’octobre 2022 reportés : visibles, comptés une seule fois, en 2023', () => {
  const contests = C.merge(siteThen('concours'));
  const moved = contests.filter(C.postponed);
  eq.deepEqual([moved.length, new Set(moved.map((r) => r.region)).size, moved.reduce((n, r) => n + r.posts, 0)], [11, 4, 183]);
  eq.ok(moved.every((r) => r.corps === 'Médical'), 'les infirmiers du même jour, eux, ont eu lieu');
  // Chacun revient avec les mêmes postes, à la date écrite dans POSTPONED.
  for (const d of moved) eq.ok(contests.some((r) => r.session === C.POSTPONED.find((x) => x[0] === d.session && x[1] === d.region)[2] && r.region === d.region && r.gradeKey === d.gradeKey && r.posts === d.posts), `${d.region} ${d.gradeKey}`);
  const rep = C.report(medical(contests), '2026-12-27', contests);
  eq.deepEqual([rep.all.total, rep.all.byYear.get(2022).posts, rep.years[0]], [3844, 140, 2023], '2022 commence en octobre : comptée, mais hors de la moyenne');
  eq.ok(C.toCsv(moved, '2026-12-27').includes('Reporté à 2023, non compté ici'));
});

test('organisateur : la liste nationale mêle les régions et le ministère, l’adresse de l’avis les sépare', () => {
  const list = (dir) => C.setOrigins([{ kind: 'concours', region: 'Région non précisée', page: 'https://drh.sante.gov.ma/Pages/Concours_Ex_D_Medical_D.aspx', href: `https://drh.sante.gov.ma/Docs_Concours/M%C3%A9dical/2027/${dir}/avis.pdf` }], null)[0];
  eq.deepEqual([list('central').origin, list('central').region], ['central', C.CENTRAL]);
  eq.notEqual(list('rabat').origin, 'central');
});
