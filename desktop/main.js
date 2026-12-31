// INVOXA Invoice Studio — Windows desktop shell (Electron) · Made by NEXORA LLC
const { app, BrowserWindow, WebContentsView, session, ipcMain, dialog, shell, Menu, nativeTheme, safeStorage } = require('electron');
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
    for (const n of fs.readdirSync(DATA_DIR)) { const m = n.match(/^invoxa-data-(b[a-z0-9]{4,14})\.json$/); if (!m) continue; const t2 = target.replace('.json', `-${m[1]}.json`); if (!fs.existsSync(t2)) fs.copyFileSync(path.join(DATA_DIR, n), t2); }
    const all = fs.readdirSync(BACKUP_DIR).filter(n => n.startsWith('INVOXA-Auto-Backup-')).sort();
    while (all.length > 30 * Math.max(1, new Set(all.map(n => (n.match(/-(b[a-z0-9]{4,14})\.json$/) || [])[1] || '')).size)) fs.unlinkSync(path.join(BACKUP_DIR, all.shift()));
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
  win.on('close', saveState); win.on('closed', () => { if (scr && !scr.isDestroyed()) scr.destroy(); if (waWin && !waWin.isDestroyed()) waWin.destroy(); });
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
  if (!autoUpdater || !app.isPackaged || process.windowsStore) return;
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
ipcMain.handle('update:check', async () => { if (!autoUpdater || !app.isPackaged || process.windowsStore) return { ok: false, store: !!process.windowsStore }; try { const r = await autoUpdater.checkForUpdates(); return { ok: true, version: r && r.updateInfo && r.updateInfo.version }; } catch (e) { return { ok: false, error: String(e && e.message || e) }; } });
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
/* every business of the account has its own data file; the first one keeps the old name */
const bookFile = b => (/^b[a-z0-9]{4,14}$/.test(String(b || '')) ? path.join(DATA_DIR, `invoxa-data-${b}.json`) : DATA_FILE);
ipcMain.on('data:load', (e, b) => { try { const f = bookFile(b); e.returnValue = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; } catch (x) { e.returnValue = ''; } });
ipcMain.handle('data:save', (e, text, b) => { try { writeAtomic(bookFile(b), text); return true; } catch (x) { return false; } });
ipcMain.handle('data:clearBooks', () => { try { for (const n of fs.readdirSync(DATA_DIR)) if (/^invoxa-data-b[a-z0-9]{4,14}\.json$/.test(n)) fs.unlinkSync(path.join(DATA_DIR, n)); return true; } catch (x) { return false; } });
/* customer screen: a second window for a second monitor, it only shows what the counter sends */
let scr = null;
ipcMain.handle('screen:open', (e, on) => {
  if (!on) { if (scr && !scr.isDestroyed()) scr.close(); return false; }
  if (scr && !scr.isDestroyed()) { scr.show(); return true; }
  const { screen } = require('electron'); const here = screen.getDisplayMatching(win.getBounds()); const other = screen.getAllDisplays().find(d => d.id !== here.id); const b = (other || here).bounds;
  scr = new BrowserWindow({ x: other ? b.x : b.x + 80, y: other ? b.y : b.y + 80, width: other ? b.width : 960, height: other ? b.height : 600, fullscreen: !!other, title: 'INVOXA Customer Screen', backgroundColor: '#0d1f17', autoHideMenuBar: true, icon: path.join(__dirname, 'build', 'icon.ico'), webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false } });
  scr.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); scr.webContents.on('will-navigate', x => x.preventDefault()); scr.on('closed', () => { scr = null; if (win && !win.isDestroyed()) win.webContents.send('screen:data', { closed: true }); });
  scr.loadFile(path.join(__dirname, 'app', 'display.html')); return other ? 'second' : true;
});
ipcMain.on('screen:data', (e, d) => { if (e.sender === win.webContents) { if (scr && !scr.isDestroyed()) scr.webContents.send('screen:data', d); } else if (win && !win.isDestroyed()) win.webContents.send('screen:data', { ask: true }); });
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
/* ---- direct ESC/POS printing: bytes go straight to the Windows print queue as a RAW job ----
   No page size is involved, so the driver can never feed the whole roll; the receipt ends where its commands end. */
const RAW_PS = `param([string]$Printer, [string]$File)
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @"
using System; using System.Runtime.InteropServices;
public static class InvoxaRaw {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  public class DOCINFO { public string pDocName; public string pOutputFile; public string pDataType; }
  [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)] public static extern bool OpenPrinter(string n, out IntPtr h, IntPtr d);
  [DllImport("winspool.drv", SetLastError = true)] public static extern bool ClosePrinter(IntPtr h);
  [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)] public static extern int StartDocPrinter(IntPtr h, int level, [In] DOCINFO di);
  [DllImport("winspool.drv", SetLastError = true)] public static extern bool EndDocPrinter(IntPtr h);
  [DllImport("winspool.drv", SetLastError = true)] public static extern bool StartPagePrinter(IntPtr h);
  [DllImport("winspool.drv", SetLastError = true)] public static extern bool EndPagePrinter(IntPtr h);
  [DllImport("winspool.drv", SetLastError = true)] public static extern bool WritePrinter(IntPtr h, byte[] b, int n, out int w);
  public static string Send(string printer, byte[] bytes) {
    IntPtr h;
    if (!OpenPrinter(printer, out h, IntPtr.Zero)) return "Could Not Open Printer (Error " + Marshal.GetLastWin32Error() + ")";
    try {
      var di = new DOCINFO { pDocName = "INVOXA Receipt", pDataType = "RAW" };
      if (StartDocPrinter(h, 1, di) == 0) return "Printer Refused The Job (Error " + Marshal.GetLastWin32Error() + ")";
      StartPagePrinter(h); int w; bool ok = WritePrinter(h, bytes, bytes.Length, out w); EndPagePrinter(h); EndDocPrinter(h);
      if (!ok || w != bytes.Length) return "Only " + w + " Of " + bytes.Length + " Bytes Were Sent";
      return "OK";
    } finally { ClosePrinter(h); }
  }
}
"@
[Console]::Out.Write([InvoxaRaw]::Send($Printer, [IO.File]::ReadAllBytes($File)))
`;
/* ---- Microsoft Store purchases (Store build only): StoreBridge.exe shares the package's Store identity ---- */
function storeBridge(args, timeoutMs = 120000) {
  return new Promise((resolve) => {
    if (!process.windowsStore) return resolve({ ok: false, message: 'Microsoft Store Purchases Work In The Store Version Of INVOXA' });
    const exe = path.join(process.resourcesPath, 'StoreBridge.exe');
    if (!fs.existsSync(exe)) return resolve({ ok: false, message: 'Store Bridge Is Missing — Please Reinstall INVOXA From The Microsoft Store' });
    const out = path.join(os.tmpdir(), 'invoxa-store-' + process.pid + '-' + Date.now() + '.json');
    require('child_process').execFile(exe, [...args, '--out', out], { windowsHide: true, timeout: timeoutMs }, () => {
      try { const j = JSON.parse(fs.readFileSync(out, 'utf8')); fs.rmSync(out, { force: true }); resolve(j); }
      catch (e) { resolve({ ok: false, message: 'The Microsoft Store Did Not Answer — Please Try Again' }); }
    });
  });
}
ipcMain.handle('store:available', () => !!process.windowsStore);
ipcMain.handle('store:products', () => storeBridge(['products']));
ipcMain.handle('store:licenses', () => storeBridge(['licenses']));
ipcMain.handle('store:buy', (e, storeId) => {
  let hwnd = '0';
  try { const b = win.getNativeWindowHandle(); hwnd = (b.length >= 8 ? b.readBigUInt64LE(0) : BigInt(b.readUInt32LE(0))).toString(); } catch (x) {}
  return storeBridge(['buy', String(storeId || '').replace(/[^A-Z0-9]/gi, '').slice(0, 12), hwnd], 15 * 60000);
});
ipcMain.handle('store:keys', (e, t) => storeBridge(['keys', String(t.collections_ticket || ''), String(t.purchase_ticket || ''), String(t.user_ref || '').replace(/[^A-Za-z0-9_-]/g, '')]));
ipcMain.handle('print:raw', async (e, o) => {
  try {
    if (process.platform !== 'win32') return { ok: false, reason: 'Direct Printing Works On Windows' };
    let printer = o.deviceName;
    if (!printer) { const list = await win.webContents.getPrintersAsync(); printer = (list.find(p => p.isDefault) || {}).name; }
    if (!printer) return { ok: false, reason: 'No Printer Selected' };
    const dir = path.join(os.tmpdir(), 'invoxa-print'); fs.mkdirSync(dir, { recursive: true });
    const ps = path.join(dir, 'rawprint.ps1'); if (!fs.existsSync(ps) || fs.readFileSync(ps, 'utf8') !== RAW_PS) fs.writeFileSync(ps, RAW_PS, 'utf8');
    const bin = path.join(dir, `job-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.bin`);
    fs.writeFileSync(bin, Buffer.from(o.data, 'base64'));
    const { execFile } = require('child_process');
    const out = await new Promise(res => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', ps, printer, bin], { windowsHide: true, timeout: 30000 }, (err, so, se) => res(err ? (String(se || err.message).trim() || 'Printing Failed') : String(so).trim())));
    try { fs.unlinkSync(bin); } catch (_) {}
    return out === 'OK' ? { ok: true, printer } : { ok: false, reason: out.split('\n').pop().slice(0, 200) };
  } catch (x) { return { ok: false, reason: String(x && x.message || x) }; }
});
const PDF_DEFAULT_DIR = () => path.join(app.getPath('documents'), 'INVOXA', 'PDF Copies');
const safeName = (v) => String(v || '').replace(/[<>:"/\\|?*\x00-\x1F]/g, '').replace(/\s+/g, ' ').trim().slice(0, 120) || 'Document';
ipcMain.handle('pdf:defaultDir', () => PDF_DEFAULT_DIR());
ipcMain.handle('pdf:pickDir', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Choose Where INVOXA Saves PDF Copies', properties: ['openDirectory', 'createDirectory'] });
  return r.canceled || !r.filePaths[0] ? null : r.filePaths[0];
});
ipcMain.handle('pdf:openDir', (e, dir) => { const d = dir && path.isAbsolute(dir) ? dir : PDF_DEFAULT_DIR(); fs.mkdirSync(d, { recursive: true }); shell.openPath(d); return true; });
/* ---- Send On WhatsApp: slip picture on disk, files on the clipboard (paste with Ctrl+V), chat opened ---- */
const WA_DIR = () => path.join(PDF_DEFAULT_DIR(), 'WhatsApp');
ipcMain.handle('wa:save', (e, { name, data }) => {
  try { fs.mkdirSync(WA_DIR(), { recursive: true }); const f = path.join(WA_DIR(), safeName(String(name).replace(/\.png$/i, '')) + '.png'); fs.writeFileSync(f, Buffer.from(data)); return { ok: true, path: f }; }
  catch (x) { return { ok: false, error: String(x && x.message || x) }; }
});
const CLIP_PS = `param([string]$List)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
$c = New-Object System.Collections.Specialized.StringCollection
foreach ($p in [IO.File]::ReadAllLines($List, [Text.Encoding]::UTF8)) { if ($p) { [void]$c.Add($p) } }
for ($i = 0; $i -lt 5; $i++) { try { [System.Windows.Forms.Clipboard]::SetFileDropList($c); break } catch { if ($i -eq 4) { throw }; Start-Sleep -Milliseconds 150 } }
[Console]::Out.Write('OK')
`;
async function copyFiles(paths) {
  try {
    if (process.platform !== 'win32') return { ok: false, error: 'Copying Files Works On Windows' };
    const root = path.resolve(WA_DIR()) + path.sep; // only the files INVOXA made for WhatsApp
    const list = (Array.isArray(paths) ? paths : []).map(p => path.resolve(String(p))).filter(p => p.startsWith(root) && fs.existsSync(p));
    if (!list.length) return { ok: false, error: 'Files Were Not Found' };
    const dir = path.join(os.tmpdir(), 'invoxa-print'); fs.mkdirSync(dir, { recursive: true });
    const ps = path.join(dir, 'copyfiles.ps1'); fs.writeFileSync(ps, CLIP_PS, 'utf8');
    const txt = path.join(dir, `copy-${Date.now()}.txt`); fs.writeFileSync(txt, list.join('\r\n'), 'utf8');
    const out = await new Promise(res => require('child_process').execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass', '-File', ps, txt], { windowsHide: true, timeout: 20000 }, (err, so, se) => res(err ? (String(se || err.message).trim() || 'Copy Failed') : String(so).trim())));
    try { fs.unlinkSync(txt); } catch (_) {}
    return out === 'OK' ? { ok: true, count: list.length } : { ok: false, error: out.split('\n')[0].slice(0, 200) };
  } catch (x) { return { ok: false, error: String(x && x.message || x) }; }
}
async function openChat({ phone, text }) {
  const q = `send?phone=${String(phone).replace(/\D/g, '')}&text=${encodeURIComponent(String(text || ''))}`;
  let hasApp = false; try { hasApp = !!app.getApplicationNameForProtocol('whatsapp://'); } catch (x) {}
  if (hasApp) { try { await shell.openExternal('whatsapp://' + q); return 'app'; } catch (x) { /* fall through to WhatsApp Web */ } }
  await shell.openExternal('https://web.whatsapp.com/' + q); return 'web';
}
/* ---- WhatsApp inside INVOXA: the real web.whatsapp.com in its own window. The user links it once with the QR code and
   Windows keeps the login. INVOXA only pastes the files the user chose; it never presses Send and reads no messages. ---- */
const WA_URL = 'https://web.whatsapp.com/'; const WA_BAR = 76;
let waWin = null, waView = null, waJob = null, waState = 'loading', waTimer = null, waSince = 0;
const waTell = (s) => { waState = s; if (waWin && !waWin.isDestroyed()) waWin.webContents.send('wa:state', { state: s, files: waJob ? waJob.paths.map(p => path.basename(p)) : null }); };
const waLink = (j) => !j ? WA_URL : WA_URL + 'send?' + (j.phone ? `phone=${j.phone}&` : '') + `text=${encodeURIComponent(j.text)}`;
function waLoad() { waSince = Date.now(); waTell('loading'); waView.setVisible(true); waView.webContents.loadURL(waLink(waJob)).catch(() => {}); }
async function waAdd() {
  if (!waJob || !waView) return; const j = waJob;
  const r = await copyFiles(j.paths); if (!r.ok) { dialog.showErrorBox('INVOXA', r.error || 'Files Could Not Be Copied'); return; }
  if (j !== waJob || !waView) return;
  waWin.focus(); waView.webContents.focus();
  await waView.webContents.executeJavaScript(`(()=>{const e=document.querySelector('footer [contenteditable="true"]');if(e)e.focus();return !!e})()`).catch(() => {});
  waView.webContents.paste(); j.added = true; waTell('added');
}
async function waLook() { // only asks: is the QR showing, is the chat list there, is a chat open
  if (!waView || waView.webContents.isLoading() || waState === 'offline' || Date.now() - waSince < 1500) return;
  const v = waView, j = waJob, since = waSince; const s = await v.webContents.executeJavaScript(`({list:!!document.querySelector('#pane-side,#side'),box:!!document.querySelector('footer [contenteditable="true"]'),qr:!!document.querySelector('canvas')})`).catch(() => null);
  if (!s || v !== waView || j !== waJob || since !== waSince) return;
  if (s.box || s.list) {
    if (!j) { if (waState !== 'ready') waTell('ready'); return; }
    if (j.added || j.busy) return;
    if (s.box) { j.busy = true; await new Promise(r => setTimeout(r, 700)); if (j === waJob) await waAdd(); j.busy = false; return; }
    if (j.sawQr) { j.sawQr = false; waLoad(); return; } // just linked: open the customer's chat now
    if (waState !== 'pick') waTell(j.phone ? 'loading' : 'pick');
    if (j.phone && ++j.wait > 12) { j.phone = ''; waTell('pick'); }
  } else if (s.qr) { if (j) j.sawQr = true; if (waState !== 'qr') waTell('qr'); }
}
function waWindow() {
  if (waWin && !waWin.isDestroyed()) { if (waWin.isMinimized()) waWin.restore(); waWin.show(); waWin.focus(); return; }
  const b = win.getBounds();
  waWin = new BrowserWindow({ parent: win, width: Math.min(1280, b.width - 60), height: Math.min(860, b.height - 60), minWidth: 860, minHeight: 560, title: 'INVOXA WhatsApp', backgroundColor: '#f4f6f5', autoHideMenuBar: true,
    icon: path.join(__dirname, 'build', 'icon.ico'), webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false } });
  waWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); waWin.webContents.on('will-navigate', e => e.preventDefault());
  const ses = session.fromPartition('persist:whatsapp'); ses.setUserAgent(ses.getUserAgent().replace(/\s(Electron|invoxa|INVOXA[^/]*)\/\S+/gi, ''));
  const allow = ['notifications', 'clipboard-read', 'clipboard-sanitized-write', 'fullscreen', 'persistent-storage'];
  ses.setPermissionRequestHandler((wc, p, cb) => cb(allow.includes(p))); ses.setPermissionCheckHandler((wc, p) => allow.includes(p));
  waView = new WebContentsView({ webPreferences: { session: ses, contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true } });
  waWin.contentView.addChildView(waView);
  const size = () => { if (!waWin || waWin.isDestroyed() || !waView) return; const [w, h] = waWin.getContentSize(); waView.setBounds({ x: 0, y: WA_BAR, width: w, height: Math.max(0, h - WA_BAR) }); };
  size(); waWin.on('resize', size);
  const wc = waView.webContents;
  wc.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  wc.on('will-navigate', (e, url) => { let h = ''; try { h = new URL(url).hostname; } catch (x) {} if (h !== 'web.whatsapp.com') { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
  wc.on('did-fail-load', (e, code, d, u, main) => { if (main && code !== -3 && waView) { waView.setVisible(false); waTell('offline'); } });
  waTimer = setInterval(waLook, 900);
  waWin.on('closed', () => { clearInterval(waTimer); const v = waView; waView = null; waWin = null; waJob = null; try { v.webContents.close(); } catch (x) {} if (win && !win.isDestroyed()) win.focus(); });
  waWin.loadFile(path.join(__dirname, 'app', 'wa.html'));
}
ipcMain.handle('wa:open', (e, o) => {
  const had = !!waWin; const paths = o && Array.isArray(o.paths) ? o.paths.map(String) : [];
  waJob = paths.length ? { phone: String(o.phone || '').replace(/\D/g, ''), text: String(o.text || ''), paths, wait: 0 } : null;
  waWindow(); if (!had || waJob) waLoad(); return true;
});
ipcMain.handle('wa:cmd', async (e, c) => {
  if (!waWin || e.sender !== waWin.webContents) return false;
  if (c === 'hello') waTell(waState); else if (c === 'retry') waLoad(); else if (c === 'add') await waAdd(); else if (c === 'close') waWin.close();
  else if (c === 'external' && waJob) { const r = await copyFiles(waJob.paths); if (r.ok) await openChat(waJob); }
  return true;
});
ipcMain.handle('print:pdf', async (e, o) => {
  try {
    const opts = { printBackground: true, margins: { marginType: 'none' }, preferCSSPageSize: true };
    if (o.widthMM && o.heightMM) opts.pageSize = { width: o.widthMM / 25.4, height: o.heightMM / 25.4 };
    else if (o.pageSize) opts.pageSize = o.pageSize;
    const buf = await win.webContents.printToPDF(opts);
    let file;
    if (o.auto) {
      // automatic copy: straight into the chosen folder, no dialog, never overwrites a different document
      const base = o.baseDir && path.isAbsolute(o.baseDir) ? o.baseDir : PDF_DEFAULT_DIR();
      const sub = String(o.subdir || '').split(/[\\/]/).map(safeName).filter(Boolean);
      const dir = path.join(base, ...sub); fs.mkdirSync(dir, { recursive: true });
      file = path.join(dir, safeName(String(o.name || 'Document').replace(/\.pdf$/i, '')) + '.pdf');
    } else {
      const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), o.name || 'Document.pdf'), filters: [{ name: 'PDF Document', extensions: ['pdf'] }] });
      if (r.canceled || !r.filePath) return { ok: false };
      file = r.filePath;
    }
    fs.writeFileSync(file, buf);
    if (o.open) shell.openPath(file);
    return { ok: true, path: file };
  } catch (x) { return { ok: false, error: String(x && x.message || x) }; }
});
