/** The only things the pages can ask of the desktop program. */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  backup: (d) => ipcRenderer.invoke('backup', { id: d.id, rfc: d.rfc, day: d.day, text: d.text }),
  openBackups: () => ipcRenderer.invoke('open-backups'),
  onClosing: (fn) => ipcRenderer.on('closing', async () => { let r = 'error'; try { r = await fn(); } catch { /* told below */ } ipcRenderer.send('closed-ok', r); }),
});
