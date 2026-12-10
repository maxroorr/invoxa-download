// INVOXA Invoice Studio — Windows desktop shell (Electron) · Made by NEXORA LLC
const { app, BrowserWindow, ipcMain, dialog, shell, Menu, nativeTheme, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');

app.setAppUserModelId('com.nexorallc.invoxa');
if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }

const DATA_DIR = app.getPath('userData');
const DATA_FILE = path.join(DATA_DIR, 'invoxa-data.json');
const WIN_FILE = path.join(DATA_DIR, 'window.json');
const BACKUP_DIR = path.join(app.getPath('documents'), 'INVOXA', 'Backups');
let win = null;

function readJSON(f, fb) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return fb; } }
function writeAtomic(f, text) { const tmp = f + '.tmp'; fs.writeFileSync(tmp, text, 'utf8'); fs.renameSync(tmp, f); }

function dailyBackup() {
  try {
    if (!fs.existsSync(DATA_FILE)) return;
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    const d = new Date(); const name = `INVOXA-Auto-Backup-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
    const target = path.join(BACKUP_DIR, name);
    if (!fs.existsSync(target)) fs.copyFileSync(DATA_FILE, target);
    const all = fs.readdirSync(BACKUP_DIR).filter(n => n.startsWith('INVOXA-Auto-Backup-')).sort();
    while (all.length > 30) fs.unlinkSync(path.join(BACKUP_DIR, all.shift()));
  } catch (e) { /* backup is best-effort */ }
}

function createWindow() {
  const st = readJSON(WIN_FILE, { width: 1400, height: 880, max: true, full: true });
  if (st.full === undefined) st.full = true;
  win = new BrowserWindow({
    width: st.width, height: st.height, x: st.x, y: st.y, minWidth: 980, minHeight: 640,
    title: 'INVOXA Invoice Studio', backgroundColor: '#f4f6f5', show: false,
    icon: path.join(__dirname, 'build', 'icon.ico'),
    frame: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, spellcheck: true }
  });
  Menu.setApplicationMenu(null); nativeTheme.themeSource = 'light';
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  win.once('ready-to-show', () => { if (st.max) win.maximize(); if (st.full) win.setFullScreen(true); win.show(); });
  win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11') { e.preventDefault(); win.setFullScreen(!win.isFullScreen()); } });
  const tellFull = () => { try { win.webContents.send('win:full', win.isFullScreen()); } catch (e) {} };
  win.on('enter-full-screen', tellFull); win.on('leave-full-screen', tellFull);
  const saveState = () => { if (!win || win.isDestroyed()) return; const b = win.getNormalBounds(); fs.writeFileSync(WIN_FILE, JSON.stringify({ ...b, max: win.isMaximized(), full: win.isFullScreen() })); };
  win.on('close', saveState);
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^(https?|mailto):/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) { e.preventDefault(); if (/^(https?|mailto):/.test(url)) shell.openExternal(url); } });
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
/* Encrypted DNS (DNS-over-HTTPS) so INVOXA Cloud stays reachable on networks whose DNS blocks or breaks our domain; falls back to normal DNS */
function secureDns() { try { app.configureHostResolver({ enableBuiltInResolver: true, secureDnsMode: 'automatic', secureDnsServers: ['https://cloudflare-dns.com/dns-query', 'https://dns.google/dns-query'] }); } catch (e) {} }
app.whenReady().then(() => { secureDns(); dailyBackup(); createWindow(); setupUpdates(); });

/* ---- automatic updates: downloads new versions from the INVOXA download page in the background ---- */
let autoUpdater = null; try { ({ autoUpdater } = require('electron-updater')); } catch (e) {}
function setupUpdates() {
  if (!autoUpdater || !app.isPackaged) return;
  autoUpdater.autoDownload = true; autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-downloaded', info => { if (win && !win.isDestroyed()) win.webContents.send('update:ready', info && info.version); });
  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  setTimeout(check, 8000); setInterval(check, 3 * 3600e3);
}
ipcMain.handle('win:min', () => { win && win.minimize(); return true; });
ipcMain.handle('win:max', () => { if (!win) return false; if (win.isFullScreen()) win.setFullScreen(false); else if (win.isMaximized()) win.unmaximize(); else win.maximize(); return true; });
ipcMain.handle('win:fullToggle', () => { if (!win) return false; win.setFullScreen(!win.isFullScreen()); return win.isFullScreen(); });
ipcMain.handle('win:isFull', () => !!(win && win.isFullScreen()));
ipcMain.handle('win:close', () => { win && win.close(); return true; });
ipcMain.handle('update:install', () => { if (autoUpdater) setImmediate(() => autoUpdater.quitAndInstall(true, true)); return true; });
app.on('window-all-closed', () => app.quit());

/* ---------- data ---------- */

/* ---- device identity + encrypted account store (licence is bound to this PC) ---- */
const crypto = require('crypto'); const os = require('os'); const { execFileSync } = require('child_process');
let DEVICE = null;
function machineId() {
  try { if (process.platform === 'win32') { const out = execFileSync('reg', ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid'], { encoding: 'utf8', windowsHide: true }); const m = out.match(/MachineGuid\s+REG_SZ\s+([\w-]+)/i); if (m) return m[1]; } } catch (e) {}
  try { if (process.platform === 'linux') return fs.readFileSync('/etc/machine-id', 'utf8').trim(); } catch (e) {}
  const macs = Object.values(os.networkInterfaces()).flat().filter(n => n && !n.internal && n.mac && n.mac !== '00:00:00:00:00:00').map(n => n.mac).sort();
  return os.hostname() + '|' + macs.join(',') + '|' + os.cpus()[0]?.model;
}
ipcMain.handle('device:info', () => {
  if (!DEVICE) { const raw = machineId() + '|' + os.platform() + '|' + os.arch();
    DEVICE = { hash: crypto.createHash('sha256').update('invoxa.v1|' + raw).digest('hex'), name: os.hostname(), os: (process.platform === 'win32' ? 'Windows ' : os.type() + ' ') + os.release() }; }
  return DEVICE;
});
const SECURE_FILE = () => path.join(app.getPath('userData'), 'account.bin');
ipcMain.on('secure:get', (e, key) => {
  try { const f = SECURE_FILE(); if (!fs.existsSync(f)) return e.returnValue = null; const buf = fs.readFileSync(f);
    const txt = safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(buf) : buf.toString('utf8'); const o = JSON.parse(txt); e.returnValue = o[key] ?? null; } catch (x) { e.returnValue = null; }
});
ipcMain.on('secure:set', (e, key, val) => {
  try { const f = SECURE_FILE(); let o = {}; try { const buf = fs.readFileSync(f); o = JSON.parse(safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(buf) : buf.toString('utf8')); } catch (x) {}
    o[key] = val; const txt = JSON.stringify(o); fs.writeFileSync(f, safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(txt) : Buffer.from(txt)); e.returnValue = true; } catch (x) { e.returnValue = false; }
});

ipcMain.handle('app:admin', (e, u) => {
  const ok = /^https:\/\/(invoxa\.nexorallc\.co|invoxa\.nexorallc\.workers\.dev)\/admin\//.test(String(u)); if (!ok) return false;
  const w = new BrowserWindow({ width: 1320, height: 860, minWidth: 900, minHeight: 600, title: 'INVOXA Admin', backgroundColor: '#f4f6f5', autoHideMenuBar: true,
    icon: path.join(__dirname, 'build', 'icon.ico'), webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true } });
  w.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  w.loadURL(u); return true;
});
ipcMain.handle('app:external', (e, u) => { if (/^(https:|mailto:)/.test(String(u))) shell.openExternal(u); return true; });
ipcMain.on('data:load', e => { try { e.returnValue = fs.existsSync(DATA_FILE) ? fs.readFileSync(DATA_FILE, 'utf8') : ''; } catch (x) { e.returnValue = ''; } });
ipcMain.handle('data:save', (e, text) => { try { writeAtomic(DATA_FILE, text); return true; } catch (x) { return false; } });
ipcMain.handle('app:info', () => ({ version: app.getVersion(), dataFile: DATA_FILE, backupDir: BACKUP_DIR }));
ipcMain.handle('app:open', (e, which) => { const p = which === 'backups' ? BACKUP_DIR : DATA_DIR; fs.mkdirSync(p, { recursive: true }); return shell.openPath(p); });

/* ---------- files ---------- */
const FILTERS = { pdf: ['PDF Document', ['pdf']], csv: ['CSV Spreadsheet', ['csv']], json: ['INVOXA Backup', ['json']] };
ipcMain.handle('file:save', async (e, { name, data }) => {
  const ext = (name.split('.').pop() || '').toLowerCase(); const f = FILTERS[ext];
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), name), filters: f ? [{ name: f[0], extensions: f[1] }] : [] });
  if (r.canceled || !r.filePath) return { ok: false };
  fs.writeFileSync(r.filePath, Buffer.from(data));
  return { ok: true, path: r.filePath };
});
ipcMain.handle('file:show', (e, p) => { shell.showItemInFolder(p); return true; });

/* ---------- printing ---------- */
ipcMain.handle('print:list', async () => { try { return (await win.webContents.getPrintersAsync()).map(p => ({ name: p.name, display: p.displayName || p.name, isDefault: !!p.isDefault })); } catch (e) { return []; } });
ipcMain.handle('print:run', (e, o) => new Promise(res => {
  const opts = { silent: !!o.silent, printBackground: true, copies: Math.max(1, o.copies || 1), margins: { marginType: 'none' } };
  if (o.deviceName) opts.deviceName = o.deviceName;
  if (o.widthMM && o.heightMM) opts.pageSize = { width: Math.round(o.widthMM * 1000), height: Math.round(o.heightMM * 1000) };
  else if (o.pageSize) opts.pageSize = o.pageSize;
  win.webContents.print(opts, (ok, reason) => res({ ok, reason: reason || '' }));
}));
ipcMain.handle('print:pdf', async (e, o) => {
  try {
    const opts = { printBackground: true, margins: { marginType: 'none' }, preferCSSPageSize: true };
    if (o.widthMM && o.heightMM) opts.pageSize = { width: o.widthMM / 25.4, height: o.heightMM / 25.4 };
    else if (o.pageSize) opts.pageSize = o.pageSize;
    const buf = await win.webContents.printToPDF(opts);
    const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), o.name || 'Document.pdf'), filters: [{ name: 'PDF Document', extensions: ['pdf'] }] });
    if (r.canceled || !r.filePath) return { ok: false };
    fs.writeFileSync(r.filePath, buf);
    if (o.open) shell.openPath(r.filePath);
    return { ok: true, path: r.filePath };
  } catch (x) { return { ok: false, error: String(x && x.message || x) }; }
});
