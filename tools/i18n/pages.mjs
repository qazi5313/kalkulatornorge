// Én liste over oversatte sider: den står i js/lang.js (språkknappen),
// og både sidebyggeren og kalkulatortesten leser den derfra.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const src = readFileSync(fileURLToPath(new URL('../../js/lang.js', import.meta.url)), 'utf8');
const m = src.match(/var PAGES = (\{[\s\S]*?\});/);
if (!m) throw new Error('Fant ikke PAGES i js/lang.js');
/** norsk fil -> filnavn i /en/ og /uk/ */
export const PAGE_SLUGS = JSON.parse(m[1].replace(/'/g, '"'));
export const LANGS = ['en', 'uk'];
