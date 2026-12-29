import { page, SEED } from './lib.mjs';
const J = await page(9444); console.log('plugins', await J(`JSON.stringify((Capacitor.PluginHeaders||[]).map(h=>h.name))`)); console.log('docs', await J(SEED)); await new Promise(r => setTimeout(r, 25000));
try { console.log('error text:', await Promise.race([J(`(document.querySelector('.wa-err:not([hidden])')||{}).innerText||'none'`), new Promise(r => setTimeout(() => r('page paused behind whatsapp'), 5000))])); } catch (e) { console.log(String(e)); }
process.exit(0);
