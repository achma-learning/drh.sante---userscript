// Tire des pages réelles (test/fixtures) les seules lignes de tableau, pour la démo : demo/data.js.
// Usage : node demo/extract.js
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const PAGES = { Concours_Ex_C: 'Concours_Ex_C', 'ConcoursRegion/Dakhla-Oued-Ed-Dahab': 'Dakhla', Concours_Ex_D_Medical_C: 'Concours_Ex_D_Medical_C',
  EAP_D: 'EAP_D', EAP_D_Medical: 'EAP_D_Medical', MA_D: 'MA_D', AC_D: 'AC_D' };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const out = {};
  for (const [name, file] of Object.entries(PAGES)) {
    const html = fs.readFileSync(path.join(__dirname, '../test/fixtures', `${file}.html`), 'utf8').replace(/<script[\s\S]*?<\/script>/gi, '');
    out[name] = await page.evaluate((h) => {
      const d = new DOMParser().parseFromString(h, 'text/html');
      // « 720<br>30 TTA » doit rester « 720 30 TTA », pas « 72030 TTA ».
      d.querySelectorAll('td br, td p, td div, th br').forEach((x) => x.before(' '));
      const c = (e) => (e?.textContent || '').replace(/[\u200b\s]+/g, ' ').trim();
      const res = [];
      for (const t of d.querySelectorAll('table')) {
        if (t.querySelector('table') || !/Session/.test(c(t.rows[0]))) continue;
        const before = (sel, re) => c([...d.querySelectorAll(sel)].filter((x) => re.test(c(x)) && x.childElementCount < 4 && x.compareDocumentPosition(t) & 4).pop());
        const more = [...d.querySelectorAll('a')].find((a) => /^Toutes( les Sessions)?$/.test(c(a)) && t.compareDocumentPosition(a) & 4);
        const head = [...t.rows[0].cells].map(c);
        res.push({
          block: /postes ouverts/i.test(head[6] || '') ? before('h3', /^(?!Corps)/) : '',
          corps: before('h3,span', /^Corps ?:/).replace(/^Corps ?: ?/, ''),
          more: more ? decodeURI(more.getAttribute('href')).replace(/^.*\/Pages\//i, '').replace('.aspx', '') : '',
          head,
          // Une cellule : son texte, précédé de « @ » si elle contient un lien.
          rows: [...t.rows].slice(1).filter((r) => r.cells.length > 5).map((r) => [...r.cells].map((x) => (x.querySelector('a[href]') ? '@' : '') + c(x))),
        });
      }
      return res;
    }, html);
    console.log(name, out[name].map((t) => `${t.block || '-'}/${t.corps || '-'} ${t.rows.length} [${t.more}]`).join(' ; '));
  }
  fs.writeFileSync(path.join(__dirname, 'data.js'), `// Produit par demo/extract.js : lignes publiques de drh.sante.gov.ma, relevées le 26/12/2026.\nconst REAL = ${JSON.stringify(out)};\n`);
  await browser.close();
})();
