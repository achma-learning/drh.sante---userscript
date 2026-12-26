// ==UserScript==
// @name         DRH Santé – Assistant et statistiques
// @namespace    drh-concours-stats
// @version      3.6.0
// @description  Assistant pour les professionnels de santé sur le site de la DRH : ce qui est ouvert en ce moment pour votre métier, statistiques par rubrique, accès rapides et guide.
// @homepageURL  https://github.com/achma-learning/drh.sante---userscript
// @updateURL    https://raw.githubusercontent.com/achma-learning/drh.sante---userscript/main/drh-concours-stats.user.js
// @downloadURL  https://raw.githubusercontent.com/achma-learning/drh.sante---userscript/main/drh-concours-stats.user.js
// @match        *://drh.sante.gov.ma/*
// @exclude      *://drh.sante.gov.ma/_layouts/*
// @run-at       document-idle
// @noframes
// @grant        none
// ==/UserScript==

/* =====================================================================
 * 1. CORE : lecture et calcul. Aucune dépendance à l'interface.
 * ===================================================================== */
const Core = (() => {
  'use strict';

  // Le tableau du site n'affiche PAS la date limite de dépôt. Sans date connue (CLOSING), on estime l'urgence.
  // Écart « date limite → épreuve » sur les 260 concours du ministère publiés sur emploi-public.ma (relevé du 26/12/2026) :
  // de 2 à 38 jours, 9 en médiane. Sous 38 jours, le dépôt est donc peut-être déjà fermé.
  const GAP_MAX = 38;
  /**
   * Dates limites réelles des concours du ministère dont l'épreuve est à venir, copiées depuis emploi-public.ma.
   * Épreuve, grade (clé de `classify`), postes, date limite, fiche. Les trois premières doivent correspondre exactement :
   * si le ministère change le nombre de postes ou reporte l'épreuve, la ligne ne s'applique plus et l'estimation reprend.
   */
  const CLOSING_READ = '2026-12-26';
  const CLOSING = [
    ['2026-12-27', 'medecin1', 8, '2026-12-24'],
    ['2027-01-03', 'medecin1', 74, '2026-12-18'],
    ['2027-01-03', 'pharmacien1', 4, '2026-12-18'],
    ['2027-01-03', 'infirmier e et technicien de sante 1er grade', 439, '2026-12-18'],
    ['2027-01-03', 'pharmacien1', 10, '2026-12-30', '363392d6-d6e3-4c41-b234-b38d00313907'],
    ['2027-01-03', 'dentiste1', 6, '2026-12-30', '7048958b-c7fa-4330-8e74-475216893b8b'],
    ['2027-01-10', 'ingenieur d etat 1er grade', 20, '2026-12-28', '4fe77b06-0d8f-4386-a08a-63f0c7878849'],
    ['2027-01-10', 'medecin1', 8, '2027-01-04', 'e8ce98e1-ebd7-4f70-8265-26a04f2a1f83'],
    ['2027-01-10', 'dentiste1', 6, '2027-01-04', 'abbb4a24-0173-4e1c-802d-f41ae285c96d'],
    ['2027-01-10', 'pharmacien1', 4, '2027-01-04', 'dacacefb-c6ad-4cd9-ace0-551cb1c9143a'],
    ['2027-01-17', 'administrateur 2eme grade', 100, '2026-12-31', '452b86be-aaab-4f8d-aa06-cf054908b8ca'],
    ['2027-01-31', 'administrateur 3eme grade', 70, '2027-01-13', 'b69d525c-df85-47d0-b9fc-ed1f3e891f34'],
    ['2027-02-14', 'technicien 4eme grade', 120, '2027-01-28', '254a4ccc-b3d1-43d0-8b7d-a23d818766b2'],
    ['2027-02-14', 'adjoint technique 2eme grade', 160, '2027-01-28', '06f2df84-0753-47a3-95b9-4aa040df8c72'],
    ['2027-03-07', 'technicien 3eme grade', 120, '2027-02-19', '91221b77-0392-49e0-8e6c-b1ca9bb70b9e'],
    ['2027-03-28', 'technicien 4eme grade', 70, '2027-03-12', 'b174cced-d777-4d29-9597-fd23a4714360'],
  ];
  /**
   * Examens d'aptitude à venir, lus à l'œil dans l'avis scanné (circulaire 24965 du 17/12/2026), car le site ne donne ni date limite ni répartition.
   * Épreuve, grade, postes, date limite, puis postes par employeur dans l'ordre de `EAP_SHARES`. Leur somme doit donner les postes du site.
   */
  const EAP_SHARES = ['ministère', 'GST Rabat', 'GST Fès', 'GST Laâyoune', 'GST Souss-Massa', 'GST Casablanca'];
  const EAP_NOTICES = [
    ['2027-01-10', 'medecin-exceptionnel', 645, '2027-01-05', [350, 70, 80, 30, 50, 65]],
    ['2027-01-10', 'pharmacien-exceptionnel', 40, '2027-01-05', [15, 5, 5, 5, 5, 5]],
    ['2027-01-10', 'dentiste-exceptionnel', 60, '2027-01-05', [15, 15, 10, 5, 5, 10]],
    ['2027-01-10', 'medecin-hors', 580, '2027-01-05', [280, 80, 60, 20, 50, 90]],
    ['2027-01-10', 'pharmacien-hors', 55, '2027-01-05', [20, 10, 5, 5, 5, 10]],
    ['2027-01-10', 'dentiste-hors', 80, '2027-01-05', [25, 15, 10, 5, 10, 15]],
  ];
  /** Postes tels que le site les affiche, même quand `merge` a retenu ceux de l'avis. */
  const sitePosts = (r) => (r.sitePosts === undefined ? r.posts : r.sitePosts);
  const noticeOf = (r) => (r.kind === 'eap' && EAP_NOTICES.find((x) => x[0] === r.session && x[1] === r.gradeKey && x[2] === sitePosts(r))) || null;
  /** « ministère 350, GST Rabat 70… » : chacun concourt pour les postes de son employeur. '' si inconnu. */
  const sharesOf = (r) => (noticeOf(r)?.[4] || []).map((n, i) => `${EAP_SHARES[i]} ${n}`).join(', ');
  /** Dernier examen du même grade dont le résultat est connu, avant l'épreuve de `r`. */
  const lastResult = (r) => (r.kind === 'eap' && EXAMS.find((x) => x.gradeKey === r.gradeKey && x.session < r.session && x.admitted !== null)) || null;
  /** Admis et postes additionnés, seulement sur les examens dont le résultat est connu. */
  function admission(list) {
    const done = list.filter((x) => x.admitted !== null);
    const sum = (k) => done.reduce((n, x) => n + x[k], 0);
    return done.length ? { exams: done.length, admitted: sum('admitted'), posts: sum('posts'), share: Math.round((100 * sum('admitted')) / sum('posts')) } : null;
  }
  /**
   * Concours additionnés. Chaque rapport ne compte que les concours dont le chiffre est publié, avec les postes de ces seuls concours :
   * `perPost` = convoqués par poste, `admitted` sur `resultPosts`. null si aucun ne l'est. `partial` : il en manque.
   */
  function tally(list) {
    const sum = (l, k) => l.reduce((n, x) => n + x[k], 0);
    const [asked, done] = ['invited', 'admitted'].map((k) => list.filter((x) => x[k] !== null));
    return { count: list.length, posts: sum(list, 'posts'),
      invited: asked.length ? sum(asked, 'invited') : null, perPost: asked.length ? sum(asked, 'invited') / sum(asked, 'posts') : null, partialInvited: asked.length < list.length,
      admitted: done.length ? sum(done, 'admitted') : null, resultPosts: done.length ? sum(done, 'posts') : null, partialAdmitted: done.length < list.length };
  }
  /**
   * Date limite lue dans l'avis d'une épreuve passée. Pas pour une épreuve à venir : elle peut être reportée ou changer de postes,
   * et `noticeOf` et CLOSING exigent alors que les postes correspondent.
   */
  function pastClosing(r) {
    if (!r.session || r.session > SNAPSHOT.read) return null;
    if (r.kind === 'eap') return EXAMS.find((x) => x.session === r.session && x.gradeKey === r.gradeKey)?.closing || null;
    return (r.kind === 'concours' && CONTESTS.find((x) => x.session === r.session && x.region === r.region && x.gradeKey === r.gradeKey)?.closing) || null;
  }
  /** Date limite d'une annonce : celle du site s'il en donne une, sinon celle de l'avis ou d'emploi-public.ma. null si inconnue. */
  function closingOf(r) {
    if (r.deadline) return { date: r.deadline, href: null };
    const own = noticeOf(r);
    if (own) return { date: own[3], href: null };
    const past = pastClosing(r);
    if (past) return { date: past, href: null };
    const c = r.kind === 'concours' && CLOSING.find((x) => x[0] === r.session && x[1] === r.gradeKey && x[2] === sitePosts(r));
    return c ? { date: c[3], href: c[4] ? `https://www.emploi-public.ma/fr/concours/details/${c[4]}` : null, read: CLOSING_READ } : null;
  }
  // Mutations et appels : sans date de clôture affichée, un avis récent reste « à vérifier ».
  const RECENT = 30;
  const DAY = 86400000;

  const REGIONS = [
    ['Tanger-Tétouan-Al Hoceïma', /tanger|tetouan|hou?ceima/],
    ["L'Oriental", /\boriental\b|oujda/],
    ['Fès-Meknès', /\bfes\b|meknes|_fm$/],
    ['Rabat-Salé-Kénitra', /rabat|kenitra/],
    ['Béni Mellal-Khénifra', /beni.?mellal|khenifra|_bmk$/],
    ['Casablanca-Settat', /casablanca|settat/],
    ['Marrakech-Safi', /marrakech|\bsafi\b/],
    ['Drâa-Tafilalet', /draa|tafilalet|errachidia/],
    ['Souss-Massa', /souss|agadir/],
    ['Guelmim-Oued Noun', /guelmim|oued.?noun/],
    ['Laâyoune-Sakia El Hamra', /laayoune|sa[kg]u?ia/],
    ['Dakhla-Oued Ed-Dahab', /da(kh|hk)la|_doad$/], // « Dahkla » : faute relevée sur le site
  ];
  const NO_REGION = 'Région non précisée';
  const NO_CORPS = 'Corps non précisé';
  const CENTRAL = 'Administration centrale';

  const MONTHS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet',
    'aout', 'septembre', 'octobre', 'novembre', 'decembre'];

  /* ---------- texte ---------- */
  const clean = (s) => String(s ?? '')
    .replace(/[\u200b-\u200f\u2060\ufeff]/g, '') // SharePoint sème des caractères invisibles
    .replace(/\s+/g, ' ').trim();
  const norm = (s) => clean(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[’`]/g, "'").toLowerCase();

  const BLOCK = /^(BR|P|DIV|LI|UL|OL|TR|TD|TABLE|H[1-6])$/;
  function textOf(node) {
    // Espace seulement aux ruptures de bloc : SharePoint coupe parfois « 2<span>2</span>/09 ».
    let out = '';
    (function walk(n) {
      if (n.nodeType === 3) { out += n.nodeValue; return; }
      if (n.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(n.nodeName)) return;
      const block = BLOCK.test(n.nodeName);
      if (block) out += ' ';
      n.childNodes.forEach(walk);
      if (block) out += ' ';
    })(node);
    return clean(out);
  }

  /* ---------- valeurs ---------- */
  function isoDate(y, m, d) {
    const t = new Date(Date.UTC(y, m - 1, d));
    if (y < 2000 || y > 2100 || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
    return t.toISOString().slice(0, 10);
  }
  /** Dernière date valide du texte (« 14/07/2024 reporté au 21/07/2024 » → 21/07). */
  function parseDate(raw) {
    const s = norm(raw);
    const found = [];
    for (const m of s.matchAll(/(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{4})/g)) {
      found.push([m.index, isoDate(+m[3], +m[2], +m[1])]);
    }
    for (const m of s.matchAll(/(\d{4})-(\d{2})-(\d{2})/g)) {
      found.push([m.index, isoDate(+m[1], +m[2], +m[3])]);
    }
    for (const m of s.matchAll(/(\d{1,2})(?:er)?\s+([a-z]+)\s+(\d{4})/g)) {
      const i = MONTHS.indexOf(m[2]);
      if (i >= 0) found.push([m.index, isoDate(+m[3], i + 1, +m[1])]);
    }
    const ok = found.filter((f) => f[1]).sort((a, b) => a[0] - b[0]);
    return ok.length ? ok[ok.length - 1][1] : null;
  }
  /** « 07 » → 7 ; vide ou « - » → null (inconnu, ce n'est pas zéro). */
  function parsePosts(raw) {
    const s = clean(raw);
    if (/^\d{1,3}([ .]\d{3})+$/.test(s)) return +s.replace(/[ .]/g, '');
    // Postes répartis entre employeurs : « 50 10 TTA », « 04: Ministère… 01: GST-TTA » → on additionne.
    if (/\d\s*:|\b(tta|gst|amsd)\b|agence/i.test(s) && !/\bdont\b/i.test(s)) {
      const parts = s.match(/\d+/g) || [];
      if (parts.length > 1) return parts.reduce((t, x) => t + +x, 0);
    }
    const m = s.match(/\d+/);
    return m ? +m[0] : null;
  }

  function findRegion(raw) {
    const s = norm(raw);
    const hit = s && REGIONS.find(([, re]) => re.test(s));
    return hit ? hit[0] : null;
  }
  const decode = (u) => { try { return decodeURIComponent(u); } catch (_) { return u; } };
  const pageRegion = (url) => findRegion(decode(new URL(url).pathname).split('/').pop().replace(/\.aspx$/i, ''));

  const PROFS = [
    ['medecin', 'Médecin', /\bmede?cins?\b/],
    ['pharmacien', 'Pharmacien', /\bpharmaciens?\b/], // surtout pas « pharmacie » : préparateur ≠ pharmacien
    ['dentiste', 'Chirurgien-dentiste', /\bdentistes?\b/],
  ];
  const LEVELS = [
    ['1', '1er grade', /\b1er grade\b/],
    ['-exceptionnel', 'grade exceptionnel', /\bexceptionnel/],
    ['-hors', 'hors grade', /\bhors.grade\b/],
    ['-principal', 'grade principal', /\bprincipal/],
  ];
  /* >>> instantané : écrit par snapshot/embed.js, ne pas modifier à la main */
  const SNAPSHOT = {
    read: '2026-12-26',
    whole: ['eap|Médical', 'eap|Paramédical'],
    // Relu dans les avis, listes et résultats : épreuve, date limite, postes, convoqués, admis, région, « x » si le site ne l'annonçait pas.
    checked: [
      ['concours', 'Médical', 'Pharmacien', '1er grade', '2027-01-10 2027-01-04 4 - - 9 -, 2027-01-03 2026-12-30 10 - - 7 -, 2027-01-03 2026-12-18 4 18 - C -, 2026-12-20 2026-12-16 1 12 1 11 -, 2026-07-19 2026-07-15 4 17 4 8 -, 2026-07-12 2026-07-08 4 17 4 2 -, 2026-06-21 2026-06-19 4 28 4 4 -, 2026-04-05 2026-03-17 2 10 2 10 -, 2026-03-01 2026-02-23 2 11 2 7 x, 2026-01-18 2026-01-07 5 11 3 7 x, 2025-12-14 2025-12-05 4 17 4 9 -, 2025-10-19 2025-09-30 3 8 3 1 x, 2025-10-12 2025-10-09 2 11 2 2 -, 2025-10-12 2025-10-08 5 27 5 6 x, 2025-10-12 2025-09-29 10 18 10 8 x, 2025-10-05 2025-09-16 3 12 2 10 -, 2025-07-27 2025-07-22 10 10 5 7 x, 2025-06-15 2025-06-10 4 21 4 4 -, 2025-05-11 2025-05-06 2 4 1 1 -, 2025-04-20 2025-04-16 1 12 1 2 -, 2025-04-20 2025-04-14 2 4 2 11 -, 2025-04-13 2025-03-28 4 5 2 9 -, 2025-02-16 2025-02-12 1 4 0 11 -, 2025-02-02 2025-01-21 3 9 1 1 -, 2024-11-24 2024-11-15 6 33 6 0 -, 2024-11-03 2024-11-01 2 16 2 2 -, 2024-10-20 2024-10-11 1 3 1 11 -, 2023-05-07 2023-04-28 30 76 30 C -'],
      ['concours', 'Médical', 'Médecin', '1er grade', '2027-01-10 2027-01-04 8 - - 9 -, 2027-01-03 2026-12-18 74 115 - C -, 2026-12-27 2026-12-24 8 18 - 4 -, 2026-12-20 2026-12-16 4 7 1 11 -, 2026-12-13 2026-12-10 10 16 4 7 -, 2026-07-26 2026-07-23 10 47 10 6 -, 2026-07-26 2026-07-21 30 22 5 7 -, 2026-07-19 2026-07-15 22 26 8 8 -, 2026-07-12 2026-07-08 24 65 24 2 -, 2026-06-21 2026-06-19 24 37 24 4 -, 2026-06-21 2026-06-17 5 21 2 6 -, 2026-05-24 2026-05-21 60 38 24 1 -, 2026-04-12 2026-04-10 39 51 24 6 -, 2026-04-05 2026-03-17 5 9 4 10 -, 2026-03-15 2026-03-09 76 43 22 1 -, 2026-03-08 2026-03-05 6 0 - 11 -, 2026-03-01 2026-02-23 41 18 3 7 -, 2026-02-22 2026-02-16 38 86 38 3 -, 2026-01-18 2026-01-16 20 24 13 2 -, 2026-01-18 2026-01-09 91 32 23 1 -, 2026-01-18 2026-01-07 43 12 2 7 -, 2025-12-14 2025-12-05 2 10 2 9 -, 2025-11-16 2025-11-10 65 105 65 5 -, 2025-11-16 2025-11-05 30 20 6 4 -, 2025-10-26 2025-10-17 43 92 43 3 -, 2025-10-19 2025-09-30 30 8 3 1 x, 2025-10-12 2025-10-09 25 24 11 2 -, 2025-10-12 2025-10-08 30 47 27 6 -, 2025-10-12 2025-10-06 45 6 4 7 -, 2025-10-12 2025-09-29 40 13 5 8 -, 2025-10-05 2025-10-03 28 12 6 4 -, 2025-10-05 2025-09-16 10 9 1 10 -, 2025-07-27 2025-07-22 45 8 1 7 -, 2025-06-15 2025-06-10 30 33 13 4 -, 2025-06-15 2025-06-10 21 2 0 7 -, 2025-05-11 2025-05-06 23 38 23 1 -, 2025-05-11 2025-05-05 24 12 3 7 -, 2025-04-20 2025-04-16 26 63 26 2 -, 2025-04-20 2025-04-14 4 7 2 11 -, 2025-04-13 2025-04-11 20 34 20 6 -, 2025-04-13 2025-04-07 31 26 8 8 -, 2025-04-13 2025-04-04 36 86 36 0 -, 2025-04-13 2025-03-28 10 10 1 9 -, 2025-02-23 2025-02-20 8 64 8 6 -, 2025-02-16 2025-02-12 4 12 4 11 -, 2025-02-16 2025-02-07 55 142 55 5 -, 2025-02-09 2025-01-31 8 9 1 10 -, 2025-02-02 2025-01-24 26 16 5 7 -, 2025-02-02 2025-01-21 38 55 34 1 -, 2025-01-26 2024-09-20 30 89 30 3 -, 2025-01-05 2024-12-30 37 16 6 8 -, 2024-11-24 2024-11-15 45 45 20 0 -, 2024-11-03 2024-11-01 30 - - 2 x, 2024-10-20 2024-10-11 4 5 1 11 -, 2024-04-21 2024-04-15 6 5 2 11 -'],
      ['concours', 'Médical', 'Chirurgien-dentiste', '1er grade', '2027-01-10 2027-01-04 6 - - 9 -, 2027-01-03 2026-12-30 6 - - 7 -, 2026-07-19 2026-07-15 4 58 4 8 -, 2026-07-12 2026-07-08 2 46 2 2 -, 2026-06-21 2026-06-19 2 58 2 4 -, 2026-04-05 2026-03-17 3 51 3 10 -, 2026-03-01 2026-02-23 3 35 3 7 x, 2026-01-18 2026-01-07 1 28 1 7 x, 2025-12-14 2025-12-05 2 29 2 9 -, 2025-10-19 2025-10-06 10 120 10 C -, 2025-10-19 2025-09-30 3 44 3 1 -, 2025-10-12 2025-10-09 2 36 2 2 -, 2025-10-12 2025-10-08 3 63 3 6 -, 2025-10-12 2025-09-29 10 72 10 8 x, 2025-07-27 2025-07-22 7 36 7 7 x, 2025-06-15 2025-06-10 6 60 6 4 -, 2025-04-20 2025-04-16 1 28 1 2 -, 2025-04-20 2025-04-14 4 23 4 11 -, 2025-04-13 2025-03-28 4 25 4 9 -, 2025-02-02 2025-01-21 3 20 3 1 -, 2024-11-24 2024-11-15 5 79 5 0 -, 2024-11-03 2024-11-01 2 49 2 2 -, 2024-10-20 2024-10-11 1 17 1 11 -'],
      ['eap', 'Médical', 'Chirurgien-dentiste', 'grade exceptionnel', '2027-01-10 2027-01-05 60 - - - -, 2025-10-12 2025-10-06 40 19 19 - -, 2024-10-27 2024-10-18 17 9 9 - -, 2023-10-22 2023-10-13 25 17 17 - -, 2022-12-04 2022-11-29 44 31 31 - -, 2021-12-26 2021-12-20 6 2 2 - -, 2020-12-27 2020-12-23 53 - 47 - -'],
      ['eap', 'Médical', 'Chirurgien-dentiste', 'grade principal', '2026-12-20 2026-12-15 51 24 - - -, 2025-12-21 2025-12-16 60 45 44 - -, 2024-12-29 2024-12-23 20 12 11 - -, 2023-10-22 2023-10-13 22 19 18 - -, 2022-12-04 2022-11-29 31 26 26 - -, 2021-12-26 2021-12-20 15 9 9 - -, 2020-12-27 2020-12-23 38 - 33 - -'],
      ['eap', 'Médical', 'Chirurgien-dentiste', 'hors grade', '2027-01-10 2027-01-05 80 - - - -, 2025-10-12 2025-10-06 55 42 42 - -, 2024-10-27 2024-10-18 11 5 3 - -, 2023-01-22 2023-01-17 97 82 81 - -, 2021-12-26 2021-12-20 35 22 22 - -, 2020-12-27 2020-12-23 23 - 19 - -'],
      ['eap', 'Médical', 'Médecin', 'grade exceptionnel', '2027-01-10 2027-01-05 645 - - - -, 2025-10-12 2025-10-06 462 367 352 - -, 2024-10-27 2024-10-18 261 190 180 - -, 2023-10-22 2023-10-13 220 192 191 - -, 2022-12-04 2022-11-29 642 501 498 - -, 2021-12-26 2021-12-20 120 30 26 - -, 2020-12-27 2020-12-23 1200 - 976 - -'],
      ['eap', 'Médical', 'Médecin', 'grade principal', '2026-12-20 2026-12-15 660 465 - - -, 2025-12-21 2025-12-16 750 610 594 - -, 2024-12-29 2024-12-23 600 505 402 - -, 2023-10-22 2023-10-13 642 544 551 - -, 2022-12-04 2022-11-29 341 312 309 - -, 2021-12-26 2021-12-20 425 371 362 - -, 2020-12-27 2020-12-23 540 - 482 - -'],
      ['eap', 'Médical', 'Médecin', 'hors grade', '2027-01-10 2027-01-05 580 - - - -, 2025-10-12 2025-10-06 748 642 631 - -, 2024-10-27 2024-10-18 30 18 15 - -, 2023-01-22 2023-01-17 816 679 673 - -, 2021-12-26 2021-12-20 410 321 320 - -, 2020-12-27 2020-12-23 380 - 312 - -'],
      ['eap', 'Médical', 'Pharmacien', 'grade exceptionnel', '2027-01-10 2027-01-05 40 - - - -, 2025-10-12 2025-10-06 17 10 10 - -, 2024-10-27 2024-10-18 11 5 5 - -, 2023-10-22 2023-10-13 20 14 14 - -, 2022-12-04 2022-11-29 27 19 19 - -, 2021-12-26 2021-12-20 7 1 1 - -, 2020-12-27 2020-12-23 49 - 40 - -'],
      ['eap', 'Médical', 'Pharmacien', 'grade principal', '2026-12-20 2026-12-15 55 35 - - -, 2025-12-21 2025-12-16 45 25 26 - -, 2024-12-29 2024-12-23 16 9 9 - -, 2023-10-22 2023-10-13 26 17 16 - -, 2022-12-04 2022-11-29 18 14 14 - -, 2021-12-26 2021-12-20 12 7 7 - -, 2020-12-27 2020-12-23 17 - 13 - -'],
      ['eap', 'Médical', 'Pharmacien', 'hors grade', '2027-01-10 2027-01-05 55 - - - -, 2025-10-12 2025-10-06 42 37 35 - -, 2024-10-27 2024-10-18 26 7 3 - -, 2023-01-22 2023-01-17 153 134 135 - -, 2021-12-26 2021-12-20 24 16 16 - -, 2020-12-27 2020-12-23 13 - 8 - -'],
    ],
    // Affiché par le site ce jour-là : épreuve, publication, postes, région.
    shown: [
      ['concours', 'Administratif et technique', 'Technicien 4e grade', '2027-03-28 2026-12-22 70 C, 2027-02-14 2026-11-24 120 C, 2026-07-19 2026-06-29 20 C, 2026-07-05 2026-06-01 100 C, 2026-06-21 2026-05-20 200 C, 2026-03-15 2026-02-13 30 3, 2026-02-15 2026-01-22 35 2, 2026-02-01 2025-12-29 36 1, 2026-01-25 2025-12-23 1 7, 2026-01-18 2025-12-27 30 5, 2025-11-30 2025-10-01 30 7, 2025-11-16 2025-10-29 5 1, 2025-10-26 2025-10-06 5 4, 2025-10-26 2025-09-29 5 2, 2025-10-26 2025-09-26 15 1, 2025-09-07 2025-07-29 10 6, 2025-09-07 2025-07-24 6 9, 2025-09-07 2025-07-24 10 3, 2025-09-07 2025-07-23 5 1, 2025-09-07 2025-07-23 15 7, 2025-09-07 2025-07-23 10 8, 2025-09-07 2025-07-23 10 4, 2025-07-20 2025-06-23 45 N, 2025-02-16 2025-01-24 8 3, 2025-02-16 2025-01-23 8 8, 2025-02-16 2025-01-23 5 6, 2025-02-16 2025-01-22 5 4, 2025-02-16 2025-01-21 5 2, 2025-02-16 2025-01-20 22 0, 2025-02-16 2025-01-17 5 9, 2025-02-16 2025-01-17 5 7, 2025-02-16 2025-01-17 20 1, 2023-01-22 2022-12-14 4 11'],
      ['concours', 'Administratif et technique', 'Technicien 3e grade', '2027-03-07 2026-11-26 120 C, 2026-07-19 2026-06-29 60 C, 2026-01-25 2025-12-23 6 7, 2025-11-30 2025-10-01 20 7, 2025-10-26 2025-10-06 5 4, 2025-10-26 2025-09-30 15 2, 2025-10-26 2025-09-26 15 1, 2025-09-14 2025-06-26 100 N, 2024-02-25 2024-02-01 8 11, 2023-01-22 2022-12-14 10 11'],
      ['concours', 'Administratif et technique', 'Adjoint Technique 2e grade', '2027-02-14 2026-11-24 160 C, 2026-06-21 2026-05-26 400 N, 2026-05-10 2026-04-08 15 7, 2026-03-29 2026-03-06 10 1, 2026-03-15 2026-02-19 7 1, 2026-03-08 2026-02-12 45 3, 2026-02-15 2026-01-22 42 2, 2026-01-18 2025-12-30 20 1, 2026-01-18 2025-12-02 20 7, 2025-11-16 2025-10-17 15 4, 2025-10-26 2025-10-06 7 4, 2025-09-21 2025-08-25 50 N, 2025-09-07 2025-07-29 25 6, 2025-09-07 2025-07-24 50 5, 2025-09-07 2025-07-24 30 3, 2025-09-07 2025-07-24 20 9, 2025-09-07 2025-07-24 20 2, 2025-09-07 2025-07-24 18 11, 2025-09-07 2025-07-23 50 7, 2025-09-07 2025-07-23 40 8, 2025-09-07 2025-07-23 20 4, 2025-09-07 2025-07-23 12 10, 2025-09-07 2025-07-23 10 1, 2025-07-27 2025-06-23 35 N, 2025-02-16 2025-01-24 40 3, 2025-02-16 2025-01-23 60 5, 2025-02-16 2025-01-23 40 8, 2025-02-16 2025-01-23 30 6, 2025-02-16 2025-01-22 30 4, 2025-02-16 2025-01-21 15 2, 2025-02-16 2025-01-20 6 11, 2025-02-16 2025-01-20 30 0, 2025-02-16 2025-01-17 25 1, 2025-02-16 2025-01-17 20 9, 2024-02-25 2024-02-01 2 11'],
      ['concours', 'Administratif et technique', 'Administrateur 3e grade', '2027-01-31 2026-11-24 70 C, 2025-12-07 2025-06-26 10 N'],
      ['concours', 'Administratif et technique', 'Administrateur 2e grade', '2027-01-17 2026-11-24 100 C, 2026-07-05 2026-06-01 60 C, 2025-10-26 2025-10-06 4 4, 2025-10-26 2025-09-26 25 7, 2025-09-28 2025-06-26 100 N'],
      ['concours', 'Médical', 'Chirurgien-dentiste 1er grade', '2027-01-10 2026-12-14 6 9, 2027-01-03 2026-12-11 6 7, 2026-07-19 2026-06-30 4 8, 2026-07-12 2026-06-19 2 2, 2026-06-21 2026-06-04 2 4, 2026-04-05 2026-03-02 3 10, 2025-12-14 2025-11-07 2 9, 2025-10-19 2025-09-16 10 C, 2025-10-19 2025-09-04 3 1, 2025-10-12 2025-09-19 2 2, 2025-10-12 2025-09-17 3 6, 2025-06-15 2025-05-20 6 4, 2025-04-20 2025-03-28 1 2, 2025-04-20 2025-03-19 4 11, 2025-04-13 2025-03-04 4 9, 2025-02-02 2025-01-06 3 1, 2024-11-24 2024-10-17 5 0, 2024-11-03 2024-10-17 2 2, 2024-10-20 2024-09-18 1 11'],
      ['concours', 'Médical', 'Médecin 1er grade', '2027-01-10 2026-12-14 8 9, 2027-01-03 2026-11-26 74 C, 2026-12-27 2026-12-09 8 4, 2026-12-20 2026-11-27 4 11, 2026-12-13 2026-11-24 10 7, 2026-07-26 2026-07-09 10 6, 2026-07-26 2026-07-02 30 7, 2026-07-19 2026-06-30 22 8, 2026-07-12 2026-06-19 24 2, 2026-06-21 2026-06-04 24 4, 2026-06-21 2026-06-01 5 6, 2026-05-24 2026-05-06 60 1, 2026-04-12 2026-03-26 39 6, 2026-04-05 2026-03-02 5 10, 2026-03-15 2026-02-19 76 1, 2026-03-08 2026-02-17 6 11, 2026-03-01 2026-02-04 41 7, 2026-02-22 2026-02-02 38 3, 2026-01-18 2026-01-01 20 2, 2026-01-18 2025-12-24 91 1, 2026-01-18 2025-12-10 43 7, 2025-12-14 2025-11-07 2 9, 2025-11-16 2025-10-24 65 5, 2025-11-16 2025-10-17 30 4, 2025-10-26 2025-09-29 43 3, 2025-10-12 2025-09-19 25 2, 2025-10-12 2025-09-17 45 7, 2025-10-12 2025-09-17 30 6, 2025-10-12 2025-09-09 40 8, 2025-10-05 2025-09-19 28 4, 2025-10-05 2025-08-29 10 10, 2025-07-27 2025-07-04 45 7, 2025-06-15 2025-05-22 21 7, 2025-06-15 2025-05-20 30 4, 2025-05-11 2025-04-21 23 1, 2025-05-11 2025-04-15 24 7, 2025-04-20 2025-03-28 26 2, 2025-04-20 2025-03-19 4 11, 2025-04-13 2025-03-27 20 6, 2025-04-13 2025-03-20 31 8, 2025-04-13 2025-03-19 36 0, 2025-04-13 2025-03-04 10 9, 2025-02-23 2025-02-03 8 6, 2025-02-16 2025-01-24 4 11, 2025-02-16 2025-01-23 55 5, 2025-02-09 2025-01-13 8 10, 2025-02-02 2025-01-06 38 1, 2025-02-02 2024-12-26 26 7, 2025-01-26 2024-08-23 30 N, 2025-01-26 2024-08-23 - 3, 2025-01-05 2024-12-13 37 8, 2024-11-24 2024-10-17 45 0, 2024-10-20 2024-09-18 4 11, 2024-04-21 2024-03-19 6 11'],
      ['concours', 'Médical', 'Pharmacien 1er grade', '2027-01-10 2026-12-14 4 9, 2027-01-03 2026-12-11 10 7, 2027-01-03 2026-11-26 4 C, 2026-12-20 2026-11-27 1 11, 2026-07-19 2026-06-30 4 8, 2026-07-12 2026-06-19 4 2, 2026-06-21 2026-06-04 4 4, 2026-04-05 2026-03-02 2 10, 2025-12-14 2025-11-07 4 9, 2025-10-12 2025-09-19 2 2, 2025-10-05 2025-08-29 3 10, 2025-06-15 2025-05-20 4 4, 2025-05-11 2025-04-21 2 1, 2025-04-20 2025-03-28 1 2, 2025-04-20 2025-03-19 2 11, 2025-04-13 2025-03-04 4 9, 2025-02-16 2025-01-24 1 11, 2025-02-02 2025-01-06 3 1, 2024-11-24 2024-10-17 6 0, 2024-11-03 2024-10-17 2 2, 2024-10-20 2024-09-18 1 11, 2023-05-07 2023-04-13 30 C'],
      ['concours', 'Administratif et technique', "Ingenieur d'etat 1er grade", '2027-01-10 2026-11-24 20 C, 2025-10-19 2025-09-29 2 1, 2025-07-27 2025-06-23 10 N, 2024-02-25 2024-02-01 2 11'],
      ['concours', 'Paramédical', 'Infirmier(e) et Technicien de Santé 1er grade', '2027-01-03 2026-12-01 439 C, 2026-11-22 2026-11-04 594 1, 2026-11-22 2026-11-04 550 4, 2026-11-22 2026-11-04 500 6, 2026-11-22 2026-11-04 50 11, 2026-11-22 2026-11-04 300 9, 2026-11-22 2026-11-04 100 7, 2026-07-12 2026-06-16 390 2, 2026-07-12 2026-06-16 300 5, 2026-06-28 2026-05-26 400 8, 2026-06-28 2026-05-26 400 10, 2026-06-28 2026-05-26 230 3, 2026-06-28 2026-05-25 147 11, 2026-06-28 2026-05-22 600 7, 2026-01-18 2025-12-08 800 C, 2025-11-30 2025-11-05 190 1, 2025-11-23 2025-11-05 100 2, 2025-11-23 2025-10-31 34 4, 2025-10-05 2025-09-03 504 4, 2025-10-05 2025-09-02 410 7, 2025-10-05 2025-09-01 108 11, 2025-10-05 2025-08-29 190 3, 2025-10-05 2025-08-28 160 10, 2025-10-05 2025-08-25 282 2, 2025-10-05 2025-08-12 424 6, 2025-10-05 2025-08-11 320 8, 2025-10-05 2025-08-11 267 5, 2025-10-05 2025-08-11 166 9, 2025-10-05 2025-08-07 311 1, 2025-09-14 2025-08-09 382 0, 2025-07-27 2025-07-03 60 7, 2025-07-06 2025-06-11 87 4, 2025-04-20 2025-03-25 30 7, 2025-04-06 2025-03-06 200 8, 2024-10-20 2024-09-18 68 11, 2024-10-20 2024-07-26 254 8, 2024-09-22 2024-08-17 160 3, 2024-09-22 2024-08-02 180 5, 2024-09-22 2024-07-29 348 4, 2024-09-22 2024-07-29 157 9, 2024-09-22 2024-07-26 266 2, 2024-09-22 2024-07-26 194 1, 2024-09-22 2024-07-24 92 10, 2024-09-22 2024-07-24 332 0, 2024-09-22 2024-07-23 380 6, 2024-09-15 2024-07-23 330 7, 2024-08-25 2024-07-16 20 7, 2024-07-14 2024-06-14 108 1, 2024-04-21 2024-03-19 17 11, 2024-02-18 2024-01-27 150 7, 2023-11-26 2023-11-03 248 2, 2023-11-26 2023-11-03 120 3, 2023-11-26 2023-11-01 281 8, 2023-11-26 2023-10-31 298 1, 2023-11-26 2023-10-27 110 5, 2023-11-26 2023-10-26 398 6, 2023-11-26 2023-10-26 283 0, 2023-11-12 2023-10-13 25 7, 2023-10-08 2023-09-18 61 11, 2023-10-08 2023-09-14 78 10, 2023-10-01 2023-09-14 300 4, 2023-10-01 2023-09-12 130 9, 2023-09-03 2023-08-09 367 7, 2023-07-29 2023-07-11 54 1, 2023-06-11 2023-05-24 32 4, 2023-05-14 2023-04-06 40 4, 2023-05-07 2023-04-17 20 9, 2023-05-07 2023-04-12 115 3, 2023-04-20 2023-04-04 67 7, 2023-04-16 2023-03-23 6 11, 2023-04-02 2023-02-24 40 9, 2023-03-19 2023-02-20 25 10, 2023-03-19 2023-02-20 18 C, 2023-03-12 2023-02-21 100 4, 2023-03-12 2023-02-18 25 7, 2022-11-27 2022-10-21 250 7, 2022-10-02 2022-09-08 303 4, 2022-10-02 2022-09-08 218 5, 2022-10-02 2022-09-08 195 3, 2022-10-02 2022-09-07 39 11, 2022-10-02 2022-09-07 265 2, 2022-10-02 2022-09-06 268 7, 2022-10-02 2022-09-06 252 8, 2022-10-02 2022-09-05 99 9, 2022-10-02 2022-09-05 73 10, 2022-10-02 2022-09-05 333 0, 2022-10-02 2022-09-05 225 1, 2022-10-02 2022-09-02 451 6'],
      ['concours', 'Administratif et technique', 'Professeurs Assistants', '2025-11-14 2025-09-09 200 N'],
      ['concours', 'Administratif et technique', 'Architecte 1er grade', '2025-10-12 2025-09-11 2 7, 2024-02-25 2024-02-01 1 11, 2023-04-16 2023-03-23 1 11, 2023-01-22 2022-12-14 1 11'],
      ['concours', 'Administratif et technique', 'Adjoint Technique 3e grade', '2023-01-22 2022-12-14 4 11, 2023-01-22 2022-12-14 15 11'],
      ['eap', 'Médical', 'Chirurgien-dentiste grade exceptionnel', '2027-01-10 2026-12-18 60 -, 2025-10-12 2025-09-22 40 -, 2024-10-27 2024-10-02 17 -, 2023-10-22 2023-09-20 25 -, 2022-12-04 2022-11-14 44 -, 2021-12-26 2021-12-02 6 -, 2020-12-27 2020-12-07 53 -'],
      ['eap', 'Médical', 'Chirurgien-dentiste hors grade', '2027-01-10 2026-12-18 80 -, 2025-10-12 2025-09-22 55 -, 2024-10-27 2024-10-02 11 -, 2023-01-22 2022-12-30 97 -, 2021-12-26 2021-12-02 35 -, 2020-12-27 2020-12-07 23 -'],
      ['eap', 'Médical', 'Médecin grade exceptionnel', '2027-01-10 2026-12-18 645 -, 2025-10-12 2025-09-22 462 -, 2024-10-27 2024-10-02 261 -, 2023-10-22 2023-09-20 220 -, 2022-12-04 2022-11-14 642 -, 2021-12-26 2021-12-02 120 -, 2020-12-27 2020-12-07 1200 -'],
      ['eap', 'Médical', 'Médecin hors grade', '2027-01-10 2026-12-18 580 -, 2025-10-12 2025-09-22 748 -, 2024-10-27 2024-10-02 30 -, 2023-01-22 2022-12-30 816 -, 2021-12-26 2021-12-02 410 -, 2020-12-27 2020-12-07 380 -'],
      ['eap', 'Médical', 'Pharmacien grade exceptionnel', '2027-01-10 2026-12-18 40 -, 2025-10-12 2025-09-22 17 -, 2024-10-27 2024-10-02 11 -, 2023-10-22 2023-09-20 20 -, 2022-12-04 2022-11-14 27 -, 2021-12-26 2021-12-02 7 -, 2020-12-27 2020-12-07 49 -'],
      ['eap', 'Médical', 'Pharmacien hors grade', '2027-01-10 2026-12-18 55 -, 2025-10-12 2025-09-22 42 -, 2024-10-27 2024-10-02 26 -, 2023-01-22 2022-12-30 153 -, 2021-12-26 2021-12-02 24 -, 2020-12-27 2020-12-07 13 -'],
      ['eap', 'Administratif et technique', 'Adjoint administratif 1er grade', '2026-12-27 2026-12-04 6 -, 2025-11-02 2025-10-14 7 -, 2025-11-02 2025-10-14 1 -, 2024-12-15 2024-11-19 12 -'],
      ['eap', 'Administratif et technique', 'Adjoint administratif grade principal', '2026-12-27 2026-12-04 1 -, 2025-11-02 2025-10-14 1 -'],
      ['eap', 'Administratif et technique', 'Adjoint technique 1er grade', '2026-12-27 2026-12-04 76 -, 2025-11-02 2025-10-14 95 -, 2025-11-02 2025-10-14 2 -, 2024-12-15 2024-11-19 154 -'],
      ['eap', 'Administratif et technique', 'Adjoint technique principal', '2026-12-27 2026-12-04 4 -, 2025-11-02 2025-10-14 4 -, 2024-12-15 2024-11-19 5 -'],
      ['eap', 'Administratif et technique', 'Administrateur 2e grade', '2026-12-27 2026-12-04 4 -, 2025-11-02 2025-10-14 2 -'],
      ['eap', 'Paramédical', 'Infirmier auxiliaire de 1er grade', '2026-12-27 2026-12-04 5 -, 2025-12-28 2025-12-09 5 -, 2024-12-01 2024-11-04 8 -, 2023-11-12 2023-10-18 15 -, 2022-11-20 2022-10-27 18 -, 2021-11-28 2021-11-04 20 -, 2020-12-06 2020-11-13 24 -, 2019-12-08 2019-11-15 31 -'],
      ['eap', 'Paramédical', 'Infirmier auxiliaire de grade principal', '2026-12-27 2026-12-04 21 -, 2025-12-28 2025-12-09 35 -, 2024-12-01 2024-11-04 52 -, 2023-11-12 2023-10-18 94 -, 2022-11-20 2022-10-27 118 -, 2021-11-28 2021-11-04 115 -, 2020-12-06 2020-11-13 115 -, 2019-12-08 2019-11-15 113 -'],
      ['eap', 'Paramédical', 'Infirmier auxiliaire grade exceptionnel', '2026-12-27 2026-12-04 47 -, 2025-12-28 2025-12-09 24 -, 2024-12-01 2024-11-04 25 -, 2023-11-12 2023-10-18 45 -, 2022-11-20 2022-10-27 47 -, 2021-11-28 2021-11-04 41 -, 2020-12-06 2020-11-13 37 -, 2019-12-08 2019-11-15 41 -'],
      ['eap', 'Administratif et technique', 'Rédacteur 1er grade', '2026-12-27 2026-12-04 2 -, 2025-11-02 2025-10-14 1 -'],
      ['eap', 'Administratif et technique', 'Rédacteur 2e grade', '2026-12-27 2026-12-04 1 -, 2025-11-02 2025-10-14 1 -'],
      ['eap', 'Administratif et technique', 'Technicien 1er grade', '2026-12-27 2026-12-04 38 -, 2025-12-21 2025-12-02 37 -'],
      ['eap', 'Administratif et technique', 'Technicien 2e grade', '2026-12-27 2026-12-04 51 -, 2025-12-21 2025-12-02 51 -'],
      ['eap', 'Administratif et technique', 'Technicien 3e grade', '2026-12-27 2026-12-04 24 -, 2025-12-21 2025-12-02 24 -'],
      ['eap', 'Administratif et technique', 'Architecte grade principal', '2026-12-27 2026-12-02 25 -'],
      ['eap', 'Administratif et technique', "Ingénieur d'etat grade principal", '2026-12-27 2026-12-02 30 -, 2025-12-28 2025-12-09 40 -'],
      ['eap', 'Médical', 'Chirurgien-dentiste grade principal', '2026-12-20 2026-11-26 20 -, 2025-12-21 2025-12-02 60 -, 2024-12-29 2024-12-05 20 -, 2023-10-22 2023-09-20 22 -, 2022-12-04 2022-11-14 31 -, 2021-12-26 2021-12-02 15 -, 2020-12-27 2020-12-07 38 -'],
      ['eap', 'Paramédical', 'Infirmier(e) et technicien(e) de santé grade principal', '2026-12-20 2026-11-26 1301 -, 2025-12-14 2025-11-21 164 -, 2025-12-14 2025-11-21 16 -, 2025-12-14 2025-11-21 1318 -, 2024-12-22 2024-11-26 1704 -, 2023-12-31 2023-12-06 1625 -, 2022-11-13 2022-10-19 421 -, 2021-12-12 2021-11-19 501 -, 2020-12-27 2020-12-07 500 -, 2019-12-29 2019-12-09 397 -'],
      ['eap', 'Médical', 'Médecin grade principal', '2026-12-20 2026-11-26 550 -, 2025-12-21 2025-12-02 750 -, 2024-12-29 2024-12-05 600 -, 2023-10-22 2023-09-20 642 -, 2022-12-04 2022-11-14 341 -, 2021-12-26 2021-12-02 425 -, 2020-12-27 2020-12-07 540 -'],
      ['eap', 'Médical', 'Pharmacien grade principal', '2026-12-20 2026-11-26 30 -, 2025-12-21 2025-12-02 45 -, 2024-12-29 2024-12-05 16 -, 2023-10-22 2023-09-20 26 -, 2022-12-04 2022-11-14 18 -, 2021-12-26 2021-12-02 12 -, 2020-12-27 2020-12-07 17 -'],
      ['eap', 'Paramédical', 'Infirmier auxiliare de deuxieme grade', '2023-11-12 2023-10-18 1 -, 2022-11-20 2022-10-27 1 -, 2021-11-28 2021-11-04 1 -, 2020-12-06 2020-11-13 1 -, 2019-12-08 2019-11-15 2 -'],
      ['eap', 'Paramédical', 'Infirmier(e) et technicien(e) de santé 1er grade', '2021-12-12 2021-11-19 1 -, 2020-12-27 2020-12-07 2 -, 2019-12-29 2019-12-09 5 -'],
    ],
  };
  /* <<< instantané */
  /** Lignes d'une table de l'instantané. « - » = inconnu, donc null, jamais 0. */
  const records = (table, fields) => table.flatMap((x) => x[x.length - 1].split(', ').map((line) => {
    const cells = line.split(' ').map((v) => (v === '-' ? null : v));
    const r = Object.fromEntries(fields.map((f, i) => [f, /^(posts|invited|admitted)$/.test(f) && cells[i] !== null ? +cells[i] : cells[i]]));
    const [kind, corps] = x;
    const region = kind === 'eap' ? corps : { C: CENTRAL, N: NO_REGION }[r.place] || REGIONS[r.place][0];
    const { key, label } = classify(x.slice(2, -1).join(' '));
    return { ...r, kind, corps, region, origin: kind !== 'concours' || r.place === 'N' ? null : r.place === 'C' ? 'central' : 'regional', title: '', gradeKey: key, gradeLabel: label, job: x[2] };
  }));
  /** Chiffres relus dans les avis, la plus récente épreuve d'abord. */
  const FACTS = records(SNAPSHOT.checked, ['session', 'closing', 'posts', 'invited', 'admitted', 'place', 'hidden']).map(({ hidden, ...r }) => ({ ...r, announced: !hidden }))
    .sort((a, b) => b.session.localeCompare(a.session));
  const [EXAMS, CONTESTS] = ['eap', 'concours'].map((k) => FACTS.filter((x) => x.kind === k));
  /** Ce que le site affichait le jour de l'instantané. */
  const SHOWN = records(SNAPSHOT.shown, ['session', 'publication', 'posts', 'place']);
  /** Regroupe les variantes d'écriture d'un même grade. */
  function classify(rawGrade, rawSpec) {
    // « (N.S) » distingue deux écritures du même grade : on l'ignore. Les libellés tout en capitales sont adoucis.
    let label = clean(clean([rawGrade, rawSpec].filter(Boolean).join(' – ')).replace(/\(\s*N\.?\s*S\.?\s*\)/gi, ' '));
    if (label.length > 6 && label === label.toUpperCase()) label = label[0] + label.slice(1).toLowerCase();
    label = label.replace(/\b(\d)\s?[eè]me\b/gi, '$1e').replace(/\b1\s?er\b/gi, '1er').replace(/\bgrade\b/gi, 'grade');
    const s = norm(label)
      .replace(/\b(premiere?|1\s?ere?)\b/g, '1er')
      .replace(/\b(deuxieme|seconde?|2\s?(eme|e|nd))\b/g, '2eme')
      .replace(/\b(troisieme|3\s?e(me)?)\b/g, '3eme')
      .replace(/\b(quatrieme|4\s?e(me)?)\b/g, '4eme');
    const profs = PROFS.filter(([, , re]) => re.test(s));
    if (profs.length > 1) return { key: `mixte-${profs.map((x) => x[0]).join('-')}`, label: `${profs.map((x) => x[1]).join(' + ')} (avis commun)` };
    const level = LEVELS.find(([, , re]) => re.test(s));
    if (profs.length && level && !clean(rawSpec) && !/specialis/.test(s)) {
      return { key: profs[0][0] + level[0], label: `${profs[0][1]} ${level[1]}` };
    }
    return { key: s.replace(/[^a-z0-9]+/g, ' ').trim(), label };
  }

  function pickLabel(list, raw, fallback) {
    const s = norm(raw);
    const hit = list.find(([, re]) => re.test(s));
    const label = hit ? hit[0] : fallback || clean(raw);
    return { key: norm(label), label, known: !!hit };
  }
  const MOVES = [
    ['Mouvement régulier', /regulier/],
    ['Réunion de conjoint', /conjoint/],
    ["Zone d'accès difficile", /acces difficile|\bzad\b/],
    ['Raisons de santé', /raisons? (de sante|medicale)/],
    ['Appel à candidature', /appel a candidature/],
  ];
  /** Examens : un grade par ligne, écrit de dix façons. « Infirmier(E) … De Santé Grade Principal » → minuscules. */
  const tidy = (g) => (PROFS.some((x) => g.label.startsWith(x[1])) ? g
    : { ...g, label: g.label[0].toUpperCase() + g.label.slice(1).toLowerCase().replace(/\b(premier|1 [eé]re?) grade\b/, '1er grade')
      .replace(/^ingenieur/, 'ingénieur').replace(/^ngenieur/, 'ngénieur').replace(/^edacteur/, 'édacteur') });
  const DIV = /chefs? (de |du |des |d')?(la |l')?divisions?\b/;
  const SERV = /(chefs? (de |du |des )?(la |le )?|\bet (chefs? )?(de |des |du )?)services?\b(?! (centra|exter))/; // pas « services centraux »
  const JOBS = [
    ['Chefs de division et de service', { test: (t) => DIV.test(t) && SERV.test(t) }],
    ['Chef de division', DIV],
    ['Chef de service', SERV],
    ['Chef de pôle', /chefs? (de |du |des )?poles?\b/],
    ['Directeur régional', /directeurs? regiona/],
    ['Directeur de CHU', /directeurs?.*(\bchu\b|centre hospitalier universitaire)/],
    ["Directeur d'ISPITS", /\bdirect(eur|rice)s?\b.*\bispits\b/],
    ["Autre poste en ISPITS", /\bispits\b/],
    ["Directeur d'institut ou d'école", /\bdirect(eur|rice)s?\b.*\b(institut|ecole|ensp)\b/],
    ['Directeur', /\bdirect(eur|rice)s?\b/],
    ['Délégué', /\bdelegue/],
  ];

  function corpsOf(raw) {
    const s = norm(raw).replace(/_/g, ' '); // noms de fichiers : MA_D_Medical_Ts
    if (/paramedical|infirmier|techniciens? de sante|sages?.femmes?/.test(s)) return 'Paramédical';
    if (/\bmedical\b|dentiste/.test(s) || PROFS.some(([, , re]) => re.test(s))) return 'Médical';
    if (/admini?strat|\badmin\b|technique|ingenieur|architecte|technicien|adjoint|redacteur/.test(s)) return 'Administratif et technique';
    return null;
  }

  /** Corps du site où chaque métier est recruté : seules ces pages d'historique sont lues. */
  const ROLE_CORPS = { medecin: 'Médical', pharmacien: 'Médical', dentiste: 'Médical', infirmier: 'Paramédical',
    technicien: 'Administratif et technique', administratif: 'Administratif et technique' };
  /** Une annonce sans région (examen national, mouvement…) concerne tout le monde : le choix des régions ne la cache jamais. */
  function inRegions(r, list, central = true) {
    if (r.region === CENTRAL || r.region === 'Services centraux') return central;
    return !list.length || !REGIONS.some((x) => x[0] === r.region) || list.includes(r.region);
  }

  /**
   * La ligne concerne-t-elle ce métier ? Dans le doute, on montre : une mutation ou un appel
   * sans profession précisée reste visible par tous.
   */
  function forRole(r, role) {
    if (!role || r.kind === 'responsabilite') return true;
    const text = norm(`${r.gradeLabel} ${r.title}`).replace(/\bm[sg]\b/g, 'medecin'); // « mouvement régulier MS-2027 » : médecins spécialistes
    const who = PROFS.filter(([, , re]) => re.test(text)).map((x) => x[0]);
    if (who.length) return who.includes(role);
    const byGrade = r.kind !== 'mutation'; // ailleurs, chaque ligne nomme un grade précis
    const corps = corpsOf(text) || r.corps || (byGrade ? null : corpsOf(r.region));
    if (!corps) return !byGrade;
    if (corps !== ROLE_CORPS[role]) return false;
    if (corps === 'Médical') return !byGrade;
    if (corps !== 'Administratif et technique' || !byGrade) return true;
    return (role === 'technicien') === /technicien|adjoints? technique/.test(text);
  }

  /**
   * Échelles de grades, du premier au dernier : [identifiant, métier, nom, reconnaissance, grades [mot, niveau]].
   * Sources : décrets 2-99-651 (médecins, pharmaciens, dentistes), 2-17-535 (infirmiers et techniciens de santé), 2-05-72 (techniciens),
   * 2-10-452 et 2-10-453 (adjoints), 2-06-377 (administrateurs), 2-11-471 (ingénieurs, architectes). Rédacteurs et infirmiers auxiliaires :
   * grilles de salaires publiées et examens du site. L'ordre des lignes compte : « infirmier auxiliaire » avant « infirmier ».
   */
  const MED = [['1er grade', '1'], ['grade principal', 'principal'], ['grade exceptionnel', 'exceptionnel'], ['hors grade', 'hors']];
  const CHIEF = (name) => [['1er grade', '1'], ['grade principal', 'principal'], [`${name} en chef 1er grade`, 'chef1'], [`${name} en chef grade principal`, 'chefprincipal']];
  const LADDERS = [
    ['medecin', 'medecin', 'Médecin', PROFS[0][2], MED],
    ['pharmacien', 'pharmacien', 'Pharmacien', PROFS[1][2], MED],
    ['dentiste', 'dentiste', 'Chirurgien-dentiste', PROFS[2][2], MED],
    ['auxiliaire', 'infirmier', 'Infirmier auxiliaire', /infirmier.*auxil/, [['2e grade', '2'], ...MED.slice(0, 3)]],
    ['infirmier', 'infirmier', 'Infirmier ou technicien de santé', /infirmier|techniciens?(\(ne?\))?(\(e\))? de sante|sages?.femmes?/, MED.slice(0, 3)],
    ['adjoint-technique', 'technicien', 'Adjoint technique', /adjoints? technique/, [['2e grade', '2'], ...MED.slice(0, 2)]],
    ['technicien', 'technicien', 'Technicien', /technicien/, [['4e grade', '4'], ['3e grade', '3'], ['2e grade', '2'], ['1er grade', '1']]],
    ['administrateur', 'administratif', 'Administrateur', /administrateur/, [['3e grade', '3'], ['2e grade', '2'], ['1er grade', '1']]],
    ['ingenieur', 'administratif', "Ingénieur d'État", /ingenieur/, CHIEF('ingénieur')],
    ['architecte', 'administratif', 'Architecte', /architecte/, CHIEF('architecte')],
    ['redacteur', 'administratif', 'Rédacteur', /redacteur/, [['4e grade', '4'], ['3e grade', '3'], ['2e grade', '2'], ['1er grade', '1']]],
    ['adjoint-administratif', 'administratif', 'Adjoint administratif', /adjoints? admini?strati/, [['2e grade', '2'], ...MED.slice(0, 2)]],
  ].map(([id, role, name, re, steps]) => ({ id, role, name, re, steps }));
  const ladderOf = (id) => LADDERS.find((l) => l.id === id);
  /** Place du grade écrit sur la ligne : { id, n } (n commence à 1). `null` : avis commun, ou grade inconnu ou supprimé. */
  function stepOf(r) {
    const s = norm(r.gradeLabel);
    if (PROFS.filter(([, , re]) => re.test(s)).length > 1) return null;
    const ladder = LADDERS.find((l) => l.re.test(s));
    if (!ladder) return null;
    const num = s.match(/\b([1-4])\s?(er|ere|e|eme|nd)\b/)?.[1] || (/\bpremiere?\b/.test(s) ? '1' : /\b(deuxieme|seconde?)\b/.test(s) ? '2' : /\btroisieme\b/.test(s) ? '3' : /\bquatrieme\b/.test(s) ? '4' : '');
    const level = /\bhors.grade\b/.test(s) ? 'hors' : /\bexceptionnel/.test(s) ? 'exceptionnel' : /\bprincipal/.test(s) ? 'principal' : num;
    const n = ladder.steps.findIndex((x) => x[1] === (/\ben chef\b/.test(s) ? `chef${level}` : level)) + 1;
    return n ? { id: ladder.id, n } : null;
  }
  /**
   * La ligne concerne-t-elle une personne qui a ce grade ? `mine` : { id, n }, ou { n: 0 } avant le recrutement, ou null sans choix.
   * Examens et avancements portent le grade d'ACCÈS : on garde l'étape suivante. Concours : même corps, seulement au-dessus. Dans le doute, on montre.
   */
  function forGrade(r, mine) {
    if (!mine) return true;
    if (!mine.n) return r.kind === 'concours';
    if (r.kind === 'mutation' || r.kind === 'responsabilite') return true;
    const step = stepOf(r);
    if (!step) return true;
    if (r.kind === 'concours') return step.id !== mine.id || step.n > mine.n;
    return step.id === mine.id && step.n === mine.n + 1;
  }

  /* ---------- rubriques ----------
   * Colonnes relevées dans le texte indexé du site. `need` : colonnes sans lesquelles un tableau est ignoré.
   * `posts` : la rubrique compte des postes ; sinon elle compte des lignes (mouvements, appels, listes).
   * `limit` : nombre de lignes par tableau à partir duquel le site renvoie à « Toutes les Sessions ».
   * `now` : pages à lire pour savoir ce qui est ouvert en ce moment. */
  const REGION_PAGES = ['Tanger-Tétouan-Al-Houceima', 'Oriental', 'Fés-Meknès', 'Rabat-Salé-Kénitra', 'Béni-Mellal-Khenifra', 'Casablanca-Settat',
    'Marrakech-Safi', 'Drâa-Tafilalet', 'Souss-Massa', 'Guelmim-Oued-Noun', 'Laâyoune-Saguia-al-Hamra', 'Dakhla-Oued-Ed-Dahab'].map((x) => `ConcoursRegion/${x}`);
  const PROFILES = [
    { id: 'concours', name: 'Concours', path: /^concours[^/]*(\/[^/]+)?$/,
      need: ['session', 'grade', 'posts'], posts: true, facetIsRegion: true, limit: 12, now: ['Concours_Ex_C', ...REGION_PAGES],
      // Arborescence du site : Concours → Concours_Ex_C (+ 3 historiques) et Concours_ → 12 régions (+ 3 historiques chacune).
      seeds: ['Concours', 'Concours_Ex_C', 'Concours_Ex_D_Medical_C', 'Concours_Ex_D_ParaMedical_C', 'Concours_Ex_D_Adminstratif_C',
        'Concours_', ...REGION_PAGES],
      quiet: /^concours_?$/, // pages de liens : sans tableau, elles ne sont pas suspectes
      skip: /^concours_ex_d$/, // derniers concours de tous les organisateurs : déjà lus sur la page centrale et les 12 régions
      classify: (at) => classify(at('grade'), at('spec')) },
    { id: 'eap', name: "Examens d'aptitude professionnelle", path: /^eap_.+$/,
      need: ['session', 'grade', 'posts'], posts: true, limit: 10, now: ['EAP_D'],
      // EAP_D → EAP_D_Medical (tout l'historique) → EAP_D_Medical_Ts, qui n'en montre que des écrans de 10 lignes.
      seeds: ['EAP_D', 'EAP_D_Medical', 'EAP_D_Paramedical', 'EAP_D_D'], skip: /_ts$/,
      classify: (at) => tidy(classify(at('grade'), at('spec'))) },
    { id: 'mutation', name: 'Mutation', path: /^ma_.+$/,
      need: ['session', 'type|title'], limit: 2, now: ['MA_D'], quiet: /^ma_details$/,
      seeds: ['MA_D', 'MA_D_Medical', 'MA_D_Paramedical', 'MA_D_Admin', 'MA_D_Medical_Ts', 'MA_D_Paramedical_Ts', 'MA_D_Admin_Ts'],
      // MA_D n'a pas de colonne « type » : il est écrit dans le titre du bloc (« Régulier », « Réunion de conjoint »…).
      classify: (at, block) => pickLabel(MOVES, at('type') || block || at('title'), at('type') || 'Type non précisé') },
    // AC_D_Admin, AC_D_Paramedical… sont des pages d'avancement, malgré leur nom proche de AC_D.
    { id: 'avancement', name: 'Avancement au choix', path: /^a?ac_d(_.+)?$/, not: /^ac_d$/,
      need: ['session', 'grade'], limit: 2, now: ['AAC_D'],
      seeds: ['AAC_D', 'AC_D_Medical', 'AC_D_Paramedical', 'AC_D_Admin'],
      classify: (at) => classify(at('grade'), at('spec')) },
    { id: 'responsabilite', name: 'Postes de responsabilité', path: /^ac_d$/,
      need: ['session', 'title'], facetIsRegion: true, now: ['AC_D'],
      seeds: ['AC_D'],
      classify: (at) => pickLabel(JOBS, at('title'), 'Autre poste') },
  ];
  function profileOf(url) {
    const m = decode(new URL(url).pathname).toLowerCase().match(/^\/pages\/(.+)\.aspx$/);
    return (m && PROFILES.find((x) => x.path.test(m[1]) && !x.not?.test(m[1]))) || null;
  }

  /* ---------- organisateur d'un concours : administration centrale ou direction régionale ----------
   * Concours.aspx mène à deux vues : Concours_Ex_C (centrale) et Concours_ (régionales). */
  const LINKS = 'a[href], area[href]'; // Concours_.aspx est une carte : ses 12 régions sont des <area>
  const pageKey = (url) => decode(url).split('#')[0].toLowerCase();
  /** Les deux liens de la page de choix, reconnus à leur texte : ils priment sur les noms de fichiers. */
  function hubLinks(doc, base) {
    const find = (re) => {
      const a = [...doc.querySelectorAll(LINKS)].find((x) => re.test(norm(`${x.textContent} ${x.title}`)));
      return a ? safeUrl(a.getAttribute('href'), base) : null;
    };
    const hub = { central: find(/concours.*administration centrale/), regional: find(/concours.*directions? regionale/) };
    return hub.central || hub.regional ? hub : null;
  }
  function originOf(url, hub) {
    const known = ['central', 'regional'].find((o) => hub?.[o] && pageKey(hub[o]) === pageKey(url));
    if (known) return known;
    const path = decode(new URL(url).pathname).toLowerCase().replace(/^\/pages\//, '').replace(/\.aspx$/, '');
    if (/^concoursregion\//.test(path) || path === 'concours_') return 'regional';
    if (/^concours_ex_c(_|$)|_c$/.test(path)) return 'central';
    if (/^concours_ex_d_.*_d(_[a-z]+)?$/.test(path)) return 'regional'; // …_D_DOAD : historique de Dakhla
    return null; // la page peut mêler les deux : chaque ligne tranche
  }
  const fileName = (url) => decode(new URL(url).pathname).split('/').pop().replace(/\.aspx$/i, '');
  const ADMIN = 'Administratif et technique';
  /**
   * Boutons « Médical / Paramédical / Administratif et technique » en haut des pages : ils mènent à la même rubrique, corps par corps.
   * Le site date de 2013 et ses noms de fichiers sont irréguliers (EAP_D_D, Adminstratif…) : le texte du bouton fait foi.
   */
  const taught = new Map(); // adresse → corps annoncé par un bouton
  function corpsButtons(doc, url) {
    const out = new Map();
    for (const a of doc.querySelectorAll(LINKS)) {
      if (!/^(medical|paramedical|administratif( et technique)?)$/.test(norm(a.textContent))) continue;
      const href = safeUrl(a.getAttribute('href'), url)?.split(/[?#]/)[0];
      if (!href || new URL(href).host !== new URL(url).host || !profileOf(href)) continue;
      const corps = corpsOf(a.textContent);
      const old = out.get(pageKey(href));
      out.set(pageKey(href), old !== undefined && old?.corps !== corps ? null : { url: href, corps }); // une page pour plusieurs corps : on ne conclut rien
    }
    const list = [...out.values()].filter(Boolean);
    list.forEach((x) => taught.set(pageKey(x.url), x.corps));
    return list;
  }
  /** Corps d'une page d'historique (« Toutes les Sessions »), ou null pour une autre page. */
  function historyCorps(url) {
    if (taught.has(pageKey(url))) return taught.get(pageKey(url));
    const f = fileName(url).toLowerCase();
    if (/^eap_d_d(_ts)?$/.test(f)) return ADMIN; // seul nom qui ne dit pas son corps
    return /^(concours_ex_d_.+|(eap_d|ma_d|ac_d)_(medical|paramedical|admin)(_ts)?)$/.test(f) ? corpsOf(f) : null;
  }
  const ALL_LINK = /^tou(te)?s( les sessions)?$/;
  /** EAP_D_Medical_Ts ne montre que des écrans de 10 lignes : la page sans « _Ts » contient tout. */
  const fullPage = (url) => (profileOf(url)?.skip?.test(fileName(url).toLowerCase()) ? url.replace(/_ts(?=\.aspx)/i, '') : url);
  /** Pages que la page affichée propose : boutons des corps et liens « Toutes les Sessions ». */
  function related(doc, url) {
    const out = corpsButtons(doc, url).map((x) => ({ ...x, label: x.corps, all: false }));
    for (const a of doc.querySelectorAll(LINKS)) {
      if (!ALL_LINK.test(norm(a.textContent))) continue;
      const href = safeUrl(a.getAttribute('href'), url)?.split(/[?#]/)[0];
      if (!href || new URL(href).host !== new URL(url).host || !profileOf(href) || out.some((x) => pageKey(x.url) === pageKey(href))) continue;
      const corps = historyCorps(href);
      out.push({ url: href, corps, label: `Toutes les sessions${corps ? ` : ${corps}` : ''}`, all: true });
    }
    return out.map((x) => ({ ...x, here: pageKey(x.url) === pageKey(url) }));
  }
  /**
   * Une page de rubrique s'arrête à quelques lignes par corps (`limit`) ; la suite est dans l'historique.
   * Tant qu'il n'est pas lu, le début du tableau est coupé : le compter comme « zéro poste » fausserait la moyenne.
   */
  function shortTables(doc, url, rows) {
    const out = [];
    const full = fullPage(url);
    if (full !== url && historyCorps(full)) out.push({ url: full, unit: `${historyCorps(full)}|${historyCorps(full)}` });
    for (const a of doc.querySelectorAll(LINKS)) {
      const href = ALL_LINK.test(norm(a.textContent)) && safeUrl(a.getAttribute('href'), url)?.split(/[?#]/)[0];
      const corps = href && fullPage(href) === href && historyCorps(href);
      if (!corps || pageKey(href) === pageKey(url)) continue;
      const mine = rows.filter((r) => r.corps === corps);
      const unit = mine.length >= (profileOf(url).limit || 1) && `${mine[0].region}|${corps}`;
      if (unit && !out.some((x) => x.unit === unit)) out.push({ url: href, unit });
    }
    return out;
  }
  function setOrigins(rows, hub) {
    for (const r of rows) {
      if (r.kind !== 'concours') continue;
      if (r.region === CENTRAL) r.region = NO_REGION;
      r.origin = originOf(r.page, hub) || (r.region !== NO_REGION ? 'regional' : null);
      if (r.origin === 'central' && r.region === NO_REGION) r.region = CENTRAL;
    }
    return rows;
  }

  /* ---------- tableaux ---------- */
  /** Déplie colspan/rowspan pour que l'indice de colonne soit toujours fiable. */
  function toGrid(table) {
    const grid = [];
    const rows = [...table.rows]; // .rows exclut les tableaux imbriqués
    rows.forEach((tr, r) => {
      grid[r] = grid[r] || [];
      let c = 0;
      for (const cell of tr.cells) {
        while (grid[r][c]) c++;
        const cs = Math.min(cell.colSpan || 1, 50);
        const rs = Math.min(cell.rowSpan || 1, rows.length - r);
        for (let i = 0; i < rs; i++) {
          grid[r + i] = grid[r + i] || [];
          for (let j = 0; j < cs; j++) grid[r + i][c + j] = cell;
        }
        c += cs;
      }
    });
    return grid;
  }

  const COLS = [ // l'ordre compte : le premier motif reconnu gagne
    ['deadline', /limite|cloture|dernier delai/],
    ['publication', /publication/],
    ['session', /session|date (du |de l'|d')?(concours|epreuve|examen)|^date.*\bcap\b/],
    ['posts', /\bpostes?\b/],
    ['spec', /specialite/],
    ['after', /candidat|participant|convo|epreuve|resultat|admis|affectation|prise de service/],
    ['type', /^type\b|mouvement/],
    ['title', /^titre|intitule|^objet/],
    ['grade', /\bgrade\b|\bcadre\b/],
    ['region', /^avis\b|\bregion\b/],
    ['link', /^liste/],
  ];
  /** Une cellule qui contient un tableau sert à la mise en page : on ne lit pas son texte (gain de temps). */
  const cellText = (c) => (!c || c.querySelector('table') ? '' : textOf(c));
  function mapHeader(cells, need) {
    const map = { after: [] };
    cells.forEach((cell, i) => {
      const s = norm(cellText(cell));
      if (!s || s.length > 80) return;
      const hit = COLS.find(([, re]) => re.test(s));
      if (!hit) return;
      if (hit[0] === 'after') map.after.push(i);
      else if (map[hit[0]] === undefined) map[hit[0]] = i;
    });
    return need.every((k) => k.split('|').some((x) => map[x] !== undefined)) ? map : null;
  }
  /** Repli quand un tableau n'a pas d'en-tête lisible : on reconnaît les cellules à leur contenu. */
  function guessMap(texts) {
    const isDate = (t) => t.length < 40 && !!parseDate(t);
    const dates = texts.map((t, i) => (isDate(t) ? i : -1)).filter((i) => i >= 0);
    const grade = texts.findIndex((t) => t.length < 120
      && /\bgrade\b|\bmede?cins?\b|\bpharmaciens?\b|infirmier|technicien|administrat|ingenieur/.test(norm(t)));
    const posts = texts.findIndex((t) => /^\d{1,4}$/.test(t));
    if (!dates.length || grade < 0 || posts < 0) return null;
    return { session: dates[0], publication: dates[1], grade, posts, after: [], guessed: true };
  }

  function safeUrl(href, base) {
    try {
      const u = new URL(href, base);
      return /^https?:$/.test(u.protocol) ? u.href : null;
    } catch (_) { return null; }
  }

  /** « Dakhla-Oued Eddahab-Mécanique Auto » → « Mécanique Auto » : la spécialité est écrite après la région. */
  const REGION_WORDS = new Set(REGIONS.flatMap(([n]) => norm(n).split(/[^a-z0-9]+/))
    .concat('eddahab', 'dahkla', 'houceima', 'saguia', 'khenifra', 'region', 'regionale', 'direction', 'avis', 'concours', 'de', 'du', 'la', 'le', 'et', 'l'));
  function detailOf(text) {
    if (!findRegion(text)) return '';
    const rest = clean(text).split(/[\s–-]+/).filter((w) => /[a-z0-9]/i.test(norm(w)) && !REGION_WORDS.has(norm(w).replace(/[^a-z0-9]/g, '')));
    const d = rest.join(' ');
    return d.length > 2 && d.length < 60 && /[a-z]{3}/i.test(norm(d)) ? d[0].toUpperCase() + d.slice(1) : '';
  }

  /** Titres « Corps : Médical »… placés avant les tableaux. Les menus sont exclus. */
  const SECTION = /^(corps\s*:?\s*)?(medical|paramedical|administratif( et technique)?)$/;
  /** Titre d'un bloc de MA_D : il annonce un type de mouvement, puis trois corps. */
  const isBlock = (el) => /^H[1-6]$/.test(el.nodeName) && !SECTION.test(norm(el.textContent));
  const sectionTitles = (doc, blocks) => [...doc.querySelectorAll('h1,h2,h3,h4,h5,h6,strong,b,p,span,div,a')]
    .filter((el) => el.childElementCount < 3 && el.textContent.trim().length < 60
      && (SECTION.test(norm(el.textContent)) || (blocks && isBlock(el) && /^(guides|.*(regulier|conjoint|acces difficile|raisons? de sante|appel a candidature))/.test(norm(el.textContent))))
      && !el.closest('nav,.menuside,[id*="QuickLaunch"],[id*="TopNav"]')
      && !(el.closest('table') && !el.closest('table').querySelector('table'))); // titre dans un tableau de données : lu ligne par ligne

  /** `hint` : région de la page qui mène à celle-ci, utile aux historiques dont le nom n'a qu'un code. */
  function parseDoc(doc, url, profile = profileOf(url), hint = null) {
    const rows = [];
    if (!profile) return rows;
    const file = fileName(url);
    corpsButtons(doc, url);
    const region = pageRegion(url) || hint;
    const titles = profile.id === 'responsabilite' ? [] : sectionTitles(doc, profile.id === 'mutation');
    const fileCorps = historyCorps(url) || corpsOf(file);
    let used = 0; // titres déjà dépassés par les tableaux précédents
    let section = null;
    let block = '';

    const facet = (at, text) => {
      if (profile.id === 'concours') return findRegion(at('region')) || region || NO_REGION;
      if (profile.facetIsRegion) return findRegion(text) || (/centra/.test(norm(text)) ? 'Services centraux' : NO_REGION);
      return corpsOf(text) || fileCorps || section || NO_CORPS;
    };

    let rank = 0;
    for (const table of doc.querySelectorAll('table')) {
      if (table.querySelector('table')) continue; // mise en page
      rank++;
      let before = [];
      while (used < titles.length && (titles[used].compareDocumentPosition(table) & 4)) {
        const el = titles[used++];
        if (isBlock(el)) { block = textOf(el); before = []; section = null; } else before.push(corpsOf(el.textContent));
      }
      const names = new Set(before);
      if (names.size === 1) section = before[0];
      else if (names.size > 1) section = null; // rangée d'onglets : on ne sait pas lequel s'applique

      let map = null;
      for (const cells of toGrid(table)) {
        const texts = cells.map(cellText);
        const filled = texts.filter(Boolean);
        if (filled.length && filled.every((t) => t === filled[0]) && SECTION.test(norm(filled[0]))) { section = corpsOf(filled[0]); continue; }
        const header = mapHeader(cells, profile.need);
        if (header) { map = header; continue; }
        const m = map || (profile.posts && guessMap(texts));
        if (!m) continue;
        const at = (k) => (m[k] === undefined ? '' : texts[m[k]] || '');
        const session = parseDate(at('session'));
        const publication = parseDate(at('publication'));
        const main = at('grade') || at('title') || at('type');
        if (!main || !(session || publication)) continue; // sous-titre, ligne vide…
        const link = [m.region, m.link, m.title, m.grade].map((i) => cells[i]?.querySelector?.('a[href]')).find(Boolean)
          || cells.find((c) => c?.querySelector('a[href]'))?.querySelector('a[href]');
        const g = profile.classify(at, block);
        const isConcours = profile.id === 'concours';
        // « Avis » puis l'image de la liste, dans la même cellule : c'est la liste qui nous intéresse.
        const after = m.after.map((i) => { const l = [...(cells[i]?.querySelectorAll?.('a[href]') || [])]; return l.find((x) => x.querySelector('img')) || l[0]; }).find(Boolean);
        const where = facet(at, [at('title'), at('grade'), at('type')].join(' '));
        rows.push({
          kind: profile.id,
          corps: isConcours ? section || fileCorps || corpsOf(main) : profile.facetIsRegion || where === NO_CORPS ? null : where,
          typed: g.known !== false,
          session,
          publication,
          deadline: parseDate(at('deadline')),
          gradeKey: g.key,
          gradeLabel: g.label,
          title: at('title') || (isConcours ? detailOf(at('region')) : ''),
          region: where,
          posts: parsePosts(at('posts')),
          // Liste de candidats ou résultat publié : le dépôt est forcément terminé.
          // Sur le site, le lien est souvent une image sans texte : le lien compte autant que le texte.
          processed: !!after || m.after.some((i) => /[a-z0-9]/i.test(texts[i] || '')),
          listHref: after ? safeUrl(after.getAttribute('href'), url) : null,
          table: rank,
          guessed: !!m.guessed,
          href: link ? safeUrl(link.getAttribute('href'), url) : null,
          page: url,
        });
      }
    }
    return rows;
  }

  /** Vrai si SharePoint n'affiche qu'une partie de la liste. */
  const isPaged = (doc) => !!doc.querySelector('.ms-paging, .ms-bottompaging, #bottomPaging');
  /**
   * Écran suivant d'une liste découpée : les champs que le navigateur enverrait si l'on cliquait sur la flèche « Suivant ».
   * null s'il n'y a pas de suite.
   */
  function nextScreen(doc) {
    const a = [...doc.querySelectorAll('.ms-paging a[href], .ms-bottompaging a[href], #bottomPaging a[href]')]
      .find((x) => /suivant|next/i.test(`${x.textContent} ${x.title} ${x.querySelector('img')?.alt} ${x.querySelector('img')?.getAttribute('src')}`));
    const m = a?.getAttribute('href').match(/__doPostBack\('([^']*)','([^']*)'\)/);
    if (!m) return null;
    const body = new URLSearchParams();
    a.closest('form')?.querySelectorAll('input[type=hidden][name]').forEach((i) => body.set(i.name, i.value));
    body.set('__EVENTTARGET', decode(m[1])); // un lien « javascript: » est décodé par le navigateur avant d'être exécuté
    body.set('__EVENTARGUMENT', decode(m[2]));
    return body;
  }

  /**
   * Un même concours figure sur plusieurs pages (région + page générale).
   * Pour chaque concours, on garde la page qui en montre le plus d'exemplaires :
   * deux avis distincts mais identiques sur UNE page restent donc comptés deux fois.
   */
  function dedupe(rows) {
    const groups = new Map();
    for (const r of rows) {
      // Hors concours, le corps peut être connu sur une page et pas sur l'autre : le titre identifie mieux la ligne.
      // Mutations : un même avis vaut pour trois corps (trois mouvements), et le type n'est pas écrit sur toutes les pages.
      const k = [r.kind, r.session, r.publication, r.kind === 'mutation' ? r.region : r.gradeKey, r.kind === 'concours' ? (r.region === CENTRAL ? NO_REGION : r.region) : norm(r.title), r.posts].join('|');
      if (!groups.has(k)) groups.set(k, new Map());
      const pages = groups.get(k);
      if (!pages.has(r.page)) pages.set(r.page, new Map());
      const byLink = pages.get(r.page);
      const old = byLink.get(r.href);
      if (old) { old.processed = old.processed || r.processed; old.listHref = old.listHref || r.listHref; }
      else byLink.set(r.href, { ...r });
    }
    const out = [];
    for (const pages of groups.values()) {
      const lists = [...pages.values()].map((m) => [...m.values()]);
      const best = lists.reduce((a, b) => (b.length > a.length ? b : a));
      if (best.length === 1) {
        best[0].processed = lists.flat().some((r) => r.processed);
        best[0].listHref = best[0].listHref || lists.flat().find((r) => r.listHref)?.listHref || null;
        const typed = !best[0].typed && lists.flat().find((r) => r.typed);
        if (typed) Object.assign(best[0], { gradeKey: typed.gradeKey, gradeLabel: typed.gradeLabel, typed: true });
        const placed = best[0].region === NO_CORPS && lists.flat().find((r) => r.region !== NO_CORPS);
        if (placed) Object.assign(best[0], { region: placed.region, corps: placed.corps });
      }
      const sure = lists.flat().find((r) => r.origin); // une page dit parfois l'organisateur, l'autre non
      if (sure) best.filter((r) => !r.origin).forEach((r) => { r.origin = sure.origin; r.region = sure.region; });
      out.push(...best);
    }
    return out;
  }

  /* ---------- statut ---------- */
  const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
  const todayMorocco = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Casablanca' }).format(new Date());

  const STATUS = {
    open: { label: 'Dépôt ouvert', icon: '✔', live: true },
    likely: { label: 'Probablement ouvert', icon: '≈', live: true },
    check: { label: 'À vérifier vite', icon: '!', live: true },
    listed: { label: 'Dépôt clos, épreuve à venir', icon: '→', live: false },
    closed: { label: 'Clos', icon: '✕', live: false },
    unknown: { label: 'Date manquante', icon: '?', live: false },
    soon: { label: 'CAP à venir', icon: '→', live: true },
    done: { label: 'Résultat publié', icon: '✔', live: false },
    noresult: { label: 'Résultat non affiché', icon: '…', live: false },
  };
  function statusOf(r, today) {
    const exam = PROFILES.find((x) => x.id === r.kind)?.posts;
    if (r.processed) return !exam ? 'done' : r.session > today ? 'listed' : 'closed';
    const end = closingOf(r)?.date;
    if (end) return end >= today ? 'open' : r.session > today ? 'listed' : 'closed';
    if (!r.session) return 'unknown';
    const left = daysBetween(today, r.session);
    if (r.kind === 'avancement') return left > 0 ? 'soon' : 'noresult';
    if (left > 0) return left <= GAP_MAX ? 'check' : 'likely';
    if (exam) return 'closed';
    const last = r.publication > r.session ? r.publication : r.session;
    return daysBetween(last, today) <= RECENT ? 'check' : 'noresult';
  }

  /* ---------- statistiques ---------- */
  /**
   * Examens d'aptitude : l'exercice est l'année de publication. Une épreuve de janvier appartient à l'exercice précédent
   * (avis du 30/12/2022, épreuve du 22/01/2023) ; compter par date d'épreuve créerait une année vide puis une année double.
   */
  /**
   * Réunit les trois sources sans compter deux fois la même épreuve. Une épreuve = date, grade et région (ou corps pour un examen).
   *  1. le site, lu maintenant ;
   *  2. l'instantané (SHOWN) : les épreuves passées que le site ne montre plus ;
   *  3. les avis relus (FACTS) : leurs postes l'emportent, et ils ajoutent les épreuves que le site n'annonce pas.
   * `keep(ligne)` dit quelles lignes peuvent être ajoutées (page d'une seule région ou d'un seul corps) ; null : corriger sans rien ajouter.
   * Chaque ligne reçoit `source` ('notice' ou 'site'), `fact` (l'avis relu), `sitePosts` (ce que le site affiche, si différent) et `added` ('snapshot' ou 'notice').
   */
  function merge(live, keep = () => true, { shown = SHOWN, facts = FACTS, read = SNAPSHOT.read } = {}) {
    if (!live.length) return [];
    const kinds = new Set(live.map((r) => r.kind));
    const vague = (r) => r.kind === 'concours' && (r.region === NO_REGION || r.region === CENTRAL); // une page nationale ne dit pas la région
    // « Infirmier(e) » ou « Infirmier », « d'état » ou « État » : le même grade.
    const exam = (r) => `${r.kind}|${r.session}|${r.gradeKey.replace(/\b[de] /g, '')}`;
    const day = (r) => `${r.kind}|${r.session}|${r.corps}`;
    const plain = (r) => !PROFS.some((x) => r.gradeKey.startsWith(x[0]));
    const same = (a, b) => a.region === b.region || (vague(a) && vague(b));
    const index = (list, key = exam) => { const m = new Map(); for (const r of list) m.set(key(r), [...(m.get(key(r)) || []), r]); return m; };
    // À venir le jour du relevé : l'épreuve a pu être reportée ou annulée. Seul le site dit si elle a toujours lieu.
    const old = (r) => keep && kinds.has(r.kind) && r.session <= read && keep(r);
    const out = live.map((r) => ({ ...r, source: 'site' }));

    let byExam = index(out);
    const taken = new Set();
    const olds = shown.filter((a) => kinds.has(a.kind));
    const byDay = index(out, day);
    // Du plus sûr au moins sûr : même région et mêmes postes ; même région ; région non précisée d'un côté mais mêmes postes ;
    // enfin même jour, même région et mêmes postes sous un grade écrit autrement (jamais pour médecin, pharmacien ou dentiste, toujours reconnus).
    for (const [fits, near] of [[(r, a) => same(r, a) && r.posts === a.posts], [same], [(r, a) => (vague(r) || vague(a)) && r.posts === a.posts],
      [(r, a) => same(r, a) && r.posts !== null && r.posts === a.posts && plain(r) && plain(a), byDay]]) {
      for (const a of olds) {
        if (taken.has(a)) continue;
        const r = (near ? near.get(day(a)) : byExam.get(exam(a)))?.find((x) => !taken.has(x) && fits(x, a));
        if (!r) continue;
        taken.add(a).add(r);
        r.before = a.posts;
        if (!r.publication) r.publication = a.publication;
      }
    }
    for (const a of olds) if (!taken.has(a) && old(a)) out.push({ ...a, page: '', href: null, processed: true, source: 'site', added: 'snapshot', before: a.posts });

    byExam = index(out);
    const factsOf = index(facts);
    const drop = new Set();
    for (const f of facts) {
      if (!kinds.has(f.kind)) continue;
      const near = (byExam.get(exam(f)) || []).filter((r) => !drop.has(r));
      let own = near.filter((r) => same(r, f));
      // La même annonce, publiée aussi sans sa région (Rabat, 26/01/2025). Sûr si cet avis est le seul du jour pour ce grade.
      const alone = !vague(f) && factsOf.get(exam(f)).length === 1;
      const twins = alone ? near.filter((r) => vague(r) && !own.includes(r) && (r.posts === null || r.posts === f.posts)) : [];
      if (!own.length) own = twins.splice(0, 1);
      twins.forEach((r) => drop.add(r));
      if (!own.length) {
        if (old(f)) out.push({ kind: f.kind, corps: f.corps, session: f.session, publication: null, region: f.region, origin: f.origin, title: '', gradeKey: f.gradeKey, gradeLabel: f.gradeLabel,
          posts: f.posts, page: '', href: null, processed: true, source: 'notice', added: 'notice', fact: f });
        continue;
      }
      own.forEach((r) => { r.fact = f; r.processed = r.processed || f.admitted !== null; });
      if (vague(own[0]) && !vague(f)) Object.assign(own[0], { region: f.region, origin: f.origin });
      const site = own.every((r) => r.posts === null) ? null : sum(own.map((r) => r.posts || 0));
      const before = own.every((r) => r.before === undefined || r.before === null) ? null : sum(own.map((r) => r.before || 0));
      if (site !== null && before !== null && site !== before && site !== f.posts) continue; // le site a changé depuis la relecture : son nombre est plus récent que l'avis
      if (site !== f.posts) { // les lignes d'une épreuve partagée n'en font plus qu'une, au nombre de l'avis
        own[0].sitePosts = site;
        own[0].posts = f.posts;
        own.slice(1).forEach((r) => drop.add(r));
      }
      own.forEach((r) => { r.source = 'notice'; });
    }
    return out.filter((r) => !drop.has(r));
  }
  /** Tableaux coupés dont l'instantané contient tout le début : l'historique n'y manque plus. */
  function openCuts(cuts, live) {
    return new Set([...cuts].filter((unit) => {
      const own = live.filter((r) => `${r.region}|${r.corps}` === unit);
      const first = own.map((r) => r.session).filter(Boolean).sort()[0];
      return !(own.length && SNAPSHOT.whole.includes(`${own[0].kind}|${own[0].corps}`) && first <= SNAPSHOT.read); // sinon, un trou est possible entre les deux
    }));
  }
  /** D'où viennent les postes d'une liste de lignes. `fixed` : le site et l'avis diffèrent, l'avis est retenu. */
  function sources(rows) {
    const of = (f) => { const l = rows.filter(f); return { count: l.length, posts: sum(l.map((r) => r.posts || 0)) }; };
    return { notice: of((r) => r.source === 'notice'), site: of((r) => r.source !== 'notice'), snapshot: of((r) => r.added === 'snapshot'), unlisted: of((r) => r.added === 'notice'),
      fixed: rows.filter((r) => r.sitePosts !== undefined && r.sitePosts !== null) };
  }
  const yearOf = (r) => +((r.kind === 'eap' && r.publication) || r.session || r.publication).slice(0, 4);
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  function median(a) {
    if (!a.length) return null;
    const s = [...a].sort((x, y) => x - y);
    const h = s.length >> 1;
    return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
  }

  /**
   * L'année en cours peut-elle encore changer ? Non, si les jours restants sont moins nombreux que le plus court
   * délai jamais vu entre publication et épreuve : tout concours de l'année est alors déjà publié.
   */
  function yearIsClosed(rows, today) {
    const leads = rows.filter((r) => r.session && r.publication && r.kind === 'concours').map((r) => daysBetween(r.publication, r.session));
    return leads.length >= 3 && daysBetween(today, `${today.slice(0, 4)}-12-31`) < Math.min(...leads);
  }

  /**
   * Années complètes couvertes par les données. L'année en cours est exclue (elle ferait baisser la moyenne),
   * sauf si elle ne peut plus changer ; une année sans concours compte pour zéro.
   * `cuts` : tableaux coupés par le site (« région|corps »). Leur première année est peut-être incomplète :
   * le calcul commence à la suivante. MA_D a un tableau par type et par corps : le plus court des quatre décide.
   */
  function fullYears(rows, today, cuts = new Set(), closed = false) {
    const last = +today.slice(0, 4) - (closed ? 0 : 1);
    const all = rows.map(yearOf);
    // Une ligne ajoutée ne prouve pas que son année est entière, sauf si l'instantané contient tout l'historique de ce corps.
    const past = rows.filter((r) => !r.added || SNAPSHOT.whole.includes(`${r.kind}|${r.corps}`)).map(yearOf).filter((y) => y <= last);
    if (!past.length) return [];
    let from = Math.min(...past);
    for (const unit of cuts) {
      const starts = new Map(); // tableau → première année visible
      for (const r of rows) {
        if (r.added || `${r.region}|${r.corps}` !== unit) continue;
        const k = `${r.page}#${r.table}`;
        starts.set(k, Math.min(starts.get(k) ?? 9999, yearOf(r)));
      }
      if (starts.size) from = Math.max(from, Math.max(...starts.values()) + 1);
    }
    // Des lignes plus récentes prouvent que le site est à jour : une dernière année vide est alors un vrai zéro.
    const to = all.some((y) => y > last) ? last : Math.max(...past);
    return Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
  }
  /**
   * Chaque corps a son tableau, donc son propre début. Pour un total, on garde les années couvertes par tous.
   * Un corps sans aucune ligne passée ne contraint rien si son tableau est entier : ses zéros sont de vrais zéros.
   */
  function yearsFor(shown, coverage, today, cuts, closed) {
    const lists = [...new Set(shown.map((r) => r.corps))].map((c) => coverage.filter((r) => r.corps === c))
      .map((own) => ({ years: fullYears(own, today, cuts, closed), cut: own.some((r) => cuts.has(`${r.region}|${r.corps}`)) }))
      .filter((x) => x.years.length || x.cut).map((x) => x.years);
    return lists.length ? lists.reduce((a, b) => a.filter((y) => b.includes(y))) : [];
  }

  /**
   * Test de Mann-Kendall exact : probabilité d'un ordre au moins aussi net si les années étaient mélangées au hasard.
   * Adapté aux très petites séries, sans supposer de loi. En dessous de 4 années, il ne peut rien conclure.
   */
  function trend(v) {
    const n = v.length;
    if (n < 4) return null;
    const slopes = [];
    let S = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { slopes.push((v[j] - v[i]) / (j - i)); S += Math.sign(v[j] - v[i]); }
    let ways = [1]; // nombre de permutations selon leur nombre d'inversions
    for (let k = 2; k <= n; k++) {
      const next = Array(ways.length + k - 1).fill(0);
      ways.forEach((w, i) => { for (let j = 0; j < k; j++) next[i + j] += w; });
      ways = next;
    }
    const pairs = slopes.length;
    const p = sum(ways.filter((_, inv) => Math.abs(pairs - 2 * inv) >= Math.abs(S))) / sum(ways);
    return { slope: median(slopes), p, clear: p <= 0.1 }; // pente de Theil-Sen, insensible à une année extrême
  }

  /** Résumé d'une série annuelle. `spike` : une seule année fait au moins doubler la moyenne. */
  function yearStats(v) {
    const n = v.length;
    if (!n) return { n, mean: null, median: null, min: null, max: null, spike: -1, trend: null, cover: null };
    const total = sum(v);
    const max = Math.max(...v);
    const mean = total / n;
    return {
      n, mean, median: median(v), min: Math.min(...v), max,
      spike: n >= 3 && max > 0 && (total - max) / (n - 1) <= mean / 2 ? v.indexOf(max) : -1,
      trend: trend(v),
      // Si les années se ressemblent, une nouvelle année tombe entre le min et le max avec cette probabilité exacte.
      cover: n >= 3 ? (n - 1) / (n + 1) : null,
    };
  }

  /** Peut-on se fier aux moyennes ? 0 faible, 1 moyenne, 2 bonne, avec les raisons. */
  function reliability({ years, last, today, partial, unreadable, cut }) {
    const n = years.length;
    let level = n >= 5 ? 2 : n >= 3 ? 1 : 0;
    const why = [n ? `${n} année${n > 1 ? 's' : ''} complète${n > 1 ? 's' : ''}` : 'aucune année complète'];
    if (partial) { level--; why.push('des pages manquent'); }
    if (cut) { level--; why.push("le site coupe les anciennes lignes et l'historique n'est pas lu"); }
    if (unreadable > 0.1) { level--; why.push('des nombres de postes sont illisibles'); }
    if (last && +last.slice(0, 4) < +today.slice(0, 4) - 1) { level = 0; why.push(`rien depuis ${last.slice(5, 7)}/${last.slice(0, 4)}, cette dernière année peut être incomplète`); }
    return { level: Math.max(0, level), why };
  }

  /** `amount` : nombre de postes, ou 1 par ligne dans les rubriques qui comptent des mouvements, appels ou listes. */
  function summarize(rows, years, today, amount) {
    const known = rows.filter((r) => amount(r) !== null);
    const live = rows.filter((r) => STATUS[statusOf(r, today)].live);
    const byYear = new Map();
    for (const r of rows) {
      const y = byYear.get(yearOf(r)) || { posts: 0, count: 0 };
      y.posts += amount(r) || 0;
      y.count += 1;
      byYear.set(yearOf(r), y);
    }
    const total = sum(known.map(amount));
    return {
      total,
      count: rows.length,
      livePosts: sum(live.map((r) => amount(r) || 0)),
      doneCount: rows.filter((r) => r.processed).length,
      liveCount: live.length,
      byYear,
      ...(() => { const stats = yearStats(years.map((y) => byYear.get(y)?.posts || 0)); return { stats, perYear: stats.mean }; })(),
    };
  }

  const bySession = (a, b) => (a.session || '9').localeCompare(b.session || '9');
  /** `coverage` : toutes les lignes lues, tous grades confondus. La moyenne d'un grade ne dépend donc pas du filtre. */
  function report(rows, today, coverage = rows, posts = true, cuts = new Set()) {
    const amount = posts ? (r) => r.posts : () => 1;
    const closed = yearIsClosed(coverage, today);
    const years = yearsFor(rows, coverage, today, cuts, closed);
    const groups = new Map();
    for (const r of rows) {
      if (!groups.has(r.gradeKey)) groups.set(r.gradeKey, { key: r.gradeKey, label: r.gradeLabel, rows: [] });
      groups.get(r.gradeKey).rows.push(r);
    }
    const rank = { medecin1: 0, pharmacien1: 1 };
    const grades = [...groups.values()]
      .map((g) => { const own = yearsFor(g.rows, coverage, today, cuts, closed); return { ...g, years: own, ...summarize(g.rows, own, today, amount) }; })
      .sort((a, b) => (rank[a.key] ?? 9) - (rank[b.key] ?? 9) || b.total - a.total);
    const regions = new Map();
    const origins = new Map();
    for (const r of rows) if (r.origin) origins.set(r.origin, (origins.get(r.origin) || 0) + (amount(r) || 0));
    for (const r of rows) if (r.region !== CENTRAL) regions.set(r.region, (regions.get(r.region) || 0) + (amount(r) || 0));
    return {
      years,
      closed,
      grades,
      all: summarize(rows, years, today, amount),
      origins,
      regions: [...regions].sort((a, b) => b[1] - a[1]),
      leadDays: median(rows.filter((r) => r.session && r.publication && r.session >= r.publication)
        .map((r) => daysBetween(r.publication, r.session))),
      // Avancement : l'ordre s'inverse, la publication suit la réunion de la CAP.
      lagDays: median(rows.filter((r) => r.session && r.publication && r.session <= r.publication)
        .map((r) => daysBetween(r.session, r.publication))),
      live: rows.filter((r) => STATUS[statusOf(r, today)].live).sort(bySession),
      listed: rows.filter((r) => statusOf(r, today) === 'listed').sort(bySession),
    };
  }

  function toCsv(rows, today) {
    const esc = (v) => {
      let s = String(v ?? '');
      if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // empêche Excel d'exécuter une formule
      return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const head = ['Session', 'Publication', 'Grade', 'Région', 'Postes', 'Statut', 'Avis', 'Titre', 'Organisateur', 'Date limite', 'Source', 'Postes sur le site'];
    const body = rows.map((r) => [r.session, r.publication, r.gradeLabel, r.region, r.posts,
      STATUS[statusOf(r, today)].label, r.href, r.title, { central: CENTRAL, regional: 'Direction régionale' }[r.origin], closingOf(r)?.date,
      r.source && `${r.source === 'notice' ? 'Avis vérifié' : 'Site seul'}${r.added === 'snapshot' ? ` (relevé du ${SNAPSHOT.read})` : r.added ? ' (non annoncé sur les pages lues)' : ''}`, r.sitePosts]);
    return '\ufeff' + [head, ...body].map((l) => l.map(esc).join(';')).join('\r\n');
  }

  return { GAP_MAX, CLOSING, CLOSING_READ, closingOf, EAP_NOTICES, sharesOf, EXAMS, CONTESTS, lastResult, admission, tally, SNAPSHOT, SHOWN, FACTS, merge, openCuts, sources, RECENT, PROFILES, NO_CORPS, CENTRAL, LINKS, REGION_NAMES: REGIONS.map((x) => x[0]), ROLE_CORPS, nextScreen, related, fullPage, historyCorps, shortTables, fullYears, yearIsClosed, detailOf, hubLinks, originOf, pageKey, fileName, setOrigins, forRole, LADDERS, ladderOf, stepOf, forGrade, inRegions, trend, yearStats, reliability, profileOf, corpsOf, decode, STATUS, NO_REGION, MONTHS, clean, norm, textOf, parseDate, parsePosts,
    findRegion, pageRegion, classify, parseDoc, isPaged, dedupe, statusOf, daysBetween, todayMorocco,
    yearOf, report, toCsv, safeUrl };
})();

/* =====================================================================
 * 2. INTERFACE
 * ===================================================================== */
/** Mots de l'interface pour chaque rubrique. */
const TEXTS = {
  concours: {
    short: 'Concours', heading: 'Concours de la Santé', one: 'concours', many: 'concours', shown: 'Postes affichés',
    group: 'Spécialité', allGroups: 'Toutes les spécialités', facet: 'Région', allFacets: 'Toutes les régions', readAll: 'Lire tous les concours',
    live: 'Encore ouverts', none: 'Aucun dépôt encore ouvert repéré.', date: 'épreuve le',
    hint: "Le tableau du site ne donne pas la date limite de dépôt. Le statut est estimé d'après la date d'épreuve : seul l'avis fait foi.",
    steps: [
      ["Choisissez l'organisateur", "Administration centrale ou directions régionales : ce sont des concours séparés, chacun avec son avis."],
      ['Repérez', 'Onglet Rapport, bloc « Encore ouverts ». Le plus urgent est en haut.'],
      ['Vérifiez la date limite', "Cliquez sur « Ouvrir l'avis ». La date limite de dépôt est dans l'avis, pas dans le tableau du site."],
      ['Préparez le dossier', "Suivez la liste des pièces de cet avis : elle peut changer d'une région à l'autre."],
      ['Comparez', 'Cliquez sur « Lire tous les concours » pour voir où les postes de votre grade sont les plus nombreux.']],
    statuses: ['open', 'likely', 'check', 'listed', 'closed', 'unknown'] },
  eap: {
    short: "Examen d'aptitude", heading: "Examens d'aptitude", one: 'examen', many: 'examens', shown: 'Postes affichés',
    group: 'Grade', allGroups: 'Tous les grades', facet: 'Corps', allFacets: 'Tous les corps', readAll: 'Lire toute la rubrique',
    live: 'Encore ouverts', none: 'Aucune inscription encore ouverte repérée.', date: 'épreuve le',
    hint: "Le tableau du site ne donne pas la date limite d'inscription. Le statut est estimé d'après la date d'épreuve : seul l'avis fait foi.",
    steps: [
      ['Choisissez le grade visé', 'Ces examens servent à changer de grade quand on est déjà en poste.'],
      ['Regardez le rythme', 'Les barres « Postes par an » montrent si votre grade revient chaque année et avec combien de postes.'],
      ['Vérifiez les conditions', "Ancienneté, pièces et date limite sont dans l'avis."]],
    statuses: ['open', 'likely', 'check', 'listed', 'closed', 'unknown'] },
  mutation: {
    short: 'Mutation', heading: 'Mutations', one: 'mouvement', many: 'mouvements', shown: 'Mouvements affichés',
    group: 'Type de mouvement', allGroups: 'Tous les types', total: 'Tous les mouvements', facet: 'Corps', allFacets: 'Tous les corps', readAll: 'Lire toute la rubrique',
    live: 'À vérifier maintenant', none: 'Aucun mouvement récent ou à venir dans les données lues.', date: 'session du',
    hint: "Le tableau ne donne pas la date de fin d'inscription. Ouvrez l'avis et le planning du mouvement.",
    steps: [
      ['Choisissez votre corps', 'Filtre « Corps » en haut du panneau.'],
      ['Repérez le bon type', "Mouvement régulier, réunion de conjoint, zone d'accès difficile ou raisons de santé : chacun a son calendrier."],
      ['Ouvrez avis et planning', "Les dates d'inscription y figurent. Les postes ouverts sont publiés dans un document à part."],
      ['Suivez le résultat', 'Le statut passe à « Résultat publié » dès que le site affiche une liste de participants ou un résultat final.']],
    statuses: ['likely', 'check', 'done', 'noresult', 'unknown'] },
  avancement: {
    short: 'Avancement au choix', heading: 'Avancement au choix', one: 'liste', many: 'listes', shown: 'Listes affichées', total: 'Toutes les listes',
    group: 'Grade', allGroups: 'Tous les grades', facet: 'Corps', allFacets: 'Tous les corps', readAll: 'Lire toute la rubrique',
    live: 'CAP à venir', none: 'Aucune CAP à venir dans les données lues.', date: 'CAP le',
    hint: 'La date affichée est celle de la réunion de la commission (CAP).',
    steps: [
      ['Cherchez votre grade', 'Filtre « Grade » en haut du panneau.'],
      ['Ouvrez la liste', "Vérifiez que votre nom y figure et que l'ancienneté est juste."],
      ['Attendez le résultat', 'Points clés : délai habituel entre la réunion de la CAP et la publication.']],
    statuses: ['soon', 'done', 'noresult', 'unknown'] },
  responsabilite: {
    short: 'Poste de responsabilité', heading: 'Postes de responsabilité', one: 'appel', many: 'appels', shown: 'Appels affichés',
    group: 'Type de poste', allGroups: 'Tous les types', total: 'Tous les appels', facet: 'Région', allFacets: 'Toutes les régions', readAll: 'Lire toute la rubrique',
    live: 'À vérifier maintenant', none: 'Aucun appel récent ou à venir dans les données lues.', date: 'session du',
    hint: "Le tableau ne donne pas la date limite de candidature. Ouvrez l'avis : seul lui fait foi.",
    steps: [
      ['Repérez les appels récents', 'Bloc « À vérifier maintenant » : appels de moins de 30 jours, sans résultat.'],
      ["Ouvrez l'avis", 'Conditions, pièces et date limite y figurent.'],
      ['Comparez les années', "Le nombre d'appels par type de poste montre lesquels se libèrent souvent."]],
    statuses: ['likely', 'check', 'done', 'noresult', 'unknown'] },
};

/** Pages connues de chaque rubrique, relevées dans le code du site et dans son texte indexé. Corps → page. */
const SITE_MAP = {
  concours: [['Administration centrale', 'Concours_Ex_C'], ['Médical', 'Concours_Ex_D_Medical_C'], ['Paramédical', 'Concours_Ex_D_ParaMedical_C'],
    ['Administratif et technique', 'Concours_Ex_D_Adminstratif_C'], ['Carte des 12 régions', 'Concours_']],
  eap: [['Dernières sessions', 'EAP_D'], ['Médical', 'EAP_D_Medical'], ['Paramédical', 'EAP_D_Paramedical'], ['Administratif et technique', 'EAP_D_D']],
  mutation: [['Derniers mouvements', 'MA_D'], ['Médical', 'MA_D_Medical'], ['Paramédical', 'MA_D_Paramedical'], ['Administratif et technique', 'MA_D_Admin'],
    ["Zone d'accès difficile", 'MA_Details']],
  avancement: [['Dernières listes', 'AAC_D'], ['Médical', 'AC_D_Medical'], ['Paramédical', 'AC_D_Paramedical'], ['Administratif et technique', 'AC_D_Admin']],
  responsabilite: [['Tous les appels', 'AC_D']],
};
/** Autres pages de la DRH : nom, page, à quoi elle sert. */
const DRH_LINKS = [
  ['E-GRH', 'E-GRH', 'Page E-GRH de la DRH'],
  ['Circulaires', 'Circulaires', 'Circulaires de la DRH'],
  ['Publications', 'Publications-DRH', 'Documents publiés par la DRH'],
  ['Plan du site', 'plan_site', 'Toutes les pages du site'],
];
/**
 * Sites officiels hors de la DRH, adresses contrôlées en décembre 2026. Quatrième valeur : métiers pour lesquels le lien passe en tête.
 * Absent volontairement : l'Ordre des médecins (cnom.ma), hébergement suspendu et certificat expiré lors du contrôle.
 */
const SITES = [
  ['Emploi public', 'https://www.emploi-public.ma/fr/', 'Concours de toutes les administrations', ['infirmier', 'technicien', 'administratif']],
  ['Médicaments (AMMPS)', 'https://www.ammps.gov.ma/recherche-medicaments', "Base nationale des médicaments de l'Agence du médicament", ['medecin', 'pharmacien', 'dentiste']],
  ['CNOPS', 'https://www.cnops.org.ma/', 'Assurance maladie des agents publics', []],
  ['Retraite (CMR)', 'https://www.cmr.gov.ma/', 'Caisse marocaine des retraites', []],
  ['Bulletin officiel', 'https://www.sgg.gov.ma/', 'Lois et décrets, au Secrétariat général du gouvernement', []],
  ['Adala', 'https://adala.justice.gov.ma', 'Textes juridiques du ministère de la Justice', []],
  ['Ministère de la Santé', 'https://www.sante.gov.ma/', 'Site du ministère', []],
];

/**
 * Recherches prêtes sur emploi-public.ma, essayées sur le site le 26/12/2026. On filtre par corps et jamais par mot-clé :
 * un mot-clé ne trouve rien dans les concours du ministère. `procedure=avis` : seulement les concours au stade de l'annonce.
 */
const EP = 'https://www.emploi-public.ma/fr/concours-liste?';
const EP_CORPS = {
  medecin: [['médecins, pharmaciens, dentistes', '9911']], pharmacien: [['médecins, pharmaciens, dentistes', '9911']], dentiste: [['médecins, pharmaciens, dentistes', '9911']],
  infirmier: [['infirmiers et techniciens de santé', '99xx']], technicien: [['techniciens', '9904'], ['adjoints techniques', '9915']],
  administratif: [['administrateurs', '9913'], ['ingénieurs et architectes', '9917']],
};
// Tanger, Fès, Rabat, Casablanca, Marrakech, Oujda, Souss-Massa, puis les GST de Laâyoune et de Souss-Massa.
const EP_HOSPITALS = [593, 63, 61, 53, 68, 246, 616, 759, 763];
const EP_REGIONS = { 'Béni Mellal-Khénifra': 1, 'Drâa-Tafilalet': 2, 'Dakhla-Oued Ed-Dahab': 3, 'Fès-Meknès': 4, 'Casablanca-Settat': 5, 'Guelmim-Oued Noun': 6,
  'Laâyoune-Sakia El Hamra': 7, 'Marrakech-Safi': 8, "L'Oriental": 9, 'Rabat-Salé-Kénitra': 10, 'Souss-Massa': 11, 'Tanger-Tétouan-Al Hoceïma': 12 };
/** [nom, adresse, précision]. Les hôpitaux restent sans filtre de corps : un avis commun à plusieurs grades n'en porte pas. */
function epLinks(role, regions = []) {
  const corps = EP_CORPS[role] || [['tous les métiers', '']];
  const url = (o, ids = []) => { const q = new URLSearchParams(o); ids.forEach((x) => q.append('establishment[]', x)); q.append('procedure', 'avis'); return EP + q; };
  const by = (c) => (c ? { corps: c } : {});
  const one = regions.length === 1 && EP_REGIONS[regions[0]];
  return [
    ...corps.map(([n, c]) => [`Ministère : ${n}`, url({ stat: 'service_etat', ...by(c) }, [16]), 'avec la date limite de dépôt']),
    ...(one ? corps.map(([n, c]) => [`Ministère, ${regions[0]} : ${n}`, url({ stat: 'service_etat', ...by(c), region: one }, [16]), 'postes de cette région']) : []),
    ['Hôpitaux universitaires et GST', url({ stat: 'etab_publics' }, EP_HOSPITALS), 'concours absents du site de la DRH'],
    ...(role ? corps.map(([n, c]) => [`Provinces et communes : ${n}`, url({ stat: 'collec', ...by(c) }), 'souvent un poste à la fois']) : []),
  ];
}
const epEmployer = (...ids) => `${EP}${new URLSearchParams([['stat', 'etab_publics'], ...ids.map((x) => ['establishment[]', x])])}`;
/**
 * Groupements sanitaires territoriaux (GST) : ils recrutent et organisent leurs propres examens, à la place de la DRH.
 * Région → [début, liens]. Sans début : le GST n'a pas encore commencé (relevé de décembre 2026). Les sites ont été lus le 26/12/2026.
 * « emploi-public.ma » seul : aucun site du GST trouvé. Quand un GST ouvre son site, ajouter son adresse ici.
 */
const GST_READ = '2026-12-26';
const GST = {
  'Tanger-Tétouan-Al Hoceïma': ['2025', [['Annonces et examens', 'https://gst-tta.ma/appels-a-candidatures/'], ['Site', 'https://gst-tta.ma/'], ['emploi-public.ma', epEmployer(593)]]],
  'Rabat-Salé-Kénitra': ['août 2026', [['Recrutement', 'https://www.gst-rsk.ma/recrutement/'], ["Examens d'aptitude", 'https://www.gst-rsk.ma/examens-aptitude-professionnelle/'], ['Site', 'https://www.gst-rsk.ma/']]],
  'Souss-Massa': ['août 2026', [['emploi-public.ma', epEmployer(616, 763)]]],
  'Laâyoune-Sakia El Hamra': ['août 2026', [['emploi-public.ma', epEmployer(759)]]],
  'Fès-Meknès': ['septembre 2026', [['Annonces et examens', 'https://gst-fm.ma/annonces/'], ['Site', 'https://gst-fm.ma/'], ['emploi-public.ma', epEmployer(63)]]],
  'Casablanca-Settat': ['septembre 2026', [['emploi-public.ma', epEmployer(53)]]],
  'Marrakech-Safi': ['', [['CHU, emploi-public.ma', epEmployer(68)]]],
  "L'Oriental": ['', [['CHU, emploi-public.ma', epEmployer(246)]]],
  'Béni Mellal-Khénifra': ['', []], 'Drâa-Tafilalet': ['', []], 'Guelmim-Oued Noun': ['', []], 'Dakhla-Oued Ed-Dahab': ['', []],
};

/** Métiers proposés : identifiant → nom, précision. */
const ROLES = {
  medecin: ['Médecin', 'Généraliste ou spécialiste'],
  pharmacien: ['Pharmacien', 'Tous les grades'],
  infirmier: ['Infirmier ou technicien de santé', 'Le site réunit ces deux métiers dans les mêmes concours'],
  technicien: ['Technicien ou adjoint technique', '2e, 3e et 4e grades : ambulancier, chauffeur, mécanique…'],
  dentiste: ['Chirurgien-dentiste', 'Tous les grades'],
  administratif: ['Administrateur, ingénieur ou architecte', 'Corps administratif et technique, hors techniciens'],
  '': ['Tout voir', 'Sans filtre de métier'],
};

function startApp() {
  'use strict';
  if (document.getElementById('drh-stats-host') || !document.body || document.contentType !== 'text/html') return;

  const HERE = location.href.split(/[?#]/)[0];
  const VERSION = '3.6.0';
  const P = Core.profileOf(HERE); // null hors des rubriques : l'assistant fonctionne quand même, sans rapport
  const T = P && TEXTS[P.id];
  const CACHE = `drh-concours-stats:v3:${P?.id}`;
  const CACHE_MS = 6 * 3600 * 1000;
  const MAX_PAGES = 100; // 54 pages connues pour les concours, plus une marge
  const pageUrl = (x) => new URL(`/Pages/${x}.aspx`, location.origin).href;
  const SEEDS = (P?.seeds || []).map(pageUrl);
  const VIEWS = { '': 'Central et régional', central: 'Administration centrale', regional: 'Directions régionales' };
  const isConcours = P?.id === 'concours';
  let hub = isConcours ? Core.hubLinks(document, HERE) : null;
  const today = Core.todayMorocco();
  const thisYear = +today.slice(0, 4);
  const state = { rows: [], scope: 'page', grade: '', role: null, mine: null, regions: [], central: true, asking: '', region: '', view: '', loaded: '', tab: 'now',
    paged: false, failed: [], empty: [], pages: 1, busy: '', note: '', open: false,
    later: [], short: [], read: [] }; // historiques non lus, tableaux coupés par le site, adresses déjà lues

  /* ---------- réglage du métier, gardé dans ce navigateur ---------- */
  const ROLE_KEY = 'drh-concours-stats:role';
  try { const v = localStorage.getItem(ROLE_KEY); if (v !== null && v in ROLES) state.role = v; } catch (_) { /* stockage refusé */ }
  function setRole(v) {
    state.role = v;
    state.asking = v ? 'grade' : ''; // le grade se demande juste après le métier
    if (state.mine?.id && Core.ladderOf(state.mine.id).role !== v || !v) saveGrade(null);
    state.grade = '';
    try { localStorage.setItem(ROLE_KEY, v); } catch (_) { /* le choix vaut pour cette page */ }
    settle();
  }

  /* ---------- réglage du grade actuel : « medecin:2 », « 0 » avant le recrutement, rien = tous ---------- */
  const GRADE_KEY = 'drh-concours-stats:grade';
  try {
    const [id, n] = (localStorage.getItem(GRADE_KEY) || '').split(':');
    const ladder = Core.ladderOf(id);
    if (state.role && id === '0') state.mine = { n: 0 };
    else if (state.role && ladder?.role === state.role && ladder.steps[n - 1]) state.mine = { id, n: +n };
  } catch (_) { /* stockage refusé */ }
  function saveGrade(mine) {
    state.mine = mine;
    state.grade = '';
    try { if (mine) localStorage.setItem(GRADE_KEY, mine.n ? `${mine.id}:${mine.n}` : '0'); else localStorage.removeItem(GRADE_KEY); } catch (_) { /* le choix vaut pour cette page */ }
  }
  const stepName = (id, n) => Core.ladderOf(id).steps[n - 1]?.[0];
  const stepText = (x) => (x ? `étape ${x.n}/${Core.ladderOf(x.id).steps.length}` : '');
  const shortGrade = () => (!state.mine ? 'tous' : state.mine.n ? `${stepName(state.mine.id, state.mine.n)}, ${stepText(state.mine)}` : 'pas encore recruté');
  const settle = () => { render(); body.scrollTop = 0; body.focus(); start(); };

  /* ---------- réglage des régions : liste vide = toutes ---------- */
  const REGIONS_KEY = 'drh-concours-stats:regions';
  try {
    const v = JSON.parse(localStorage.getItem(REGIONS_KEY));
    if (Array.isArray(v?.list)) Object.assign(state, { regions: Core.REGION_NAMES.filter((n) => v.list.includes(n)), central: v.central !== false });
  } catch (_) { /* stockage refusé */ }
  function setRegions(list, central) {
    Object.assign(state, { regions: Core.REGION_NAMES.filter((n) => list.includes(n)), central, region: '' });
    try { localStorage.setItem(REGIONS_KEY, JSON.stringify({ list: state.regions, central })); } catch (_) { /* le choix vaut pour cette page */ }
  }
  const allRegions = () => !state.regions.length && state.central;
  const shortRegions = () => (state.regions.length === 1 ? state.regions[0] : state.regions.length ? `${state.regions.length} sur ${Core.REGION_NAMES.length}` : 'toutes');
  /** Annonces du métier, du grade et des régions choisis. */
  const mineOnly = (r) => Core.forRole(r, state.role) && Core.inRegions(r, state.regions, state.central) && Core.forGrade(r, state.mine);

  /* ---------- petits outils ---------- */
  const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
  const num = (n) => (n === null || n === undefined ? '—' : nf.format(n));
  const frDate = (iso) => (iso ? iso.split('-').reverse().join('/') : '—');
  const count = (n) => plural(n, T.one, T.many);
  const amount = (n) => (P.posts ? plural(n, 'poste') : count(n));
  const cap = (t) => t[0].toUpperCase() + t.slice(1);
  const plural = (n, one, many = `${one}s`) => `${num(n)} ${Math.abs(n) >= 2 ? many : one}`;
  // Tout texte venant du site passe par des nœuds texte : jamais d'innerHTML.
  function h(tag, attrs, ...kids) {
    const el = tag.startsWith('svg:')
      ? document.createElementNS('http://www.w3.org/2000/svg', tag.slice(4))
      : document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    el.append(...kids.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false)
      .map((x) => (typeof x === 'string' ? x.replace(/ (?=[%»])/g, '\u00a0').replace(/« /g, '«\u00a0') : x)));
    return el;
  }

  /* ---------- données ---------- */
  const id = (u) => Core.pageKey(u).split('?')[0];
  let turn = 0; // une nouvelle lecture annule la précédente
  function readPage() {
    turn++;
    const rows = Core.parseDoc(document, HERE);
    state.rows = Core.dedupe(Core.setOrigins(rows, hub));
    state.view = '';
    state.paged = Core.isPaged(document) && Core.fullPage(HERE) === HERE;
    state.scope = 'page';
    state.pages = 1;
    state.failed = [];
    state.empty = [];
    state.note = '';
    state.regionsRead = 0;
    state.read = [id(HERE)];
    state.short = Core.shortTables(document, HERE, state.rows);
    state.later = historiesOf(linksOf(document, HERE), HERE);
    if (state.paged) state.later.unshift({ url: HERE, region: Core.pageRegion(HERE), corps: null, self: true }); // écrans suivants de cette page
  }

  function linksOf(doc, base) {
    return [...doc.querySelectorAll(Core.LINKS)]
      .map((a) => Core.safeUrl(a.getAttribute('href'), base)?.split(/[?#]/)[0])
      .filter((u) => u && new URL(u).host === location.host && Core.profileOf(u) === P // on reste dans la rubrique
        && !P.skip?.test(Core.fileName(u).toLowerCase()));
  }
  /** Pages « Toutes les Sessions » citées par une page, avec la région de cette page. */
  function historiesOf(links, base, region = Core.pageRegion(base)) {
    const seen = new Set([id(base)]);
    const full = Core.fullPage(base);
    return [...(full === base ? [] : [full]), ...links].filter((u) => Core.historyCorps(u) && !seen.has(id(u)) && seen.add(id(u)))
      .map((url) => ({ url, region, corps: Core.historyCorps(url) }));
  }
  /** Un médecin n'a pas besoin de l'historique des ingénieurs : on lit trois fois moins de pages. */
  const needed = (corps) => !corps || !state.role || corps === Core.ROLE_CORPS[state.role];

  const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
  /** Deux requêtes en même temps au plus, toutes lectures confondues : le serveur est souvent fragile. */
  let free = 2;
  const waiting = [];
  async function slot(fn) {
    if (free) free--; else await new Promise((ok) => waiting.push(ok));
    try { return await fn(); } finally { if (waiting.length) waiting.shift()(); else free++; }
  }
  /** Une panne passagère est fréquente sur ce site : on réessaie une fois. `form` : champs à envoyer pour l'écran suivant. */
  async function load(url, profile = P, form = null) {
    try { return await slot(() => loadOnce(url, profile, form)); } catch (e) {
      if (!/HTTP 5|fetch|network|load failed/i.test(e.message)) throw e;
      await pause(1000);
      return slot(() => loadOnce(url, profile, form));
    }
  }
  /** Lit une page. L'adresse finale compte : une redirection vers l'accueil n'est pas la page demandée. */
  async function loadOnce(url, profile, form) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 30000);
    try {
      const res = await fetch(url, { credentials: 'same-origin', signal: ctl.signal, ...(form && { method: 'POST', body: form }) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (Core.profileOf(res.url || url) !== profile) throw new Error('redirigée');
      return new DOMParser().parseFromString(await res.text(), 'text/html');
    } catch (e) {
      throw e.name === 'AbortError' ? new Error('délai dépassé') : e;
    } finally { clearTimeout(timer); }
  }
  const MAX_SCREENS = 30;
  /**
   * Lit une page et, si sa liste est découpée, ses écrans suivants, l'un après l'autre.
   * `rest` : il reste des lignes que l'on n'a pas pu lire.
   */
  async function loadRows(url, profile, region, wantAll = () => true) {
    let doc = await load(url, profile);
    const first = doc;
    const rows = Core.parseDoc(doc, url, profile, region);
    const key = (x) => [x.session, x.publication, x.gradeKey, x.title, x.posts, x.href].join('|');
    const seen = new Set(rows.map(key));
    let form = wantAll(rows) ? Core.nextScreen(doc) : null;
    let rest = !form && Core.isPaged(doc);
    for (let i = 0; form; i++) {
      rest = true;
      if (i >= MAX_SCREENS) break;
      await pause(200);
      try { doc = await load(url, profile, form); } catch (_) { break; } // les écrans déjà lus restent utiles
      const more = Core.parseDoc(doc, url, profile, region).filter((x) => !seen.has(key(x)));
      if (!more.length) break; // le site renvoie le même écran : on n'insiste pas
      more.forEach((x) => seen.add(key(x)));
      rows.push(...more);
      form = Core.nextScreen(doc);
      rest = false;
    }
    return { doc: first, rows, rest };
  }
  /**
   * Dernière bonne lecture de chaque page de la rubrique, gardée d'une visite à l'autre. Une panne ne l'efface jamais : elle la remplace
   * à l'écran, avec sa date. Une liste qui perd plus de la moitié de ses lignes n'est crue qu'à la deuxième lecture identique.
   */
  const COPIES = `drh-concours-stats:copies:v3:${P?.id}`;
  let copies = null;
  async function readSure(url, region) {
    if (!copies) { try { copies = JSON.parse(localStorage.getItem(COPIES)) || {}; } catch (_) { copies = {}; } }
    const old = Array.isArray(copies[id(url)]?.rows) ? copies[id(url)] : null;
    const write = (c) => { copies[id(url)] = c; try { localStorage.setItem(COPIES, JSON.stringify(copies)); } catch (_) { /* quota : la lecture vaut pour cette page */ } };
    let page = { rows: [] };
    let why = '';
    try {
      page = await loadRows(url, P, region);
      const n = page.rows.length;
      if (old && !n) why = 'rien de reconnu';
      else if (old && page.rest && n < old.rows.length) why = 'écrans suivants non lus';
      else if (old && old.rows.length >= 10 && n < old.rows.length / 2 && old.low !== n) { why = `${n} lignes au lieu de ${old.rows.length}`; write({ ...old, low: n }); }
    } catch (e) { if (!old) throw e; why = e.message; }
    if (why) return { rows: [...page.rows, ...old.rows.map((r) => ({ ...r }))], links: old.links, short: old.short, rest: false, at: old.at, why };
    const got = { rows: page.rows, links: linksOf(page.doc, url), short: Core.shortTables(page.doc, url, page.rows), rest: page.rest, doc: page.doc };
    if (got.rows.length && !(old && got.rest)) write({ at: Date.now(), rows: got.rows.map((r) => ({ ...r })), links: got.links, short: got.short });
    return got;
  }
  /** Deux lectures à la fois, avec une pause : on ménage un serveur souvent fragile. `queue` peut grandir en route. */
  async function crawl(queue, visit) {
    let running = 0;
    const worker = async () => {
      while (queue.length || running) {
        const item = queue.shift();
        if (!item) { await new Promise((r) => setTimeout(r, 50)); continue; }
        running++;
        try { await visit(item); } finally { running--; }
        await new Promise((r) => setTimeout(r, 200));
      }
    };
    await Promise.all([worker(), worker()]);
  }
  const say = (text) => { // sans tout redessiner : le lecteur garde sa position
    const el = head.querySelector('[aria-live]');
    if (el) el.textContent = text;
  };
  const cached = (key) => {
    try { const c = JSON.parse(sessionStorage.getItem(`${CACHE}:${key}`)); return c && Date.now() - c.at < CACHE_MS ? c.data : null; } catch (_) { return null; }
  };
  const keep = (key, data) => { try { sessionStorage.setItem(`${CACHE}:${key}`, JSON.stringify({ at: Date.now(), data })); } catch (_) { /* quota */ } };

  /**
   * Le site montre seulement les dernières sessions : on complète avec les historiques utiles au métier choisi.
   * Lancé quand on affiche le rapport ou les données, et à chaque changement de métier.
   */
  const keyOf = (x) => (x.self ? `${id(x.url)}#suite` : id(x.url));
  async function readLater() {
    if (!P || state.busy || state.role === null) return;
    const mine = ++turn;
    const asked = new Set(state.read);
    const wanted = (x) => needed(x.corps) && !asked.has(keyOf(x)) && asked.add(keyOf(x));
    const todo = state.later.filter(wanted);
    if (!todo.length) return;
    let total = todo.length;
    let done = 0;
    const got = [];
    const ok = [];
    const failed = [];
    const short = [];
    let paged = state.paged;
    const progress = () => { state.note = `Lecture de l'historique : ${done} / ${total}…`; if (onSection()) say(state.note); };
    progress();
    await crawl(todo, async (x) => {
      if (mine !== turn) return;
      try {
        let data = cached(`h:${keyOf(x)}`);
        if (!data) {
          const page = await readSure(x.url, x.region);
          if (!page.rows.length) throw new Error('rien de reconnu');
          data = { rows: page.rows, rest: page.rest, short: x.self ? [] : page.short,
            more: x.self ? [] : historiesOf(page.links, x.url, x.region).filter((y) => y.corps === x.corps) };
          if (page.why) failed.push({ url: x.url, why: page.why, at: page.at }); else keep(`h:${keyOf(x)}`, data);
        }
        got.push(...data.rows);
        short.push(...data.short);
        ok.push(keyOf(x));
        if (x.self) paged = data.rest; else paged = paged || data.rest;
        const more = data.more.filter(wanted); // MA_D → MA_D_Medical → MA_D_Medical_Ts
        total += more.length;
        todo.push(...more);
      } catch (e) { failed.push({ url: x.url, why: e.message }); }
      done++;
      if (mine === turn) progress();
    });
    if (mine !== turn) return;
    state.note = '';
    state.rows = Core.dedupe(Core.setOrigins([...state.rows, ...got], hub));
    state.read.push(...ok);
    state.short.push(...short);
    state.paged = paged;
    const tried = new Set([...failed.map((f) => id(f.url)), ...ok]);
    state.failed = drop([...state.failed.filter((f) => !tried.has(id(f.url))), ...failed]);
    state.pages += ok.filter((k) => !k.endsWith('#suite')).length;
    if (state.scope === 'all') save();
    if (onSection()) render();
  }
  /** Hors concours, une page d'historique muette n'est pas une perte si sa jumelle (avec ou sans « _Ts ») a répondu. */
  const drop = (list) => list.filter((f) => {
    const corps = Core.historyCorps(f.url);
    return isConcours || !corps || !state.rows.some((x) => x.corps === corps && id(x.page) !== id(f.url) && Core.historyCorps(x.page) === corps);
  });
  const save = () => { // un résultat incomplet n'est pas gardé : le prochain clic réessaiera
    const { rows, paged, failed, empty, regionsRead, pages, later, short, read } = state;
    if (!failed.length) keep(state.loaded, { rows, paged, failed, empty, regionsRead, pages, later, short, read });
  };

  const quiet = (url) => !!P.quiet?.test(Core.fileName(url).toLowerCase());
  /** `view` : ne lire que les pages d'un organisateur (« '' » : tout). */
  async function readAll(force, view = '') {
    if (state.busy) return;
    if (!force) {
      const own = cached(view);
      const data = own || cached('');
      if (data) {
        turn++;
        Object.assign(state, data, { scope: 'all', region: '', note: '', view, loaded: own ? view : '' });
        render();
        readLater();
        return;
      }
    }
    turn++;
    state.note = '';
    const seen = new Set([id(HERE)]);
    const queue = [];
    const later = new Map();
    const regionOf = new Map(); // historique → région de la page qui le cite
    const failed = [];
    const empty = [];
    let done = 0;
    let total = 0;
    const wanted = (u) => { const o = view && Core.originOf(u, hub); return !o || o === view; };
    const add = (url, region) => {
      if (region && !regionOf.has(id(url))) regionOf.set(id(url), region);
      if (!wanted(url) || seen.has(id(url))) return;
      const corps = Core.historyCorps(url);
      if (!needed(corps)) { if (!later.has(id(url))) later.set(id(url), { url, region, corps }); return; }
      seen.add(id(url));
      if (queue.length + done >= MAX_PAGES) failed.push({ url, why: `au-delà de ${MAX_PAGES} pages` }); else { queue.push(url); total++; }
    };
    const hubUrls = () => Object.values(hub || {}).filter((u) => u && Core.profileOf(u) === P && new URL(u).host === location.host);

    let rows = [];
    const rest = new Map(); // pages dont la liste n'a pas été lue jusqu'au bout
    const short = [];
    const read = [];
    const hint = (url) => Core.pageRegion(url) || regionOf.get(id(url)) || null;
    const visit = ({ doc, rows: list, rest: more, links, short: cut }, url) => {
      const region = hint(url);
      const found = Core.setOrigins(list, hub);
      if (!read.includes(id(url))) read.push(id(url));
      rest.set(id(url), more);
      if (isConcours && !hub && doc) { hub = Core.hubLinks(doc, url); hubUrls().forEach((u) => add(u)); }
      short.push(...cut);
      if (!found.length && id(url) !== id(HERE) && !quiet(url) && (!isConcours || region || Core.originOf(url, hub) === 'central')) empty.push(url);
      rows = rows.concat(found);
      links.forEach((u) => add(u, Core.historyCorps(u) ? region : null));
    };
    const cutHere = Core.isPaged(document) && Core.fullPage(HERE) === HERE;
    const first = Core.parseDoc(document, HERE, P, hint(HERE));
    visit({ doc: document, rows: first, rest: cutHere, links: linksOf(document, HERE), short: Core.shortTables(document, HERE, first) }, HERE);
    if (cutHere) { queue.push(HERE); total++; } // relue pour obtenir ses écrans suivants
    [...hubUrls(), ...SEEDS].forEach((u) => add(u));
    const progress = () => { state.busy = `Lecture du site : ${done} / ${total} pages…`; if (onSection()) say(state.busy); };
    progress();
    render();
    await crawl(queue, async (url) => {
      // Les pages de liens ne portent que des adresses déjà connues : leur panne n'enlève aucune ligne.
      try { const page = await readSure(url, hint(url)); visit(page, url); if (page.why) failed.push({ url, why: page.why, at: page.at }); } catch (e) { if (!quiet(url)) failed.push({ url, why: e.message }); }
      done++;
      progress();
    });

    const kept = Core.setOrigins(rows, hub).filter((x) => !view || !x.origin || x.origin === view);
    const regionsRead = new Set(read.filter((u) => u.includes('/concoursregion/')).map(Core.pageRegion).filter(Boolean)).size;
    state.rows = Core.dedupe(kept);
    Object.assign(state, { paged: [...rest.values()].some(Boolean), failed: drop(failed), empty: drop(empty.map((url) => ({ url }))).map((x) => x.url), regionsRead, pages: read.length, short, read,
      later: [...later.values()].map((x) => ({ ...x, region: regionOf.get(id(x.url)) || null })),
      scope: 'all', region: '', busy: '', view: force ? state.view : view, loaded: view });
    save();
    render();
    readLater(); // le métier a pu changer pendant la lecture
  }
  /** Tableaux coupés dont l'historique manque encore : leur première année n'est pas sûre. */
  const cuts = () => Core.openCuts(new Set(state.short.filter((x) => !state.read.includes(id(x.url))).map((x) => x.unit)), state.rows);
  /**
   * Lignes du rapport : le site, complété et corrigé par l'instantané et les avis relus (`Core.merge`). Tous les chiffres de la page partent d'ici.
   * Une page de région, du niveau central ou d'un seul corps n'est complétée que pour elle-même.
   */
  let merged = { from: null };
  function merge() {
    if (merged.from === state.rows && merged.scope === state.scope) return merged.rows;
    const page = state.scope === 'page' && P;
    const corps = page && Core.historyCorps(HERE);
    const region = page && isConcours && Core.pageRegion(HERE);
    const origin = page && isConcours && Core.originOf(HERE, hub);
    const keep = (r) => (!corps || r.corps === corps) && (region ? r.region === region : !origin || r.origin === origin);
    merged = { from: state.rows, scope: state.scope, rows: Core.merge(state.rows, keep) };
    return merged.rows;
  }

  /** Une page de région ou du niveau central a été ouverte exprès : le choix des régions ne la vide pas. */
  const inPlace = (r) => (isConcours && state.scope === 'page' && !!(Core.pageRegion(HERE) || Core.originOf(HERE, hub))) || Core.inRegions(r, state.regions, state.central);
  const inScope = (r) => (!state.region || r.region === state.region) && (!state.view || r.origin === state.view) && inPlace(r);
  /** « Pour votre grade » n'a de sens que là où les lignes portent un grade d'accès, et s'il reste une étape au-dessus. */
  const mineRows = () => (state.mine?.n && /^(eap|avancement)$/.test(P?.id) ? merge().filter((r) => Core.stepOf(r) && Core.forRole(r, state.role) && Core.forGrade(r, state.mine)) : []);
  /** Filtre de grade affiché : le choix fait à la main, sinon celui du grade actuel, sinon tout. */
  const gradePick = () => state.grade || (mineRows().length ? 'mine' : 'all');
  const visible = () => { const g = gradePick(); return merge().filter((r) => inScope(r) && Core.forRole(r, state.role)
    && (g === 'all' || (g === 'mine' ? Core.forGrade(r, state.mine) : r.gradeKey === g))); };

  /* ---------- blocs ---------- */
  const tile = (label, value, note) => h('div', { class: 'tile' },
    h('div', { class: 'lab' }, label), h('div', { class: 'val' }, value), h('div', { class: 'note' }, note));

  function chip(r) {
    const k = Core.statusOf(r, today);
    return h('span', { class: `chip ${k}` }, h('i', { 'aria-hidden': 'true' }, Core.STATUS[k].icon), Core.STATUS[k].label);
  }

  // La couleur suit la profession, jamais le rang ; les autres rubriques n'ont qu'une série par graphique.
  const color = (key) => (/^medecin/.test(key) ? 'var(--s1)' : /^pharmacien/.test(key) ? 'var(--s2)' : /^dentiste/.test(key) ? 'var(--s3)'
    : P.posts ? 'var(--s0)' : 'var(--s1)');

  /** Sous un graphique : d'où viennent ses postes. */
  function sourceLine(rows) {
    if (!P.posts) return null;
    const { notice, site } = Core.sources(rows);
    return `Source : ${!notice.count ? 'site seul, sans contrôle des avis' : !site.count ? 'avis officiels vérifiés' : `avis officiels vérifiés pour ${plural(notice.posts, 'poste')}, site seul pour ${num(site.posts)}`}.`;
  }
  /** Ce que l'instantané et les avis changent par rapport à la page du site. */
  function sourceNote(rows) {
    if (!P.posts) return null;
    const { snapshot, unlisted, fixed } = Core.sources(rows);
    const parts = [fixed.length > 0 && `Quand l'avis et le site diffèrent, l'avis est retenu : ${fixed.slice(0, 3).map((r) => `${r.gradeLabel} du ${frDate(r.session)}, ${num(r.posts)} et non ${num(r.sitePosts)}`).join(' ; ')}${fixed.length > 3 ? ` ; et ${fixed.length - 3} autres` : ''}. `,
      snapshot.count > 0 && `${plural(snapshot.count, T.one, T.many)} de plus (${plural(snapshot.posts, 'poste')}) ${snapshot.count > 1 ? 'viennent' : 'vient'} du relevé du ${frDate(Core.SNAPSHOT.read)}, car les pages lues ne ${snapshot.count > 1 ? 'les' : 'le'} montrent pas. `,
      unlisted.count > 0 && `${plural(unlisted.count, T.one, T.many)} (${plural(unlisted.posts, 'poste')}) ${unlisted.count > 1 ? 'figurent' : 'figure'} seulement dans un avis. `].filter(Boolean);
    return parts.length > 0 && h('p', { class: 'hint' }, parts);
  }
  /** Un graphique par grade : médecins et pharmaciens n'ont pas la même échelle. */
  function yearChart(g, years, covered) {
    const W = 460, H = 150, top = 22, base = 122;
    const max = Math.max(1, g.perYear || 0, ...years.map((y) => g.byYear.get(y)?.posts || 0));
    const y = (v) => base - (v / max) * (base - top);
    const plot = W - (g.perYear === null ? 0 : 74); // place réservée au libellé de la moyenne
    const band = plot / years.length;
    const bw = Math.min(24, band * 0.6);
    const svg = h('svg:svg', { viewBox: `0 0 ${W} ${H}`, role: 'img',
      'aria-label': `${g.label}, par an : ${years.map((yy) => `${yy} : ${g.byYear.get(yy)?.posts || 0}`).join(', ')}` });
    const caps = h('svg:g', { 'pointer-events': 'none' }); // dessinés en dernier, au-dessus de la ligne de moyenne
    svg.append(h('svg:line', { x1: 0, x2: plot, y1: base, y2: base, class: 'axis' }));
    years.forEach((yy, i) => {
      const d = g.byYear.get(yy) || { posts: 0, count: 0 };
      const cx = band * i + band / 2;
      const x = cx - bw / 2;
      const t = y(d.posts);
      const r = Math.min(4, base - t);
      const partial = !covered.includes(yy);
      const tip = `${yy}${partial && d.count ? ' (incomplète)' : ''} : ${amount(d.posts)}${P.posts ? `, ${count(d.count)}` : ''}`;
      const grp = h('svg:g', { class: 'bar', tabindex: '0', 'data-tip': tip });
      grp.append(h('svg:rect', { x: band * i, y: 0, width: band, height: H, fill: 'transparent' }));
      if (d.posts) {
        grp.append(h('svg:path', { fill: color(g.key), opacity: partial ? 0.55 : 1,
          d: `M${x},${base}V${t + r}Q${x},${t} ${x + r},${t}H${x + bw - r}Q${x + bw},${t} ${x + bw},${t + r}V${base}Z` }));
      }
      // « – » : le site n'affiche rien cette année-là. « 0 » : d'autres concours ont eu lieu, mais pas pour ce grade.
      caps.append(h('svg:text', { x: cx, y: t - 6, class: 'cap' }, d.count || !partial ? num(d.posts) : '–'));
      grp.append(h('svg:text', { x: cx, y: base + 16, class: 'tick' }, `${yy}${partial && d.count ? '*' : ''}`));
      svg.append(grp);
    });
    if (g.perYear !== null) {
      const ay = y(g.perYear);
      svg.append(h('svg:line', { x1: 0, x2: plot, y1: ay, y2: ay, class: 'avg' }),
        h('svg:text', { x: plot + 6, y: ay + 4, class: 'avgt' }, `moy. ${num(g.perYear)}`));
    }
    svg.append(caps);
    return h('figure', null, h('figcaption', null, h('span', { class: 'dot', style: `background:${color(g.key)}` }), g.label), svg, g.rows && sourceLine(g.rows) && h('div', { class: 'hint' }, sourceLine(g.rows)));
  }

  function regionBars(list) {
    const max = Math.max(1, ...list.map((x) => x[1]));
    return h('div', { class: 'hbars' }, list.map(([name, v]) => h('div', { class: 'hb', tabindex: '0', 'data-tip': `${name} : ${amount(v)}` },
      h('span', null, name),
      h('div', null, h('b', { style: `width:${(v / max) * 82}%` }), h('em', null, num(v))))));
  }

  const listOf = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} et ${a[a.length - 1]}` : a[0]);
  const range = (st) => (st.min === null ? '—' : st.min === st.max ? num(st.min) : `${num(st.min)} – ${num(st.max)}`);

  /** L'essentiel en phrases courtes, avant tout chiffre. */
  function brief(rep) {
    const out = [];
    const st = rep.all.stats;
    const val = (y) => rep.all.byYear.get(y)?.posts || 0;
    const live = rep.all;
    out.push(!live.liveCount ? T.none : P.posts ? [h('strong', null, plural(live.livePosts, 'poste')), ` à vérifier maintenant, dans ${count(live.liveCount)}.`]
      : [h('strong', null, count(live.liveCount)), ' à vérifier maintenant.']);
    if (rep.listed.length) {
      const next = rep.listed[0].session;
      const posts = rep.listed.reduce((t, x) => t + (x.posts || 0), 0);
      out.push(['Dépôt clos, épreuve à venir : ', h('strong', null, plural(posts, 'poste')), `, ${rep.listed.every((x) => x.session === next) ? 'le' : 'à partir du'} ${frDate(next)}.`]);
    }
    const ends = `${rep.years[0]} à ${rep.years[st.n - 1]}`;
    if (st.n === 1) out.push(`Une seule année complète : ${amount(st.mean)} en ${rep.years[0]}.`);
    else if (st.n && st.max === 0) out.push(`Rien n'a été proposé pour ce choix de ${ends}.`);
    else if (st.n === 2) out.push(`Deux années complètes : ${amount(val(rep.years[0]))} en ${rep.years[0]}, ${num(val(rep.years[1]))} en ${rep.years[1]}. Trop peu pour parler d'année typique.`);
    else if (st.n && st.median === 0) out.push([`De ${ends}, `, h('strong', null, `${rep.years.filter((y) => val(y)).length} année${rep.years.filter((y) => val(y)).length > 1 ? 's' : ''} sur ${st.n}`), ` avec des ${P.posts ? 'postes' : T.many} : ${listOf(rep.years.filter((y) => val(y)).map((y) => `${num(val(y))} en ${y}`))}.`]);
    else if (st.n) out.push(['Une année typique : ', h('strong', null, amount(st.median)), st.min === st.max ? '.' : `, entre ${num(st.min)} et ${num(st.max)} selon les années.`]);
    const now = val(thisYear);
    if (now && !rep.years.includes(thisYear)) out.push(`${thisYear}, année en cours : ${amount(now)} jusqu'ici.`);
    if (st.spike >= 0 && st.median > 0) out.push(`Méfiez-vous de la moyenne (${num(st.mean)}) : l'année ${rep.years[st.spike]} la fait monter à elle seule.`);
    if (rep.regions.length > 1 && rep.all.total) {
      const total = rep.regions.reduce((a, x) => a + x[1], 0);
      const [name, v] = rep.regions[0];
      if (v) out.push([`${T.facet} en tête : `, h('strong', null, name), `, ${Math.round((v / total) * 100)} % ${P.posts ? 'des postes' : 'du total'}${isConcours && rep.origins.get('central') ? ' régionaux' : ''}.`]);
    }
    return out;
  }

  /** Pour aller plus loin : chaque affirmation dit sur quoi elle repose. */
  function insights(rows, rep) {
    const out = [];
    const st = rep.all.stats;
    if (st.trend?.clear) {
      out.push(`Tendance : ${st.trend.slope > 0 ? 'hausse' : 'baisse'} d'environ ${amount(Math.abs(st.trend.slope))} par an. Un ordre aussi net serait rare par hasard (${num(st.trend.p * 100)} %, test de Mann-Kendall).`);
    } else if (st.n && st.max > 0) {
      out.push(st.trend ? `Tendance : aucune de nette sur ${st.n} ans. Les écarts entre années peuvent venir du hasard.` : `Tendance : impossible à juger avec ${plural(st.n, 'année')}. Il en faut au moins 4.`);
    }
    if (st.cover && st.min !== st.max) {
      out.push(`Repère pour une année à venir : entre ${num(st.min)} et ${amount(st.max)}. Cet intervalle a ${Math.round(st.cover * 100)} % de chances de tomber juste, si les années à venir ressemblent aux ${st.n} passées.`);
    }
    if (rep.regions.length >= 5) {
      const total = rep.regions.reduce((a, x) => a + x[1], 0);
      const top = rep.regions.slice(0, 3);
      if (total) out.push(`Concentration : ${listOf(top.map((x) => x[0]))} réunissent ${Math.round((top.reduce((a, x) => a + x[1], 0) / total) * 100)} % ${P.posts ? 'des postes' : 'du total'}.`);
    }
    if (P.posts && rep.leadDays) {
      out.push(`Temps de préparation : l'épreuve a lieu ${plural(Math.round(rep.leadDays), 'jour')} après la publication (médiane). Le dépôt ferme encore plus tôt.`);
    } else if (P.id === 'mutation' && rep.leadDays) {
      out.push(`Délai : la session a lieu ${plural(Math.round(rep.leadDays), 'jour')} après la publication (médiane).`);
    } else if (P.id === 'avancement' && rep.lagDays) {
      out.push(`Délai : la publication suit la CAP de ${plural(Math.round(rep.lagDays), 'jour')} (médiane).`);
    }
    if (!P.posts && rows.length) out.push(`Résultat affiché pour ${num(rep.all.doneCount)} ${T.many} sur ${num(rows.length)}.`);
    return out;
  }

  const MONTH_NAMES = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  /** Quand les épreuves ont-elles lieu ? Utile pour s'organiser. */
  function monthChart(rows) {
    const n = Array(12).fill(0);
    rows.forEach((x) => { if (x.session) n[+x.session.slice(5, 7) - 1]++; });
    if (n.reduce((a, b) => a + b) < 5) return null; // trop peu pour montrer une saison
    const W = 460, base = 84, top = 20, band = W / 12, bw = 22, max = Math.max(...n);
    const svg = h('svg:svg', { viewBox: `0 0 ${W} 108`, role: 'img', 'aria-label': `${cap(T.many)} par mois : ${n.map((v, i) => `${MONTH_NAMES[i]} ${v}`).join(', ')}` },
      h('svg:line', { x1: 0, x2: W, y1: base, y2: base, class: 'axis' }));
    n.forEach((v, i) => {
      const x = band * i + (band - bw) / 2;
      const t = base - (v / max) * (base - top);
      svg.append(h('svg:g', { class: 'bar', tabindex: '0', 'data-tip': `${cap(MONTH_NAMES[i])} : ${count(v)}` },
        h('svg:rect', { x: band * i, y: 0, width: band, height: 108, fill: 'transparent' }),
        v > 0 && h('svg:path', { fill: 'var(--s1)', d: `M${x},${base}V${t + 4}Q${x},${t} ${x + 4},${t}H${x + bw - 4}Q${x + bw},${t} ${x + bw},${t + 4}V${base}Z` }),
        v > 0 && h('svg:text', { x: x + bw / 2, y: t - 6, class: 'cap' }, v),
        h('svg:text', { x: x + bw / 2, y: base + 16, class: 'tick' }, MONTH_NAMES[i][0].toUpperCase())));
    });
    return [h('h3', null, `Mois des ${P.posts ? 'épreuves' : 'sessions'}`), h('figure', null, svg),
      h('p', { class: 'hint' }, `Nombre de ${T.many} par mois, toutes années réunies.`)];
  }

  const fileOf = (u) => Core.decode(u).split('/').pop().replace(/\.aspx$/i, '');
  function warnings(rows) {
    const w = [];
    const missing = rows.filter((r) => r.posts === null).length;
    const guessed = rows.filter((r) => r.guessed).length;
    const undated = rows.filter((r) => !r.session).length;
    const lost = state.failed.filter((f) => !f.at);
    const saved = state.failed.filter((f) => f.at);
    if (lost.length) w.push(`${plural(lost.length, 'page')} non lue(s) : totaux incomplets. ${lost.map((f) => `${fileOf(f.url)} (${f.why})`).join(', ')}.`);
    if (saved.length) w.push(`${plural(saved.length, 'page')} mal lue(s) aujourd'hui, complétée(s) par votre dernière bonne copie : ${saved.map((f) => `${fileOf(f.url)}, copie du ${new Date(f.at).toLocaleDateString('fr-FR')} (${f.why})`).join(', ')}.`);
    if (state.empty.length) w.push(`Rien de reconnu sur : ${state.empty.map(fileOf).join(', ')}.`);
    const last = rows.map((r) => r.session || r.publication).sort().pop();
    if (last && Core.daysBetween(last, today) > 365) w.push(`Date la plus récente lue : ${frDate(last)}. Cette partie du site n'est peut-être plus mise à jour : cherchez aussi les avis récents ailleurs.`);
    if (state.paged) w.push("Une liste du site est découpée en plusieurs écrans, et tous n'ont pas pu être lus : les anciennes lignes manquent.");
    if (P.posts && missing) w.push(`${count(missing)} sans nombre de postes lisible : non compté(s) dans les totaux.`);
    const orphans = isConcours && state.scope === 'all' ? rows.filter((r) => !r.origin).length : 0;
    if (orphans) w.push(`${count(orphans)} sans organisateur identifiable : visible(s) seulement dans « ${VIEWS['']} ».`);
    if (undated) w.push(`${count(undated)} sans date de session : classé(s) par date de publication.`);
    if (guessed) w.push(`${plural(guessed, 'ligne')} lue(s) sans en-tête de colonne : à contrôler dans l'onglet Données.`);
    return w;
  }

  /** Une annonce, avec de quoi décider : où, combien de postes, dans combien de temps, quel lien. */
  /** « 352 admis pour 462 postes » */
  const admitted = (x) => `${plural(x.admitted, 'admis', 'admis')} pour ${plural(x.posts, 'poste')}`;
  /** Nombre affiché par le site quand l'avis en donne un autre, sinon ''. */
  const onSite = (r) => (r.sitePosts === undefined ? '' : r.sitePosts === null ? 'non indiqué' : num(r.sitePosts));
  function item(r, mixed = false) {
    const last = Core.lastResult(r);
    const X = TEXTS[r.kind];
    const listed = Core.statusOf(r, today) === 'listed';
    const end = Core.closingOf(r);
    const posts = Core.PROFILES.find((x) => x.id === r.kind).posts;
    const open = (href, text) => href && out(href, text);
    return h('li', null,
      h('div', null, h('strong', null, r.gradeLabel), Core.stepOf(r) && h('span', { class: 'hint' }, ` ${stepText(Core.stepOf(r))}`), r.region !== Core.NO_REGION && !/^(eap|avancement)$/.test(r.kind) && ` · ${r.region}`, mixed && isNew(r) && h('span', { class: 'new' }, 'Nouveau')),
      (mixed || r.title) && h('div', { class: 'hint' }, [mixed && X.short, r.title].filter(Boolean).join(' · ')),
      Core.sharesOf(r) && h('div', { class: 'hint' }, `Postes par employeur : ${Core.sharesOf(r)}.`),
      last && h('div', { class: 'hint' }, `Dernier résultat connu (${frDate(last.session)}) : ${admitted(last)}.`),
      h('div', { class: 'meta' }, !listed && chip(r),
        posts && h('span', null, r.posts === null ? 'postes : ?' : plural(r.posts, 'poste'), onSite(r) && ` (site : ${onSite(r)})`),
        h('span', null, end && !listed ? `dépôt jusqu'au ${frDate(end.date)}, ${X.date} ${frDate(r.session)}` : `${X.date} ${frDate(r.session)}${r.session > today ? ` (dans ${Core.daysBetween(today, r.session)} j)` : ''}`),
        listed && open(r.listHref, 'Liste des candidats'),
        open(r.href, listed ? 'Avis' : "Ouvrir l'avis"),
        !listed && open(end?.href, 'Fiche emploi-public.ma')));
  }
  const closingNote = `Les dates limites viennent des avis et d'emploi-public.ma (relevé du ${frDate(Core.CLOSING_READ)}). Sans date affichée, le statut est une estimation. Seul l'avis fait foi.`;
  /** Concours médicaux : postes, convoqués par poste et admis, par année, région et métier. Le site ne donne que les postes. */
  function contestResults(rows) {
    if (!isConcours) return null;
    const list = factsIn(rows);
    if (!list.length) return null;
    const all = Core.tally(list);
    const hidden = list.filter((x) => x.unlisted).length;
    const rate = (t) => (t.perPost === null ? '—' : `${num(Math.round(t.perPost * 10) / 10)}${t.partialInvited ? '*' : ''}`);
    const got = (t) => (t.admitted === null ? '—' : `${num(t.admitted)} / ${num(t.resultPosts)}${t.partialAdmitted ? '*' : ''}`);
    const by = (title, key, order) => {
      const groups = [...new Set(list.map(key))].map((name) => [name, Core.tally(list.filter((x) => key(x) === name))]).sort(order);
      return h('div', { class: 'scroll' }, h('table', { class: 'contests' },
        h('thead', null, h('tr', null, [title, 'Concours', 'Postes', 'Convoqués par poste', 'Admis / postes'].map((t) => h('th', { scope: 'col' }, t)))),
        h('tbody', null, groups.map(([name, t]) => h('tr', null, h('th', { scope: 'row' }, name), h('td', null, num(t.count)), h('td', null, num(t.posts)), h('td', null, rate(t)), h('td', null, got(t)))))));
    };
    const several = (key) => new Set(list.map(key)).size > 1;
    const byPosts = (a, b) => b[1].posts - a[1].posts;
    return [h('h3', null, 'Concours vérifiés : convoqués et admis'),
      h('p', null, [`${plural(list.length, 'concours', 'concours')}, ${plural(all.posts, 'poste')}`, all.perPost !== null && `, ${rate(all)} convoqué${all.perPost >= 2 ? 's' : ''} par poste`,
        all.admitted !== null && `, ${plural(all.admitted, 'admis', 'admis')} pour ${plural(all.resultPosts, 'poste')} au résultat publié`, '.']),
      by('Année', (x) => x.session.slice(0, 4), (a, b) => b[0].localeCompare(a[0])),
      several((x) => x.region) && by('Région', (x) => x.region, byPosts),
      several((x) => x.job) && by('Métier', (x) => x.job, byPosts),
      h('details', null, h('summary', null, list.length > 1 ? `Voir les ${list.length} concours un par un` : 'Voir le concours'),
        h('div', { class: 'scroll' }, h('table', { class: 'exams' },
          h('thead', null, h('tr', null, ['Épreuve', 'Concours', 'Postes', 'Convoqués', 'Admis', 'Date limite'].map((t) => h('th', { scope: 'col' }, t)))),
          h('tbody', null, list.map((x) => h('tr', null, h('th', { scope: 'row' }, frDate(x.session)),
            h('td', null, `${x.job}, ${x.region}`, x.unlisted && h('div', { class: 'hint' }, 'Avis seul, absent des pages lues')),
            h('td', null, num(x.posts)), h('td', null, num(x.invited)), h('td', null, num(x.admitted)), h('td', null, frDate(x.closing)))))))),
      h('p', { class: 'hint' }, [`${jobsOf(list)} De ${monthOf(list[list.length - 1].session)} à ${monthOf(list[0].session)}. Chiffres relus un par un dans les avis, les listes et les résultats (relevé du ${frDate(Core.CLOSING_READ)}). Être convoqué n'est pas la même chose que postuler : le nombre de candidatures n'est pas publié. « — » : non publié. `,
        (all.partialInvited || all.partialAdmitted) && "* Calculé seulement sur les concours dont le chiffre est publié. ",
        hidden > 0 && `${plural(hidden, 'concours', 'concours')} de cette liste ${hidden > 1 ? 'figurent' : 'figure'} dans un avis, mais pas dans les pages du site qui ont été lues. `,
        list.some((x) => x.session === '2025-01-26') && "L'épreuve du 26/01/2025 à Rabat était d'abord prévue le 06/10/2024, d'où sa date limite ancienne."])];
  }
  /** Métiers dont les chiffres ont été relus, et depuis quand. */
  const jobsOf = (list) => `Métiers vérifiés : ${listOf([...new Set(list.map((x) => x.job))])}.`;
  const monthOf = (iso) => `${MONTH_NAMES[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`;
  /** Avis relus des lignes affichées, la plus récente d'abord, avec les postes retenus dans le rapport. */
  const factsIn = (rows) => [...new Set(rows.filter((r) => r.fact))].map((r) => ({ ...r.fact, posts: r.posts, unlisted: r.added === 'notice' })).sort((a, b) => b.session.localeCompare(a.session));
  /** Admis et postes par épreuve : le site ne donne que les postes, le reste vient des avis et des listes scannés. */
  function examResults(rows) {
    const list = P.id === 'eap' ? factsIn(rows) : [];
    const sum = Core.admission(list);
    if (!sum) return null;
    const RECENT_ROWS = 6;
    const grid = (rows) => h('div', { class: 'scroll' }, h('table', { class: 'exams' },
      h('thead', null, h('tr', null, ['Épreuve', 'Grade', 'Admis / postes', 'Convoqués', 'Date limite'].map((t) => h('th', { scope: 'col' }, t)))),
      h('tbody', null, rows.map((x) => h('tr', null, h('th', { scope: 'row' }, frDate(x.session)), h('td', null, x.gradeLabel),
        h('td', null, `${x.admitted === null ? '?' : num(x.admitted)} / ${num(x.posts)}`),
        h('td', null, x.invited === null ? '—' : num(x.invited)), h('td', null, frDate(x.closing)))))));
    const old = list.slice(RECENT_ROWS);
    return [h('h3', null, 'Admis et postes, examen par examen'),
      h('p', null, `${admitted(sum)}, soit ${sum.share} %, sur ${plural(sum.exams, 'résultat connu', 'résultats connus')} depuis ${monthOf(list[list.length - 1].session)}.`),
      grid(list.slice(0, RECENT_ROWS)),
      old.length > 0 && h('details', null, h('summary', null, `Voir ${old.length > 1 ? `les ${old.length} lignes plus anciennes` : 'la ligne plus ancienne'}`), grid(old)),
      h('p', { class: 'hint' }, `${jobsOf(list)} Chiffres relus un par un dans les documents officiels (relevé du ${frDate(Core.CLOSING_READ)}). « ? » : résultat pas encore connu. « — » : liste non publiée. Il y a parfois un peu plus d'admis que de convoqués, car des listes manquent sur le site. Les postes de l'avis peuvent dépasser ceux du site, qui oublie parfois ceux des GST.`)];
  }
  /** Le site de la DRH ne montre pas ce que publient les GST : le dire là où la région choisie est concernée. */
  const out = (href, text) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text);
  const gstNote = () => {
    const names = Object.keys(GST).filter((n) => GST[n][0] && Core.inRegions({ region: n }, state.regions));
    return names.length > 0 && h('p', { class: 'hint gst' }, `Dans ${names.length > 1 ? 'ces régions' : 'cette région'}, le groupement sanitaire (GST) publie aussi ses propres concours et examens, absents de ce site : `,
      names.map((n, i) => [i > 0 && ', ', out(GST[n][1][0][1], n)]), '.');
  };
  const drhPage = (region) => Core.PROFILES[0].now.map(pageUrl).find((u) => Core.pageRegion(u) === region);
  /** Les 12 GST, ou ceux des régions choisies : où chaque région publie aujourd'hui. */
  const gstList = () => [
    h('h3', null, 'Groupements sanitaires (GST), région par région'),
    h('p', { class: 'hint' }, `Le recrutement passe peu à peu de la DRH aux GST. Pour l'instant, regardez les deux. Relevé du ${frDate(GST_READ)}.`),
    h('ul', { class: 'links gsts' }, Object.entries(GST).filter(([n]) => Core.inRegions({ region: n }, state.regions)).map(([n, [since, links]]) => h('li', null, h('strong', null, n),
      h('span', { class: 'hint' }, since ? ` GST en service depuis ${since}${links.length > 1 ? '' : ', site propre non trouvé'}` : ' GST pas encore en service'),
      h('div', null, [...links, ['Page DRH', drhPage(n)]].map(([t, u], i) => [i > 0 && ' · ', out(u, t)]))))),
  ];

  /* ---------- assistant : ce qui est d'actualité, toutes rubriques confondues ---------- */
  const NOW_KEY = 'drh-concours-stats:now:v3';
  const now = { at: 0, rows: [], failed: [], seen: {}, log: {}, busy: false, done: 0, total: 0 };
  const recall = () => { try { const c = JSON.parse(localStorage.getItem(NOW_KEY)); if (c && Array.isArray(c.rows) && c.at > now.at) Object.assign(now, c); } catch (_) { /* rien de gardé */ } };
  const itemKey = (r) => [r.kind, r.session, r.publication, r.gradeKey, r.region, r.title, r.posts].join('|');
  const isNew = (r) => Date.now() - (now.seen[itemKey(r)] || 0) < 3 * 86400000;
  const current = (r) => { const k = Core.statusOf(r, today); return k === 'listed' || Core.STATUS[k].live; };
  const dated = (r) => r.publication || r.session;
  const isLive = (r) => Core.STATUS[Core.statusOf(r, today)].live;

  /** Lit la page d'accueil de chaque rubrique et les 12 régions. Rien n'est lu avant l'ouverture du panneau. */
  async function scan(force) {
    if (now.busy) return;
    recall();
    if (!force && Date.now() - now.at < (now.failed.length ? CACHE_MS / 12 : CACHE_MS)) return;
    const queue = Core.PROFILES.flatMap((p) => p.now.map((x, i) => ({ url: pageUrl(x), profile: p, order: i }))).sort((a, b) => a.order - b.order);
    const asked = new Set(queue.map((x) => id(x.url)));
    const before = { at: now.at, rows: now.rows, failed: now.failed, seen: now.seen };
    const got = [];
    const failed = [];
    Object.assign(now, { busy: true, done: 0, total: queue.length, log: {} });
    const show = () => { if (state.tab === 'now') say(nowLine()); };
    if (state.tab === 'now') render();
    await crawl(queue, async (x) => {
      try {
        const here = id(x.url) === id(HERE) && !Core.isPaged(document) && Core.parseDoc(document, HERE, x.profile);
        const page = here?.length ? { doc: document, rows: here } : await loadRows(x.url, x.profile, x.region || null, (rows) => rows.length > 0 && rows.every(current));
        if (!page.rows.length) throw new Error('rien de reconnu');
        // Tableau rempli jusqu'à la limite du site, et tout y est encore d'actualité : la suite l'est peut-être aussi.
        for (const { url, unit } of Core.shortTables(page.doc, x.url, page.rows)) {
          if (asked.has(id(url)) || !page.rows.filter((r) => `${r.region}|${r.corps}` === unit).every(current)) continue;
          asked.add(id(url));
          queue.push({ url, profile: x.profile, region: Core.pageRegion(x.url) });
          now.total++;
        }
        got.push(...page.rows);
        const all = Core.dedupe(Core.setOrigins(got.map((r) => ({ ...r })), null));
        // On garde l'actualité, plus la dernière annonce de chaque rubrique pour chaque métier et chaque région.
        const known = new Set();
        const last = [...all].sort((a, b) => dated(b).localeCompare(dated(a))).filter((r) => Object.keys(ROLES).filter((role) => Core.forRole(r, role))
          .map((role) => `${r.kind}|${role}|${r.region}`).filter((k) => !known.has(k) && known.add(k)).length);
        now.rows = [...new Set([...all.filter(current), ...last])];
        now.log[fileOf(x.url)] = page.rows.length;
        now.done++;
        if (state.tab === 'now' && page.rows.some((r) => current(r) && mineOnly(r))) render(); else show();
      } catch (e) { failed.push({ url: x.url, why: e.message }); now.done++; show(); }
    });
    now.busy = false;
    if (!got.length) Object.assign(now, before, { failed });
    else {
      // Une page en panne garde ses annonces de la lecture précédente, plutôt que de les faire disparaître.
      const lost = new Set(failed.map((f) => id(f.url)));
      now.rows = Core.dedupe([...now.rows, ...before.rows.filter((r) => lost.has(id(r.page)))]);
      const missed = new Set(before.failed.map((f) => id(f.url)));
      const stamp = Date.now();
      now.seen = Object.fromEntries(now.rows.filter(current).map((r) => [itemKey(r), before.seen[itemKey(r)] ?? (before.at && !missed.has(id(r.page)) ? stamp : 0)]));
      Object.assign(now, { at: stamp, failed });
      try { localStorage.setItem(NOW_KEY, JSON.stringify({ at: now.at, rows: now.rows, failed, seen: now.seen, log: now.log })); } catch (_) { /* quota */ }
    }
    badge();
    if (state.tab === 'now') render();
  }
  const clock = (t) => { const d = new Date(t); return `${d.toDateString() === new Date().toDateString() ? "aujourd'hui" : `le ${d.toLocaleDateString('fr-FR')}`} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`; };
  const nowLine = () => (now.busy ? `Lecture du site : ${now.done} / ${now.total} pages…` : now.at ? `Site lu ${clock(now.at)}` : 'Le site n\'a pas encore été lu');
  /** Nombre d'annonces à vérifier, tiré de la dernière lecture si elle a moins d'un jour. */
  function badge() {
    const n = state.role !== null && Date.now() - now.at < 86400000 ? now.rows.filter((r) => isLive(r) && mineOnly(r)).length : 0;
    fab.replaceChildren('Assistant DRH', ...(n ? [h('b', { 'aria-hidden': 'true' }, n)] : []));
    fab.setAttribute('aria-label', `Assistant DRH${n ? ` : ${plural(n, 'annonce')} à vérifier` : ''}`);
  }
  const goTab = (k) => { state.tab = k; render(); body.scrollTop = 0; start(); };
  /** Lance la lecture utile à l'onglet affiché, et rien d'autre. */
  function start() {
    if (state.role === null || state.asking) return;
    if (state.tab === 'now') scan(); else if (onSection()) readLater();
  }
  const onSection = () => !!P && (state.tab === 'report' || state.tab === 'data');
  const shortRole = () => (state.role ? ROLES[state.role][0].split(/ ou |, /)[0] : 'tous');

  /** « Votre grade : étape 2/4 », et la marche suivante. */
  function gradeLine() {
    const m = state.mine;
    if (!m) return false;
    if (!m.n) return h('p', { class: 'grade' }, 'Pas encore recruté : seuls les concours sont affichés.');
    const next = stepName(m.id, m.n + 1);
    return h('p', { class: 'grade' }, 'Votre grade : ', h('strong', null, `${stepName(m.id, m.n)}, ${stepText(m)}`),
      next ? `. Prochaine étape : ${next} (${m.n + 1}/${Core.ladderOf(m.id).steps.length}).` : ". C'est le dernier grade de votre corps : il n'y a plus d'examen d'aptitude à passer.");
  }

  function tabNow() {
    const read = Core.merge(now.rows, null); // postes de l'avis quand il a été relu
    const mine = read.filter(mineOnly);
    const near = read.filter((r) => isLive(r) && Core.forRole(r, state.role));
    const away = near.filter((r) => !Core.inRegions(r, state.regions, state.central)).length; // cachées par le choix des régions
    const other = near.filter((r) => Core.inRegions(r, state.regions, state.central) && !Core.forGrade(r, state.mine)).length; // cachées par le grade
    const order = (r) => (r.session >= today ? r.session : `9${r.session}`);
    const pickOf = (f) => mine.filter(f).sort((a, b) => order(a).localeCompare(order(b)));
    const live = pickOf(isLive);
    const listed = pickOf((r) => Core.statusOf(r, today) === 'listed');
    const posts = (list) => list.reduce((t, r) => t + (r.posts || 0), 0);
    const next = live.find((r) => r.session >= today);
    const role = `${state.role ? ` pour « ${ROLES[state.role][0]} »` : ''}${state.regions.length === 1 ? `, région ${state.regions[0]}` : state.regions.length ? `, dans vos ${state.regions.length} régions` : ''}`;
    const MAX = 8;
    const empty = !now.at && !now.rows.length;
    const failed = now.failed.filter((f) => needed(Core.historyCorps(f.url)) // la panne d'un autre corps ou d'une autre région ne concerne pas ce choix
      && Core.inRegions({ region: Core.pageRegion(f.url) }, state.regions));
    return [
      h('section', { class: 'brief', 'aria-label': 'En bref' },
        live.length ? h('p', null, h('strong', null, `${plural(live.length, 'annonce')} à vérifier`), `${role}${posts(live) ? `, ${plural(posts(live), 'poste')}` : ''}.`)
          : h('p', null, empty ? (now.busy ? 'Je lis les cinq rubriques et les 12 régions. Les annonces apparaissent ici au fur et à mesure.' : 'Rien à afficher pour le moment.') : `Rien d'ouvert repéré${role}${now.busy ? " pour l'instant" : ''}.`),
        next && h('p', null, 'La plus proche : ', h('strong', null, next.gradeLabel), `, ${TEXTS[next.kind].date} ${frDate(next.session)}${next.session > today ? `, dans ${plural(Core.daysBetween(today, next.session), 'jour')}` : ", aujourd'hui"}.`),
        listed.length > 0 && h('p', null, `Dépôt clos, épreuve à venir : ${plural(listed.length, 'annonce')}${posts(listed) ? `, ${plural(posts(listed), 'poste')}` : ''}.`),
        gradeLine(),
        other > 0 && h('p', { class: 'hint' }, `Pour d'autres grades : ${plural(other, 'autre annonce', 'autres annonces')} à vérifier. `,
          h('button', { class: 'link', 'data-id': 'anygrade', onclick: () => { saveGrade(null); settle(); } }, 'Voir tous les grades')),
        away > 0 && h('p', { class: 'hint' }, `Hors de votre choix de régions : ${plural(away, 'autre annonce', 'autres annonces')} à vérifier. `,
          h('button', { class: 'link', 'data-id': 'everywhere', onclick: () => { setRegions([], true); settle(); } }, 'Tout afficher')),
        h('div', { class: 'row' }, h('button', { 'data-id': 'refresh', disabled: now.busy, onclick: () => scan(true) }, now.busy ? 'Lecture en cours…' : 'Actualiser'))),
      failed.length > 0 && !now.busy && h('details', { class: 'miss' }, h('summary', null, `${plural(failed.length, 'page')} non ${failed.length > 1 ? 'lues' : 'lue'} : des annonces peuvent manquer`),
        h('p', { class: 'hint' }, `${failed.map((f) => `${fileOf(f.url)} (${f.why})`).join(', ')}. Ce qui s'affiche pour ces pages vient de la lecture précédente, s'il y en a eu une.`)),
      live.length > 0 && [h('h3', null, 'À vérifier maintenant'),
        h('ul', { class: 'live' }, live.slice(0, MAX).map((r) => item(r, true))),
        live.length > MAX && h('details', null, h('summary', null, `Voir les ${live.length - MAX} autres`), h('ul', { class: 'live' }, live.slice(MAX).map((r) => item(r, true)))),
        h('p', { class: 'hint' }, closingNote)],
      gstNote(),
      listed.length > 0 && h('details', null, h('summary', null, `Dépôt clos, épreuve à venir (${listed.length})`), h('ul', { class: 'live' }, listed.map((r) => item(r, true)))),
      h('h3', null, 'Accès rapide'),
      h('div', { class: 'quick' }, [DRH_LINKS[0], DRH_LINKS[1]].map(([n, x]) => h('a', { class: 'btn', href: pageUrl(x) }, n)),
        [epLinks(state.role, state.regions)[0], ...sites().filter((x) => x[0] !== 'Emploi public').slice(0, 2)].map(([n, u], i) => h('a', { class: 'btn', href: u, target: '_blank', rel: 'noopener noreferrer' }, i ? n : 'Emploi public, votre métier')),
        h('button', { onclick: () => goTab('links') }, 'Tous les liens')),
      h('h3', null, 'Les cinq rubriques'),
      h('div', { class: 'cards' }, Core.PROFILES.map((p) => {
        const own = mine.filter((r) => r.kind === p.id);
        const n = own.filter(isLive).length;
        const last = own.map(dated).sort().pop();
        const url = pageUrl(p.now[0]);
        return h('a', { class: 'card', href: `${url}#drh-stats`, onclick: (e) => { if (p === P) { e.preventDefault(); goTab('report'); } } },
          h('strong', null, TEXTS[p.id].heading), h('span', null, n ? `${num(n)} à vérifier` : own.length ? "Rien d'ouvert" : state.mine && now.rows.some((r) => r.kind === p.id && Core.forRole(r, state.role)) ? 'Rien pour votre grade' : now.busy ? 'Lecture…' : 'Aucune donnée'),
          h('span', { class: 'hint' }, last ? `Dernier avis : ${frDate(last)}` : 'Voir la page'));
      })),
      h('p', { class: 'hint' }, 'Chaque carte ouvre la rubrique et ses statistiques : postes par an, année typique, tendance.'),
    ];
  }

  /** Les liens les plus utiles au métier choisi passent en tête. */
  const sites = () => [...SITES].sort((a, b) => b[3].includes(state.role) - a[3].includes(state.role));
  function tabLinks() {
    const near = P ? Core.related(document, HERE) : [];
    const own = Core.ROLE_CORPS[state.role];
    const row = (href, name, note, ext) => h('li', null, h('a', { href, ...(ext && { target: '_blank', rel: 'noopener noreferrer' }) }, name), note && h('span', { class: 'hint' }, ` ${note}`));
    return [
      near.length > 0 && [h('h3', null, 'À partir de cette page'),
        h('div', { class: 'quick' }, near.map((x) => (x.here ? h('span', { class: 'btn on', 'aria-current': 'page' }, x.label) : h('a', { class: `btn${x.corps && x.corps === own ? ' mine' : ''}`, href: x.url }, x.label)))),
        h('p', { class: 'hint' }, 'Boutons repérés sur la page affichée. Le rapport les suit aussi pour compléter ses chiffres.')],
      h('h3', null, 'Toutes les rubriques, corps par corps'),
      Core.PROFILES.map((p) => h('details', { open: p === P }, h('summary', null, TEXTS[p.id].heading),
        h('ul', { class: 'links' }, SITE_MAP[p.id].map(([name, x]) => row(pageUrl(x), name, name === own ? '(votre corps)' : ''))),
        p.id === 'concours' && [h('p', { class: 'hint' }, 'Directions régionales :'),
          h('ul', { class: 'links' }, p.now.slice(1).map((x) => row(pageUrl(x), Core.pageRegion(pageUrl(x)))))])),
      h('h3', null, 'Autres pages de la DRH'),
      h('ul', { class: 'links' }, DRH_LINKS.map(([n, x, note]) => row(pageUrl(x), n, note))),
      h('h3', null, 'Chercher sur emploi-public.ma'),
      h('ul', { class: 'links' }, epLinks(state.role, state.regions).map(([n, u, note]) => row(u, n, note, true))),
      h('p', { class: 'hint' }, 'Sur ce site, choisissez le corps plutôt que d\'écrire un mot-clé : un mot-clé ne trouve rien dans les concours du ministère.'),
      gstList(),
      h('h3', null, 'Sites officiels utiles'),
      h('ul', { class: 'links' }, sites().map(([n, u, note]) => row(u, n, note, true))),
    ];
  }

  /* ---------- onglets ---------- */
  function tabReport(rows) {
    const cut = cuts();
    const rep = Core.report(rows, today, merge().filter(inScope), !!P.posts, cut);
    const same = new Set(rows.map((x) => x.corps)); // fraîcheur jugée sur les tableaux du même corps
    const span = rep.years.length ? (rep.years.length > 1 ? `${rep.years[0]}–${rep.years[rep.years.length - 1]}` : `${rep.years[0]} seulement`) : 'aucune année complète';
    const ys = rows.map(Core.yearOf).concat(rep.years);
    const first = Math.min(...ys);
    const allYears = Array.from({ length: Math.max(...ys) - first + 1 }, (_, i) => first + i); // axe continu, sans année sautée
    const warn = warnings(rows);
    const rel = Core.reliability({ years: rep.years, today, partial: state.failed.some((f) => !f.at) || state.paged,
      cut: state.rows.some((x) => inScope(x) && same.has(x.corps) && cut.has(`${x.region}|${x.corps}`)),
      last: merge().filter((x) => inScope(x) && same.has(x.corps)).map((x) => x.session || x.publication).filter((x) => x <= today).sort().pop(),
      unreadable: P.posts ? rows.filter((x) => x.posts === null).length / rows.length : 0 });
    // Régions lues, avec des concours, mais aucun pour ce métier : une absence est aussi une information.
    const silent = isConcours && state.scope === 'all' && !state.region
      ? Core.REGION_NAMES.filter((n) => Core.inRegions({ region: n }, state.regions) && merge().some((x) => x.region === n) && !rep.regions.some((x) => x[0] === n)) : [];
    const typical = rep.grades.some((g) => g.years.length >= 3);
    const cols = P.posts
      ? [['Postes', (g) => num(g.total)], [cap(T.many), (g) => num(g.count)], ['Ouverts', (g) => num(g.livePosts)], ['Moy. / an', (g) => num(g.perYear)],
        typical && ['Année typique', (g) => (g.years.length >= 3 ? num(g.stats.median) : '—')], ['Min – max', (g) => range(g.stats)]].filter(Boolean)
      : [['Nombre', (g) => num(g.total)], ['À suivre', (g) => num(g.livePosts)], ['Moy. / an', (g) => num(g.perYear)], ['Avec résultat', (g) => num(g.doneCount)]];
    // Quelques lignes par type et par an : un graphique par type ne dirait rien, on montre le total.
    const shown = P.posts ? rep.grades.slice(0, 4) : [{ key: 'total', label: T.total, ...rep.all }];
    return [
      h('section', { class: 'brief', 'aria-label': 'En bref' }, brief(rep).map((t) => h('p', null, t)),
        h('p', { class: 'rel' }, h('span', { class: `chip rel${rel.level}` }, h('i', { 'aria-hidden': 'true' }, ['!', '≈', '✔'][rel.level]), `Fiabilité ${['faible', 'moyenne', 'bonne'][rel.level]}`),
          h('span', { class: 'hint' }, `${rel.why.join(' ; ')}.`)),
        P.id === 'responsabilite' && state.role && h('p', { class: 'hint' }, 'Cette rubrique ne précise pas le métier : tous les appels sont affichés.')),
      h('div', { class: 'tiles' },
        tile(T.shown, num(rep.all.total), P.posts ? count(rep.all.count) : `${num(rep.all.doneCount)} avec résultat`),
        tile(T.live, num(rep.all.livePosts), !rep.all.liveCount ? 'rien repéré' : P.posts ? `${count(rep.all.liveCount)}, à confirmer` : 'à confirmer'),
        tile('Moyenne par an', num(rep.all.perYear), span)),
      warn.length && h('ul', { class: 'warn' }, warn.map((t) => h('li', null, t))),

      h('h3', null, T.live),
      rep.live.length
        ? [h('ul', { class: 'live' }, rep.live.map((r) => item(r))),
        isConcours ? h('p', { class: 'hint' }, closingNote) : rep.live.some((r) => !Core.closingOf(r)) && h('p', { class: 'hint' }, T.hint)]
        : h('p', { class: 'hint' }, T.none),
      isConcours && gstNote(),
      rep.listed.length > 0 && [h('h3', null, 'Dépôt clos, épreuve à venir'),
        h('ul', { class: 'live' }, rep.listed.map((r) => item(r)))],

      h('h3', null, `Par ${T.group.toLowerCase()}`),
      h('div', { class: 'scroll' }, h('table', null,
        h('thead', null, h('tr', null, [T.group, ...cols.map((c) => c[0])].map((t) => h('th', { scope: 'col' }, t)))),
        h('tbody', null, rep.grades.map((g) => h('tr', null, h('th', { scope: 'row' }, g.label), cols.map((c) => h('td', null, c[1](g)))))))),

      examResults(rows),
      contestResults(rows),

      h('h3', null, `${P.posts ? 'Postes' : cap(T.many)} par an`),
      h('div', { class: 'charts' }, shown.map((g) => yearChart(g, allYears, g.years || rep.years))),
      h('p', { class: 'hint' }, [
        P.id === 'eap' && "Année de publication de l'avis. ",
        P.posts && rep.grades.length > shown.length && `${shown.length} graphiques affichés sur ${rep.grades.length}. `,
        shown.some((g) => allYears.some((y) => g.byYear.get(y)?.count && !(g.years || rep.years).includes(y))) && '* Année incomplète, exclue de la moyenne. ',
        rep.closed && rep.years.includes(thisYear) && `${thisYear} est comptée : il reste moins de jours que le plus court délai entre publication et épreuve.`]),
      sourceNote(rows),

      monthChart(rows),
      rep.origins.size > 1 && [h('h3', null, 'Postes par organisateur'), regionBars(['central', 'regional'].map((o) => [VIEWS[o], rep.origins.get(o)]))],
      rep.regions.length > 1 && [h('h3', null, `${P.posts ? 'Postes' : cap(T.many)} par ${T.facet.toLowerCase()}`), regionBars(rep.regions)],
      silent.length > 0 && h('p', { class: 'hint' }, `Aucun poste affiché pour ce choix : ${listOf(silent)}.`),
      h('h3', null, 'Pour aller plus loin'),
      h('ul', { class: 'keys' }, insights(rows, rep).map((t) => h('li', null, t))),
    ];
  }

  function tabData(rows) {
    const list = [...rows].sort((a, b) => (b.session || b.publication).localeCompare(a.session || a.publication));
    return [
      h('div', { class: 'row' }, h('button', { onclick: () => {
        const a = h('a', { href: URL.createObjectURL(new Blob([Core.toCsv(list, today)], { type: 'text/csv' })), download: `drh-${P.id}-${today}.csv` });
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      } }, 'Exporter en CSV (Excel)'), h('span', { class: 'hint' }, plural(list.length, 'ligne'))),
      h('div', { class: 'scroll' }, h('table', { class: P.posts ? 'data' : 'data plain' },
        h('thead', null, h('tr', null, ['Session', T.group, T.facet, P.posts ? 'Postes' : null, 'Statut'].filter(Boolean).map((t) => h('th', { scope: 'col' }, t)))),
        h('tbody', null, list.map((r) => h('tr', null, h('td', null, frDate(r.session), Core.closingOf(r) && h('div', { class: 'hint' }, `dépôt jusqu'au ${frDate(Core.closingOf(r).date)}`)),
          h('td', null, r.href ? h('a', { href: r.href, target: '_blank', rel: 'noopener' }, r.gradeLabel) : r.gradeLabel,
            r.title && h('div', { class: 'hint' }, r.title)),
          h('td', null, r.region), P.posts && h('td', null, num(r.posts), onSite(r) && h('div', { class: 'hint' }, `site : ${onSite(r)}`)), h('td', null, chip(r), P.posts && h('div', { class: 'hint' }, r.source === 'notice' ? 'Avis vérifié' : 'Site seul'))))))),
    ];
  }

  /** Idée reprise du script des thèses FMPM : le site n'est lisible que du Maroc, ce texte dit donc ce que le script y a vu. */
  function diagnostic() {
    const page = (f) => `${fileOf(f.url)} : ${f.why}${f.at ? `, copie du ${new Date(f.at).toLocaleDateString('fr-FR')}` : ''}`;
    return [`Assistant DRH ${VERSION}, ${new Date().toISOString()}`, `Page : ${location.pathname}`, `Navigateur : ${navigator.userAgent}`,
      `Métier : ${state.role || 'tous'}. Grade : ${shortGrade()}. Régions : ${state.regions.join(', ') || 'toutes'}${state.central ? '' : ', sans la centrale'}`,
      `En ce moment : ${now.at ? new Date(now.at).toISOString() : 'jamais lu'}, ${now.rows.length} annonces gardées`,
      ...Object.entries(now.log || {}).map(([f, n]) => `  ${f} : ${n} lignes`), ...now.failed.map((f) => `  ÉCHEC ${page(f)}`),
      ...(P ? [`Rubrique ${P.id} (${state.scope}) : ${state.pages} pages, ${state.rows.length} lignes${state.paged ? ', écrans suivants manquants' : ''}`,
        ...state.failed.map((f) => `  ÉCHEC ${page(f)}`), ...state.empty.map((u) => `  VIDE ${fileOf(u)}`)] : [])].join('\n');
  }
  async function copyDiagnostic(e) {
    const button = e.target;
    const area = button.closest('details').querySelector('textarea');
    let ok = true;
    try { await navigator.clipboard.writeText(area.value); } catch (_) { // http ou permission refusée : l'ancienne méthode
      area.select();
      try { ok = document.execCommand('copy'); } catch (__) { ok = false; }
    }
    button.textContent = ok ? 'Copié ✔' : 'Copiez le texte ci-dessus';
  }

  function tabGuide() {
    const statuses = P ? T.statuses : ['open', 'likely', 'check', 'listed', 'soon'];
    const meaning = {
      open: "La date limite est connue et n'est pas dépassée.",
      likely: `Date prévue dans plus de ${Core.GAP_MAX} jours, sans date limite connue.`,
      check: `Date prévue dans ${Core.GAP_MAX} jours au plus${P?.posts ? '' : `, ou avis de moins de ${Core.RECENT} jours`} : le dépôt est peut-être déjà fermé.`,
      listed: "La date limite est passée ou la liste des candidats est publiée : le dépôt est terminé, l'épreuve n'a pas eu lieu.",
      closed: 'Épreuve passée ou date limite dépassée.',
      soon: "La commission ne s'est pas encore réunie.",
      done: 'Le site affiche une liste de participants ou un résultat.',
      noresult: 'La date est passée et le site ne montre aucun résultat.',
      unknown: 'Aucune date de session lisible.',
    };
    return [
      h('h3', null, "Utiliser l'assistant"),
      h('ol', { class: 'steps' }, [
        ['En ce moment', "Tout ce qui est d'actualité pour votre métier, dans les cinq rubriques et les 12 régions. Le plus proche est en haut."],
        ['Votre grade', "Le bouton « Grade » en haut garde les examens et avancements de l'étape suivante. Dans le rapport, le filtre « Grade » permet d'en voir un autre."],
        ['Vos régions', 'Le bouton « Régions » en haut limite les annonces, le rapport et les données aux régions cochées.'],
        ["Ouvrez l'avis", "Conditions, pièces et date limite n'y sont écrites que là."],
        ['Revenez voir', `Le bouton affiche le nombre d'annonces à vérifier. La lecture est gardée ${CACHE_MS / 3600000} heures dans votre navigateur ; « Actualiser » la refait.`],
      ].map(([a, b]) => h('li', null, h('strong', null, a), h('br'), b))),
      P && [h('h3', null, `${T.heading} : que faire, dans l’ordre`),
        h('ol', { class: 'steps' }, T.steps.map(([a, b]) => h('li', null, h('strong', null, a), h('br'), b)))],
      h('h3', null, 'Lire les statuts'),
      h('dl', null, statuses.map((k) => [h('dt', null, h('span', { class: `chip ${k}` }, h('i', { 'aria-hidden': 'true' }, Core.STATUS[k].icon), Core.STATUS[k].label)), h('dd', null, meaning[k])])),
      h('h3', null, 'Lire les chiffres'),
      h('dl', null, [
        ['Moyenne par an', `Total des années complètes, divisé par leur nombre. L'année en cours est exclue tant qu'elle peut encore changer. Une année sans ${T ? T.one : 'annonce'} compte pour zéro.`],
        ['Année typique', "La médiane : autant d'années au-dessus qu'en dessous. Une année exceptionnelle ne la déplace presque pas. Affichée à partir de 3 années."],
        ['Fiabilité', "Bonne à partir de 5 années complètes, moyenne à 3 ou 4. Elle baisse si des pages manquent ou si le site n'est plus à jour."],
        P?.id === 'eap' && ['Année', "Celle de la publication de l'avis. Une épreuve de janvier appartient à l'exercice de l'année précédente."],
        P?.limit && ['Historique', `Cette rubrique montre au plus ${P.limit} lignes par tableau. Le panneau lit aussi « Toutes les Sessions ». Sans cela, les années coupées passeraient pour des années vides.`],
        ['Tendance', "Annoncée seulement si l'ordre des années serait rare par hasard (10 % au plus)."],
      ].filter(Boolean).map(([a, b]) => [h('dt', null, h('strong', null, a)), h('dd', null, b)])),
      h('details', null, h('summary', null, 'Question : 5, 5, 5 et 45 en quatre ans. Quelle année prévoir ?'),
        h('p', null, "La moyenne dit 15, mais aucune année n'a ressemblé à 15. La médiane dit 5 : c'est l'année typique. Regardez donc toujours les barres avant de croire la moyenne.")),
      h('details', null, h('summary', null, "Diagnostic : quelque chose manque ou s'affiche mal ?"),
        h('p', { class: 'hint' }, 'Ce texte aide à trouver la panne. Il contient les pages lues, vos réglages et la version du navigateur, rien de personnel.'),
        h('textarea', { readonly: true, rows: '8', 'aria-label': 'Texte du diagnostic' }, diagnostic()),
        h('div', { class: 'row' }, h('button', { 'data-id': 'copy', onclick: copyDiagnostic }, 'Copier le diagnostic'))),
      h('h3', null, 'Limites'),
      h('p', null, 'Le script lit seulement ce que le site affiche. Une annonce retirée du site, ou publiée ailleurs, n’est pas comptée. Une session reportée et republiée peut compter deux fois.'),
    ];
  }

  /** Concours.aspx et Concours_.aspx n'ont pas forcément de tableau : on propose les vues au lieu d'une erreur. */
  const isChoicePage = isConcours && (/\/concours_?\.aspx$/i.test(HERE) || !!hub);
  function chooser() {
    const order = Core.originOf(HERE, hub) === 'regional' ? ['regional', 'central', ''] : ['central', 'regional', ''];
    return [
      h('h3', null, 'Quels concours analyser ?'),
      h('div', { class: 'choose' }, order.map((v) => h('button', { onclick: () => readAll(false, v) },
        h('strong', null, v ? VIEWS[v] : 'Les deux'),
        h('span', { class: 'hint' }, { central: "Concours organisés par l'Administration Centrale", regional: 'Concours organisés par les Directions Régionales, région par région', '': 'Tout lire, puis comparer. Plus long.' }[v])))),
    ];
  }

  function roleChooser() {
    return [
      h('h3', null, 'Quel est votre métier ?'),
      h('p', { class: 'hint' }, "Le panneau ne montrera que ce qui vous concerne. Ce choix reste dans votre navigateur et se change à tout moment."),
      h('div', { class: 'choose' }, Object.entries(ROLES).sort((a, b) => !a[0] - !b[0]).map(([k, [name, note]]) =>
        h('button', { 'aria-pressed': String(state.role === k), onclick: () => setRole(k) }, h('strong', null, name), h('span', { class: 'hint' }, note)))),
    ];
  }

  /** Une échelle par corps du métier choisi. « Étape » compte les grades, pas les échelons. */
  function gradeChooser() {
    const same = (id, n) => String(!!state.mine && state.mine.id === id && state.mine.n === n);
    const button = (mine, name, note, on) => h('button', { 'aria-pressed': on, onclick: () => { saveGrade(mine); state.asking = ''; settle(); } }, h('strong', null, name), h('span', { class: 'hint' }, note));
    const own = Core.LADDERS.filter((l) => l.role === state.role);
    return [
      h('h3', null, 'Quel est votre grade actuel ?'),
      h('p', { class: 'hint' }, "Le panneau montrera les examens et avancements de l'étape suivante. « Étape 2/4 » veut dire : deuxième grade sur les quatre de votre corps. Ce n'est pas l'échelon."),
      h('div', { class: 'choose' },
        button(null, 'Tous les grades', 'Sans filtre de grade', String(!state.mine)),
        button({ n: 0 }, 'Pas encore recruté', 'Seulement les concours', String(state.mine?.n === 0))),
      own.map((l) => [own.length > 1 && h('h3', null, l.name),
        h('div', { class: `choose${own.length > 1 ? '' : ' more'}` }, l.steps.map(([name], i) => button({ id: l.id, n: i + 1 }, `${cap(name)} : étape ${i + 1}/${l.steps.length}`,
          l.steps[i + 1] ? `Prochaine étape : ${l.steps[i + 1][0]}` : 'Dernier grade du corps', same(l.id, i + 1))))]),
    ].flat(Infinity);
  }

  /** Chaque case est prise en compte tout de suite ; le nombre d'annonces à vérifier aide à choisir. */
  function regionChooser() {
    const live = now.rows.filter((r) => isLive(r) && Core.forRole(r, state.role));
    const box = (key, name, on, test, set) => {
      const n = live.filter(test).length;
      return h('label', { class: 'tick' }, h('input', { type: 'checkbox', 'data-id': key, checked: on, onchange: (e) => set(e.target.checked) }),
        h('span', null, name), n > 0 && h('span', { class: 'hint' }, `${num(n)} à vérifier`));
    };
    return [
      h('h3', null, 'Quelles régions vous intéressent ?'),
      h('p', { class: 'hint' }, 'Cochez-en une ou plusieurs. Rien de coché : toutes les régions. Ce choix reste dans votre navigateur.'),
      h('div', { class: 'ticks' }, Core.REGION_NAMES.map((name) => box(`r:${name}`, name, state.regions.includes(name), (r) => r.region === name,
        (on) => setRegions(on ? [...state.regions, name] : state.regions.filter((x) => x !== name), state.central)))),
      h('div', { class: 'ticks one' }, box('central', "Garder aussi l'administration centrale", state.central, (r) => Core.inRegions(r, [], true) && !Core.inRegions(r, [], false),
        (on) => setRegions(state.regions, on))),
      h('p', { class: 'hint' }, "Examens d'aptitude, mutations et avancements sont publiés sans région : ils restent toujours affichés."),
      h('div', { class: 'row' }, h('button', { class: 'main', 'data-id': 'ok', onclick: () => { state.asking = ''; settle(); } }, 'Afficher'),
        h('button', { 'data-id': 'all', onclick: () => { setRegions([], true); state.asking = ''; settle(); } }, 'Toutes les régions')),
    ];
  }

  function emptyState() {
    if (isChoicePage && state.scope === 'page' && !state.rows.length) return state.busy ? [h('p', null, 'Lecture en cours…')] : chooser();
    return [
      h('p', null, !state.rows.length ? 'Aucun tableau reconnu sur cette page.' : state.role ? `Rien pour « ${ROLES[state.role][0]} » avec ces filtres.` : 'Rien ne correspond à ces filtres.'),
      state.rows.length > 0 && state.role && h('button', { onclick: () => setRole('') }, 'Voir tous les métiers'),
      state.rows.some((r) => !inPlace(r)) && h('button', { onclick: () => { setRegions([], true); settle(); } }, 'Voir toutes les régions'),
      !state.rows.length && [
        h('p', { class: 'hint' }, `Essayez « ${T.readAll} ». Si rien n'apparaît, le site a peut-être changé de format : copiez le diagnostic et transmettez-le pour adapter le script. Il contient seulement la structure des tableaux publics de la page.`),
        h('button', { onclick: async (e) => {
          const t = [...document.querySelectorAll('table')].filter((x) => !x.querySelector('table')).slice(0, 12)
            .map((x) => [...x.rows].slice(0, 4).map((r) => [...r.cells].map((c) => `${c.nodeName}:${Core.textOf(c).slice(0, 40)}`).join(' | ')).join('\n')).join('\n---\n');
          const txt = `${HERE}\ntables=${document.querySelectorAll('table').length}\n${t}`;
          try { await navigator.clipboard.writeText(txt); e.target.textContent = 'Diagnostic copié'; } catch (_) { window.prompt('Copiez ce texte :', txt); }
        } }, 'Copier le diagnostic')],
    ];
  }

  /* ---------- assemblage ---------- */
  const CSS = `
:host{all:initial}
*{box-sizing:border-box}
.root{--bg:#fff;--soft:#f5f5f4;--line:#dededc;--ink:#191919;--ink2:#5f5f5f;--s0:#8a8a86;--s1:#257de0;--s2:#f47230;--s3:#00b894;--act:#1b64be;--good:#0aac23;--warn:#fbb315;--crit:#dc3c3d;
 font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--ink)}
@media (prefers-color-scheme:dark){.root{color-scheme:dark;--bg:#191919;--soft:#252525;--line:#3a3a3a;--ink:#efefef;--ink2:#a8a8a8;--s0:#8f8f8b;--s1:#338ced;--s2:#e76624;--s3:#00a888;--act:#84b9f3}}
button,select{font:inherit;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:7px 12px;min-height:38px;cursor:pointer}
button:hover:not(:disabled){background:var(--soft)} button:disabled{opacity:.6;cursor:default}
:focus-visible{outline:2px solid var(--act);outline-offset:2px}
.fab{position:fixed;right:18px;bottom:18px;z-index:2147483000;background:#1b64be;color:#fff;border:0;border-radius:999px;padding:11px 18px;font-weight:600;box-shadow:0 3px 12px #0004}
.fab b{display:inline-block;min-width:22px;margin-left:8px;padding:0 6px;border-radius:999px;background:#fff;color:#1b64be;font-size:13px;line-height:22px;text-align:center}
.fab:hover{background:#1757ac!important}
.panel{position:fixed;inset:0 0 0 auto;z-index:2147483001;width:min(600px,100vw);background:var(--bg);border-left:1px solid var(--line);box-shadow:-6px 0 24px #0003;display:flex;flex-direction:column}
[hidden]{display:none!important}
header{padding:14px 18px 0;border-bottom:1px solid var(--line)}
.solo{padding-bottom:14px} .top{display:flex;justify-content:space-between;align-items:center;gap:12px}
h2{font-size:18px;margin:0} h3{font-size:15px;margin:26px 0 8px} p{margin:0 0 8px}
.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0}
.row select{flex:1 1 190px;min-width:0}
[role=tablist]{display:flex;gap:2px;overflow-x:auto;scrollbar-width:none}
[role=tab]{flex:none;border:0;border-bottom:3px solid transparent;border-radius:0;background:none;color:var(--ink2)}
[role=tab][aria-selected=true]{color:var(--ink);font-weight:600;border-bottom-color:var(--act)}
main{overflow:auto;padding:16px 18px 40px;flex:1} main:focus{outline:none} main>h3:first-child{margin-top:4px}
.tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.brief{border:1px solid var(--line);border-radius:12px;padding:14px 16px 8px;margin-bottom:12px;font-size:16px} .brief p{margin:0 0 7px} .rel{display:flex;flex-wrap:wrap;gap:3px 10px;align-items:center}
.choose button[aria-pressed=true]{border-color:var(--act);box-shadow:inset 0 0 0 1px var(--act)}
.acts{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 6px} .acts button{min-height:34px;padding:4px 11px;font-size:14px}
.ticks{display:grid;grid-template-columns:repeat(auto-fill,minmax(215px,1fr));gap:8px} .ticks.one{grid-template-columns:1fr;margin:12px 0}
.tick{display:flex;align-items:center;gap:9px;min-height:42px;padding:6px 12px;border:1px solid var(--line);border-radius:8px;cursor:pointer} .tick:hover{background:var(--soft)} .tick:has(input:checked){border-color:var(--act)} .tick input{width:18px;height:18px;flex:none;margin:0;accent-color:var(--act)} .tick .hint{margin-left:auto;white-space:nowrap}
.link{border:0;background:none;padding:0;min-height:0;color:var(--act);font-size:13px;text-decoration:underline} button.main{border-color:var(--act);font-weight:600}
textarea{box-sizing:border-box;width:100%;margin-top:8px;padding:8px;border:1px solid var(--line);border-radius:8px;background:var(--soft);color:var(--ink);font:12px/1.5 ui-monospace,monospace}
.choose{display:grid;gap:10px} .choose.more{margin-top:10px} .choose button{display:grid;gap:2px;text-align:left;padding:14px 16px}
.tile{background:var(--soft);border-radius:10px;padding:11px 13px}
.lab,.note,.hint{color:var(--ink2);font-size:13px} .val{font-size:26px;font-weight:650;line-height:1.25}
.scroll{overflow-x:auto} table{border-collapse:collapse;width:100%;font-size:14px}
th,td{padding:7px 8px;border-bottom:1px solid var(--line);text-align:right;font-variant-numeric:tabular-nums;vertical-align:top}
table.exams td:nth-child(2){white-space:normal;min-width:130px} .contests{margin-bottom:14px} .scroll+details{margin-top:8px} details+.hint{margin-top:8px}
thead th{color:var(--ink2);font-weight:500;font-size:13px} tbody th{font-weight:500} table:not(.data) td{white-space:nowrap}
th:first-child,td:first-child,.exams :is(th,td):nth-child(2),.data th:not(:nth-child(4)),.data td:not(:nth-child(4)),.plain th,.plain td{text-align:left}
a{color:var(--act)}
.quick+.hint{margin-top:8px} .quick{display:flex;flex-wrap:wrap;gap:8px} .btn{display:inline-flex;align-items:center;min-height:38px;padding:6px 12px;border:1px solid var(--line);border-radius:8px;color:var(--ink);text-decoration:none} a.btn:hover,a.card:hover{background:var(--soft)}
.btn.on{background:var(--soft);font-weight:600} .btn.mine{border-color:var(--act)}
.cards{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-bottom:8px} .card{display:grid;gap:2px;padding:12px 14px;border:1px solid var(--line);border-radius:10px;color:var(--ink);text-decoration:none}
.links{list-style:none;padding:0} .links li{padding:5px 0;margin:0} details .links{margin-top:6px} details .live{margin-top:10px}
.new{margin-left:8px;padding:1px 7px;border-radius:999px;border:1px solid var(--act);color:var(--act);font-size:12px;font-weight:600}
ul,ol{margin:0;padding-left:20px} li{margin:4px 0}
.live{list-style:none;padding:0} .live li{border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:0 0 8px}
.meta{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center;font-size:14px;margin-top:4px}
.chip{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;font-size:13px}
.chip i{font-style:normal;font-weight:700;font-size:11px;width:18px;height:18px;border-radius:50%;display:inline-grid;place-items:center;background:var(--line);color:var(--ink)}
.chip.open i,.chip.likely i{background:var(--good);color:#191919} .chip.check i,.chip.rel1 i{background:var(--warn);color:#191919} .chip.rel2 i{background:var(--good);color:#191919} .chip.rel0 i{background:var(--crit);color:#fff}
.warn{background:var(--soft);border-radius:10px;padding:10px 14px 10px 30px;margin-top:12px;font-size:14px}
figure{margin:0 0 14px} figcaption{font-size:14px;font-weight:500;display:flex;align-items:center;gap:7px}
.dot{width:10px;height:10px;border-radius:3px} svg{width:100%;height:auto;display:block}
svg text{font:12px system-ui,sans-serif;fill:var(--ink2);text-anchor:middle} svg .cap{fill:var(--ink);font-weight:600;paint-order:stroke;stroke:var(--bg);stroke-width:5px} svg .avgt{text-anchor:start}
.axis{stroke:var(--line);stroke-width:1} .avg{stroke:var(--ink2);stroke-width:1.5;stroke-dasharray:6 4}
.bar{outline-offset:-2px} .bar:hover path{filter:brightness(1.12)}
.hb{display:grid;grid-template-columns:170px 1fr;gap:10px;align-items:center;font-size:14px;padding:3px 0}
.hb div{display:flex;align-items:center;gap:7px} .hb b{height:14px;min-width:2px;background:var(--s1);border-radius:0 4px 4px 0} .hb em{font-style:normal;font-variant-numeric:tabular-nums}
.steps li{margin:0 0 10px} dl{display:grid;grid-template-columns:max-content 1fr;gap:8px 14px;margin:0;font-size:14px} dd{margin:0}
details{border:1px solid var(--line);border-radius:10px;padding:9px 13px;margin-top:8px} summary{cursor:pointer} details p{margin:8px 0 0}
.tip{position:fixed;z-index:2147483002;background:var(--ink);color:var(--bg);font-size:13px;padding:5px 9px;border-radius:6px;pointer-events:none;max-width:280px}
@media (max-width:480px){header{padding:12px 12px 0}main{padding:14px 12px 40px}h2{font-size:16px}.top button{padding:6px 9px;min-height:36px;font-size:14px}[role=tab]{padding:7px 6px;font-size:14px}.tiles{gap:6px}.tile{padding:9px}.val{font-size:21px}.hb{grid-template-columns:120px 1fr}dl{grid-template-columns:1fr;gap:2px}dd{margin-bottom:8px}}
@media print{:host{display:none}}`;

  const host = h('div', { id: 'drh-stats-host' });
  const shadow = host.attachShadow({ mode: 'open' });
  const fab = h('button', { class: 'fab', onclick: () => toggle(true) });
  const head = h('header');
  const body = h('main', { tabindex: '-1' });
  const panel = h('section', { class: 'panel', role: 'dialog', 'aria-label': 'Assistant DRH', hidden: true }, head, body);
  const tip = h('div', { class: 'tip', hidden: true, role: 'status' });
  const root = h('div', { class: 'root', lang: 'fr' }, fab, panel, tip);
  shadow.append(h('style', null, CSS), root);

  function toggle(open) {
    state.open = open;
    if (open && P && state.scope === 'page' && !state.busy) readPage(); // les listes SharePoint arrivent parfois en retard
    panel.hidden = !open;
    fab.hidden = open;
    tip.hidden = true;
    if (open) { recall(); render(); body.focus(); retry(5); start(); } else { badge(); fab.focus(); }
  }
  /** Certaines listes SharePoint se remplissent après le chargement de la page. */
  function retry(left) {
    if (!P || !left || !state.open || state.busy || state.rows.length) return;
    setTimeout(() => {
      if (state.open && !state.busy && !state.rows.length) { readPage(); if (state.rows.length) { if (onSection()) { render(); start(); } } else retry(left - 1); }
    }, 1000);
  }

  const ask = (what) => { state.asking = what; render(); body.scrollTop = 0; body.focus(); };
  function render() {
    if (!state.open) return;
    const keepFocus = shadow.activeElement?.dataset?.id;
    const section = onSection();
    const title = section ? T.heading : 'Assistant DRH';
    const grades = [...new Map(merge().filter((r) => inPlace(r) && Core.forRole(r, state.role)).map((r) => [r.gradeKey, `${r.gradeLabel}${Core.stepOf(r) ? `, ${stepText(Core.stepOf(r))}` : ''}`]))].sort((a, b) => a[1].localeCompare(b[1], 'fr'));
    const regions = [...new Set(merge().filter((r) => (!state.view || r.origin === state.view) && inPlace(r) && Core.forRole(r, state.role)).map((r) => r.region))].filter((x) => x !== Core.CENTRAL).sort((a, b) => a.localeCompare(b, 'fr'));
    if (!/^(all|mine)$/.test(state.grade) && !grades.some((g) => g[0] === state.grade) || (state.grade === 'mine' && !mineRows().length)) state.grade = '';
    if (state.region && !regions.includes(state.region)) state.region = '';
    const pick = (id, label, val, opts, set) => h('select', { 'data-id': id, 'aria-label': label, onchange: (e) => { set(e.target.value); render(); } },
      opts.map(([v, t]) => h('option', { value: v, selected: v === val }, t)));
    const all = state.scope === 'all';

    const asking = state.role === null || state.asking;
    const close = h('button', { 'data-id': 'close', onclick: () => toggle(false) }, 'Fermer');
    if (asking) {
      head.replaceChildren(h('div', { class: 'top solo' }, h('h2', null, title), close));
      body.replaceChildren(...(state.role === null || state.asking === 'role' ? roleChooser() : state.asking === 'grade' ? gradeChooser() : regionChooser()).filter(Boolean));
      return;
    }
    head.replaceChildren(
      h('div', { class: 'top' }, h('h2', null, title), close),
      h('div', { class: 'acts' },
        h('button', { 'data-id': 'role', title: 'Changer de métier', onclick: () => ask('role') }, `Métier : ${shortRole()}`),
        state.role && h('button', { 'data-id': 'mygrade', title: 'Choisir votre grade actuel', onclick: () => ask('grade') }, `Grade : ${shortGrade()}`),
        h('button', { 'data-id': 'regions', title: 'Choisir les régions', onclick: () => ask('regions') }, `Régions : ${shortRegions()}`)),
      h('div', { class: 'hint', 'aria-live': 'polite' }, !section ? (state.tab === 'now' ? nowLine() : '') : state.busy || state.note || (all ? `${state.view ? VIEWS[state.view] : 'Toute la rubrique'} : ${plural(state.pages, 'page')} ${state.pages >= 2 ? 'lues' : 'lue'}${isConcours && state.view !== 'central' && state.regionsRead ? `, ${state.regionsRead} régions sur ${Core.REGION_NAMES.length}` : ''}` : `Cette page${isConcours && (Core.pageRegion(HERE) || Core.originOf(HERE, hub)) ? ` : ${Core.pageRegion(HERE) || VIEWS[Core.originOf(HERE, hub)]}` : ' seulement'}${state.pages > 1 ? ', historique compris' : ''}`)),
      section ? h('div', { class: 'row' },
        isConcours && all && pick('view', 'Organisateur', state.view, Object.entries(VIEWS), (v) => {
          if (state.loaded && state.loaded !== v) readAll(false, v); else state.view = v; // autre vue pas encore lue : on la lit
        }),
        grades.length > 1 && pick('grade', T.group, gradePick(), [...(mineRows().length ? [['mine', `Pour votre grade : ${stepName(state.mine.id, state.mine.n + 1)}, étape ${state.mine.n + 1}/${Core.ladderOf(state.mine.id).steps.length}`]] : []), ['all', T.allGroups], ...grades], (v) => { state.grade = v; }),
        regions.length > 1 && pick('region', T.facet, state.region, [['', state.regions.length && regions.some((r) => Core.REGION_NAMES.includes(r)) ? 'Vos régions' : T.allFacets], ...regions.map((r) => [r, r])], (v) => { state.region = v; }),
        (isConcours || SEEDS.length > 1) && h('button', { 'data-id': 'scope', disabled: !!state.busy, onclick: () => readAll(all, all ? state.loaded : '') }, all ? 'Actualiser' : T.readAll),
        all && h('button', { 'data-id': 'page', disabled: !!state.busy, onclick: () => { readPage(); render(); readLater(); } }, 'Cette page')) : '',
      h('div', { role: 'tablist' }, [['now', 'En ce moment'], P && ['report', 'Rapport'], P && ['data', 'Données'], ['links', 'Liens'], ['guide', 'Guide']].filter(Boolean).map(([k, t]) =>
        h('button', { role: 'tab', 'data-id': k, 'aria-selected': String(state.tab === k), onclick: () => goTab(k) }, t))));

    const rows = section ? visible() : [];
    const content = state.tab === 'now' ? tabNow() : state.tab === 'links' ? tabLinks() : state.tab === 'guide' ? tabGuide() : !rows.length ? emptyState() : state.tab === 'data' ? tabData(rows) : tabReport(rows);
    body.replaceChildren(...content.flat(Infinity).filter(Boolean));
    head.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (keepFocus) root.querySelector(`[data-id="${keepFocus}"]`)?.focus();
  }

  /* ---------- infobulles et clavier ---------- */
  function showTip(e) {
    const t = e.target.closest?.('[data-tip]');
    if (!t) { tip.hidden = true; return; }
    const b = t.getBoundingClientRect();
    tip.textContent = t.dataset.tip;
    tip.hidden = false;
    const w = tip.offsetWidth;
    tip.style.left = `${Math.max(6, Math.min(innerWidth - w - 6, b.left + b.width / 2 - w / 2))}px`;
    tip.style.top = `${Math.max(6, b.top - tip.offsetHeight - 4)}px`;
  }
  body.addEventListener('pointerover', showTip);
  body.addEventListener('focusin', showTip);
  body.addEventListener('scroll', () => { tip.hidden = true; });
  body.addEventListener('pointerleave', () => { tip.hidden = true; });
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && state.open) toggle(false); });

  recall();
  badge();
  document.body.append(host);
  if (P && location.hash === '#drh-stats') { state.tab = 'report'; toggle(true); } // venu d'une carte de l'assistant
}

if (typeof document === 'undefined') module.exports = Core; // tests Node
else startApp();
