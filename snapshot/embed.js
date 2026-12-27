// Recopie l'instantané dans le script : node snapshot/embed.js
// À relancer après chaque export de l'archive privée. Le script ne peut lire aucun autre site, donc ses données sont écrites dans le fichier.
// Un nouveau corps vérifié n'a besoin que de son fichier `faits-….csv` (mêmes colonnes que faits-medicaux.csv) et d'une ligne dans CHECKED.
const fs = require('node:fs');
const path = require('node:path');

const SCRIPT = path.join(__dirname, '../drh-concours-stats.user.js');
const START = '  /* >>> instantané : écrit par snapshot/embed.js, ne pas modifier à la main */\n';
const END = '  /* <<< instantané */\n';
const CHECKED = { 'faits-medicaux.csv': 'Médical', 'faits-paramedicaux.csv': 'Paramédical', 'faits-administratifs.csv': 'Administratif et technique' };
const KINDS = { Concours: 'concours', "Examens d'aptitude": 'eap' };
/**
 * Historiques que l'instantané contient en entier, avec leur première année complète : elle peut entrer dans une moyenne.
 * Concours paramédicaux : ils commencent le 02/10/2022, donc 2022 n'a que trois mois. Pas les concours médicaux ni les examens administratifs :
 * une de leurs listes est coupée (voir « Not captured » et les années marquées * dans STATS.md).
 */
const WHOLE = { 'eap|Médical': 2020, 'eap|Paramédical': 2019, 'concours|Paramédical': 2023 };

function parse(text) {
  const [head, ...lines] = text.replace(/^\ufeff/, '').trim().split(/\r?\n/)
    .map((l) => [...l.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map((m) => (m[1].startsWith('"') ? m[1].slice(1, -1).replace(/""/g, '"') : m[1])));
  return lines.map((l) => Object.fromEntries(head.map((k, i) => [k, l[i] ?? ''])));
}
const read = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');

/** Bloc de code écrit dans le script. `regions` : noms des 12 régions, dans l'ordre du script. */
function block(regions) {
  const day = read('STATS.md').match(/^# Statistics of (\d{4}-\d\d-\d\d)$/m)[1];
  const place = (name) => {
    if (!name) return '-';
    if (name === 'Administration centrale') return 'C';
    if (name === 'Région non précisée') return 'N';
    const i = regions.indexOf(name);
    if (i < 0) throw new Error(`Région inconnue : ${name}`);
    return i;
  };
  const table = (rows) => { // une ligne de code par corps et grade
    const groups = new Map();
    for (const [key, ...cells] of rows) { const k = JSON.stringify(key); groups.set(k, [...(groups.get(k) || []), cells.map((x) => (x === '' ? '-' : x)).join(' ')]); }
    return [...groups].map(([k, l]) => `      [${JSON.parse(k).map((x) => (x.includes("'") ? JSON.stringify(x) : `'${x}'`)).join(', ')}, '${l.sort().reverse().join(', ')}'],\n`).join('');
  };
  const checked = Object.keys(CHECKED).filter((f) => fs.existsSync(path.join(__dirname, f))).flatMap((f) => parse(read(f)).map((r) =>
    [[KINDS[r.rubrique], CHECKED[f], r.metier, r.grade], r.session, r.date_limite, r.postes, r.convoques, r.admis, place(r.region), r.annonce_site === 'non' ? 'x' : '-']));
  const shown = parse(read('annonces.csv')).filter((r) => KINDS[r.rubrique]).map((r) => [[KINDS[r.rubrique], r.corps, r.grade], r.session, r.publication, r.postes, place(r.region)]);
  return `${START}  const SNAPSHOT = {
    read: '${day}',
    whole: { ${Object.entries(WHOLE).map(([k, y]) => `'${k}': ${y}`).join(', ')} }, // historiques entiers : première année complète
    // Relu dans les avis, listes et résultats : épreuve, date limite, postes, convoqués, admis, région, « x » si le site ne l'annonçait pas.
    checked: [
${table(checked)}    ],
    // Affiché par le site ce jour-là : épreuve, publication, postes, région.
    shown: [
${table(shown)}    ],
  };
${END}`;
}
const current = (source) => source.slice(source.indexOf(START), source.indexOf(END) + END.length);

module.exports = { block, current, parse, CHECKED };
if (require.main === module) {
  const source = fs.readFileSync(SCRIPT, 'utf8');
  const { REGION_NAMES } = require(SCRIPT);
  fs.writeFileSync(SCRIPT, source.replace(current(source), () => block(REGION_NAMES)));
  console.log('Script à jour. Augmentez @version, puis lancez les tests.');
}
