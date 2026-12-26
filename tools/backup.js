// Copie les documents du site dans le dépôt. À lancer depuis une connexion marocaine : ailleurs, le site coupe la connexion.
//   node tools/backup.js                     → avis, formulaires, calendriers, postes ouverts → docs/
//   node tools/backup.js --noms <dossier>    → listes de candidats et résultats → un dossier hors du dépôt public
//   --max 50 limite le nombre de fichiers. On peut l'arrêter et le relancer : il reprend où il en était.
// Le journal fichiers.csv garde l'état de chaque adresse : c'est aussi la liste des liens cassés.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { parseCsv, csv, DOCS, DATA } = require('./snapshot.js');

const HEAD = ['fichier', 'etat', 'octets', 'sha256', 'date', 'adresse'];
const LIMIT = 95 * 1024 * 1024; // GitHub refuse les fichiers de plus de 100 Mo
/** Un vrai document, pas une page d'erreur servie à sa place. */
const isDocument = (b) => /^(%PDF|PK\x03\x04|Rar!|\xD0\xCF\x11\xE0|\x89PNG|\xFF\xD8\xFF)/.test(b.subarray(0, 1024).toString('latin1').trimStart());

async function get(address) {
  const tries = [address, address.split('?')[0].replace(/-$/, '').replace('://auth-', '://')].filter((x, i, a) => a.indexOf(x) === i);
  let state = '';
  for (const url of tries) {
    for (let n = 0; n < 2; n++) {
      try {
        const r = await fetch(url, { signal: AbortSignal.timeout(90000) });
        if (!r.ok) { state = `erreur ${r.status}`; break; }
        const body = Buffer.from(await r.arrayBuffer());
        if (isDocument(body)) return { state: body.length > LIMIT ? 'trop gros' : 'ok', body };
        state = 'pas un document';
        break;
      } catch (e) { state = `sans réponse (${e.cause?.code || e.name})`; await new Promise((r) => setTimeout(r, 1500)); }
    }
  }
  return { state };
}

async function backup({ names = false, out = DOCS, max = Infinity, pause = 400, list = path.join(DATA, 'documents.csv') } = {}) {
  const [, ...docs] = parseCsv(fs.readFileSync(list, 'utf8'));
  const journal = path.join(names ? out : path.join(out, 'data'), 'fichiers.csv');
  const done = new Map(fs.existsSync(journal) ? parseCsv(fs.readFileSync(journal, 'utf8')).slice(1).map((l) => [l[5], l]) : []);
  const save = () => fs.writeFileSync(journal, csv([HEAD, ...[...done.values()].sort((a, b) => (a[0] < b[0] ? -1 : 1))]));
  const queue = docs.filter((d) => (d[3] !== 'non') === names && done.get(d[5])?.[1] !== 'ok').slice(0, max);
  const total = queue.length;
  fs.mkdirSync(path.dirname(journal), { recursive: true });
  const worker = async () => {
    for (let d; (d = queue.shift());) {
      const [address, file] = [d[5], d[6]];
      const { state, body } = await get(address);
      if (state === 'ok') { fs.mkdirSync(path.dirname(path.join(out, file)), { recursive: true }); fs.writeFileSync(path.join(out, file), body); }
      done.set(address, [file, state, body?.length || '', body ? createHash('sha256').update(body).digest('hex') : '', new Date().toISOString().slice(0, 10), address]);
      save();
      console.log(`${total - queue.length}/${total} ${state} ${file}`);
      await new Promise((r) => setTimeout(r, pause));
    }
  };
  await Promise.all([worker(), worker()]); // deux à la fois : on ménage le serveur
  const count = {};
  for (const l of done.values()) count[l[1]] = (count[l[1]] || 0) + 1;
  return count;
}

module.exports = { backup };
if (require.main === module) {
  const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
  const names = process.argv.includes('--noms');
  const out = names ? arg('--noms') && path.resolve(arg('--noms')) : DOCS;
  const repo = path.resolve(__dirname, '..');
  if (!out || (names && (out === repo || out.startsWith(repo + path.sep)))) {
    console.error('Donnez un dossier hors du dépôt : ces fichiers contiennent des noms, et le dépôt est public.');
    process.exitCode = 1;
  } else backup({ names, out, max: +(arg('--max') || Infinity) }).then((c) => console.log(c));
}
