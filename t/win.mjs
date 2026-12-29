import { page, SEED } from './lib.mjs';
const J = await page(9333, 'index.html'); console.log('docs', await J(SEED));
for (let i = 0; i < 60; i++) { const s = await J(`(document.querySelector('.wa-steps')||document.querySelector('.wa-err:not([hidden])')||{}).innerText||''`); if (s) { console.log('SCREEN:', s.replace(/\n/g, ' | ')); break; } await new Promise(r => setTimeout(r, 500)); }
process.exit(0);
