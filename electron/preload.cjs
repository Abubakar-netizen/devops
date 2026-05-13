const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electron", {
  onSystemIdleTime: (callback) => {
    ipcRenderer.on("system-idle-time", (event, seconds) => {
      callback(seconds);
    });
  },
  // Add other IPC methods here if needed
  showNotification: (title, body) => {
    ipcRenderer.send("show-notification", { title, body });
  },
  windowControls: {
    minimize: () => ipcRenderer.send("window-minimize"),
    maximize: () => ipcRenderer.send("window-maximize"),
    close: () => ipcRenderer.send("window-close"),
  },
  saveFile: (fileName, base64Data) => ipcRenderer.invoke("save-file", { fileName, base64Data }),
  syncBiometric: (ip, port) => ipcRenderer.invoke("sync-biometric", { ip, port }),
  onAppQuitting: (callback) => {
    ipcRenderer.on("app-quitting", callback);
  },
  offAppQuitting: (callback) => {
    ipcRenderer.removeListener("app-quitting", callback);
  },
  sendCleanupDone: () => ipcRenderer.send("cleanup-done"),
});
