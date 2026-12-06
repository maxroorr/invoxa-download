// Safe bridge between the INVOXA window and Windows (file storage, printers, dialogs)
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('native', {
  platform: process.platform,
  loadData: () => ipcRenderer.sendSync('data:load'),
  saveData: (text) => ipcRenderer.invoke('data:save', text),
  info: () => ipcRenderer.invoke('app:info'),
  openFolder: (which) => ipcRenderer.invoke('app:open', which),
  saveFile: (name, data) => ipcRenderer.invoke('file:save', { name, data }),
  showFile: (p) => ipcRenderer.invoke('file:show', p),
  printers: () => ipcRenderer.invoke('print:list'),
  print: (o) => ipcRenderer.invoke('print:run', o),
  pdf: (o) => ipcRenderer.invoke('print:pdf', o),
  deviceInfo: () => ipcRenderer.invoke('device:info'),
  secureGet: (k) => ipcRenderer.sendSync('secure:get', k),
  secureSet: (k, v) => ipcRenderer.sendSync('secure:set', k, v),
  openExternal: (u) => ipcRenderer.invoke('app:external', u),
  openAdmin: (u) => ipcRenderer.invoke('app:admin', u),
  onUpdateReady: (cb) => ipcRenderer.on('update:ready', (e, v) => cb(v)),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  winMin: () => ipcRenderer.invoke('win:min'),
  winMax: () => ipcRenderer.invoke('win:max'),
  winFull: () => ipcRenderer.invoke('win:fullToggle'),
  winIsFull: () => ipcRenderer.invoke('win:isFull'),
  winClose: () => ipcRenderer.invoke('win:close'),
  onFull: (cb) => ipcRenderer.on('win:full', (e, v) => cb(v))
});
