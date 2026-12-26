// Pages d'essai. Colonnes et lignes 2022-2024 reprises du texte indexé de drh.sante.gov.ma ;
// le HTML autour et les lignes 2026-2027 sont FICTIFS (le site était injoignable à l'écriture).
const head = (extra = '') => `<tr><td><strong>Date de Session</strong></td><td>Date de&nbsp;Publication</td><td>Grade</td><td>Avis</td><td>Postes Ouverts</td>${extra}<td>Formulaire</td><td>Candidats convoqués à l'épreuve écrite</td><td>Résultat</td></tr>`;
const row = (s, p, g, r, n, o = {}) => `<tr><td>${s}</td><td>${p}</td><td>${g}</td><td>${r ? `<a href="${o.href || `/Documents/${encodeURIComponent(r + s)}.pdf`}">${r}</a>` : '\u200b'}</td><td>${n}</td>${o.extra ?? ''}<td><a href="/f.pdf">Formulaire</a></td><td>${o.cand ? '<a href="/c.pdf">Liste</a>' : '\u200b'}</td><td>${o.res ? "<a href='/r.pdf'>Avis d'affectation</a>" : '&nbsp;'}</td></tr>`;
const wrap = (body, nav = '') => `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Concours - DRH</title></head><body><form id="aspnetForm"><nav>${nav}</nav><table class="layout"><tr><td>Session Grade Postes<div>${body}</div></td></tr></table></form></body></html>`;
const nav = ['Oriental', 'Marrakech-Safi', 'Souss-Massa', 'Dakhla-Oued-Ed-Dahab'].map((r) => `<a href="/Pages/ConcoursRegion/${r}.aspx">${r}</a>`).join('') + '<a href="/Pages/Accueil.aspx">x</a><a href="/Pages/EAP_D.aspx">EAP</a>';

const M = 'Medecin Premier Grade', P = 'Pharmacien Premier Grade';
const oriental = wrap(`<h2>Corps médical</h2><table>${head()}
${row('10/01/2027', '18/12/2026', 'Médecin 1er grade', 'Oriental', '12')}
${row('20/01/2027', '18/12/2026', P, 'Oriental', '03')}
${row('<span>2</span>2/09/2024', '26/07/2024', M, 'Oriental', '07', { cand: 1, res: 1 })}
${row('07/07/2024', '14/06/2024', M, 'Oriental', '13', { res: 1 })}
${row('31/03/2024', '', M, 'Oriental', '24')}
${row('12/11/2023', '24/10/2023', 'Medecin<br>Premier Grade', 'Oriental', '38', { res: 1 })}
</table><h2>Corps paramédical</h2><table>${head()}
${row('14/07/2024', '14/06/2024', 'Infirmier(e) et Technicien de Santé 1er Grade (préparateur en pharmacie)', 'Oriental', '108')}
</table><h2>Corps administratif</h2><table>${head()}
${row('21/07/2024', '', 'Adjoint Administratif 2eme Grade (Aide soignant)', 'Oriental', '35')}
</table>`, nav);
const marrakech = wrap(`<table>${head()}
${row('23/06/2024', '27/05/2024', M, 'Marrakech-Safi', '08')}
${row('25/02/2024', '07/02/2024', M, 'Marrakech-Safi', '30')}
${row('25/02/2024', '07/02/2024', P, 'Marrakech-Safi', '05')}
${row('12/02/2023', '23/01/2023', M, 'Marrakech-Safi', '55')}
${row('12/02/2023', '23/01/2023', P, 'Marrakech-Safi', '05')}
</table>`, nav);
const souss = wrap(`<table>${head('<td>Date limite de dépôt</td>')}
${row('03/01/2027', '01/12/2026', M, 'Souss-Massa', '40', { extra: '<td>28/12/2026</td>' })}
${row('03/01/2027', '01/12/2026', P, 'Souss-Massa', '04', { extra: '<td>18/12/2026</td>', href: 'javascript:alert(1)' })}
${row('14/07/2024', '', M, 'Souss-Massa', '40', { extra: '<td></td>' })}
${row('14/07/2024', '', P, 'Souss-Massa', '-', { extra: '<td></td>' })}
</table><a href="/Pages/ConcoursRegion/Concours_Ex_D_Medical_D_SM.aspx">Toutes les Sessions</a>`, nav);
// Historique : reprend des concours déjà présents sur les pages régionales.
const medical = wrap(`<table>${head()}
${row('25/02/2024', '07/02/2024', M, 'Marrakech-Safi', '30', { href: '/autre/chemin.pdf', res: 1 })}
${row('07/07/2024', '14/06/2024', M, 'Oriental', '13')}
</table>`, nav);
const national = wrap(`<table>${head()}${row('07/05/2023', '13/04/2023', P, '', '30')}</table>`, nav);
module.exports = { oriental, marrakech, souss, medical, national, vide: wrap('<p>Page vide</p>', nav) };
