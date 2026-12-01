const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('picker', {
  onSources: (fn) => ipcRenderer.on('sources', (_e, data) => fn(data)),
  choose: (id, audio) => ipcRenderer.send('picker-choice', id, !!audio)
});
