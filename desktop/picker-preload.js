const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('picker', {
  onSources: (fn) => ipcRenderer.on('sources', (_e, list) => fn(list)),
  choose: (id) => ipcRenderer.send('picker-choice', id)
});
