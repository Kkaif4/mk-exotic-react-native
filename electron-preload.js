const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  saveDiskBackup: (dataString) => ipcRenderer.invoke('save-disk-backup', dataString),
  loadDiskBackup: () => ipcRenderer.invoke('load-disk-backup'),
});
