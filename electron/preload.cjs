const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('serielog', {
  platform: process.platform,
  storage: {
    load: () => ipcRenderer.invoke('serielog:storage:load'),
    save: (data) => {
      if (typeof data !== 'string') {
        return Promise.reject(new Error('Se esperaba un string base64.'));
      }

      return ipcRenderer.invoke('serielog:storage:save', data);
    },
  },
});
