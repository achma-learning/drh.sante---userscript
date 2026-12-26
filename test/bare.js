// Le script sans son instantané ni ses avis relus. Pour les tests sur des pages inventées : les vrais chiffres ne doivent pas s'y mêler.
const fs = require('node:fs');
const path = require('node:path');
const { current } = require('../snapshot/embed.js');

const source = fs.readFileSync(path.join(__dirname, '../drh-concours-stats.user.js'), 'utf8');
module.exports = source.replace(current(source), () => "  const SNAPSHOT = { read: '2026-12-26', whole: [], checked: [], shown: [] };\n");
