const { app, BrowserWindow, ipcMain, powerMonitor, Notification, Tray, Menu, dialog } = require("electron");
const path = require("path");
const fs = require("fs");
 
// Bypass HTTP restriction for camera/mic access in the PC App
// Bypass HTTP restriction for camera/mic access (Not needed for HTTPS)
// app.commandLine.appendSwitch('unsafely-treat-insecure-origin-as-secure', 'https://lightgray-falcon-903686.hostingersite.com');


// Handle native file saving
ipcMain.handle("save-file", async (event, { fileName, base64Data }) => {
  const { filePath } = await dialog.showSaveDialog({
    title: "Save Report",
    defaultPath: fileName,
    filters: [{ name: "PDF Files", extensions: ["pdf"] }],
  });

  if (filePath) {
    const buffer = Buffer.from(base64Data, "base64");
    fs.writeFileSync(filePath, buffer);
    return { success: true, filePath };
  }
  return { success: false };
});

let mainWindow;
let tray;
let isQuitting = false;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    icon: path.join(__dirname, "icon.png"), // Optional: sets window icon
    title: "Productive Timer",
    frame: true, // Native window frame - Forces OS title bar
    autoHideMenuBar: false, // Ensure menu bar is visible
    thickFrame: true, // Ensure resize handles are present
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false, // PREVENT APP FROM SLEEPING IN BACKGROUND
    },
  });

  // Window control IPC handlers
  ipcMain.on("window-minimize", () => mainWindow?.minimize());
  ipcMain.on("window-maximize", () => {
    if (mainWindow?.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow?.maximize();
    }
  });
  ipcMain.on("window-close", () => {
    if (!isQuitting) {
      mainWindow?.hide();
    } else {
      mainWindow?.close();
    }
  });

  // Load the React app
  const isDev = !!process.env.ELECTRON_START_URL;
  const startUrl = isDev
    ? process.env.ELECTRON_START_URL
    : `file://${path.join(__dirname, "../dist/index.html")}`;

  if (isDev) {
    mainWindow.loadURL(startUrl);
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  }

  // Intercept close event to hide window instead of quitting
  mainWindow.on("close", function (event) {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
    return false;
  });

  mainWindow.on("closed", function () {
    mainWindow = null;
  });
}

// Set AppUserModelId for Windows toast notifications early
if (process.platform === "win32") {
  app.setAppUserModelId("com.productivetimer.app");
}

function createTray() {
  const iconPath = path.join(__dirname, "icon.png");
  tray = new Tray(iconPath);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: "Open Productive Timer",
      click: () => {
        if (mainWindow) {
          mainWindow.show();
        } else {
          createWindow();
        }
      },
    },
    { type: "separator" },
    {
      label: "Quit",
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setToolTip("Productive Timer");
  tray.setContextMenu(contextMenu);

  // Double click tray icon to show window
  tray.on("double-click", () => {
    if (mainWindow) {
      mainWindow.show();
    } else {
      createWindow();
    }
  });

  // Also support single click on Windows/Linux
  tray.on("click", () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.hide();
      } else {
        mainWindow.show();
      }
    }
  });
}

const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on("second-instance", (event, commandLine, workingDirectory) => {
    // Someone tried to run a second instance, we should focus our window.
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.on("ready", () => {
    if (process.platform === 'win32') {
      app.setAppUserModelId("com.productivetimer.app");
    }
    createWindow();
    createTray();

    // Poll system idle state every second and send to renderer
    setInterval(() => {
      if (mainWindow) {
        // getSystemIdleTime returns seconds
        const idleTime = powerMonitor.getSystemIdleTime();
        mainWindow.webContents.send("system-idle-time", idleTime);
      }
    }, 1000);

    // Handle native notifications
    ipcMain.on("show-notification", (event, { title, body }) => {
      new Notification({
        title,
        body,
        icon: path.join(__dirname, "icon.png"),
      }).show();
    });
  });

  app.on("window-all-closed", function () {
    // Overriding default behavior to keep app running in tray
    if (process.platform !== "darwin") {
      // app.quit(); // Don't quit!
    }
  });

  app.on("activate", function () {
    if (mainWindow === null) {
      createWindow();
    } else {
      mainWindow.show();
    }
  });

  let isSafeToQuit = false;

  app.on("before-quit", (event) => {
    isQuitting = true;
    if (tray) {
      tray.destroy();
    }
    
    // If not safe to quit, prevent the quit, notify React, then force quit after 2s
    if (!isSafeToQuit && mainWindow) {
      event.preventDefault();
      mainWindow.webContents.send("app-quitting");
      setTimeout(() => {
        isSafeToQuit = true;
        app.quit();
      }, 2000);
    }
  });

  ipcMain.on("cleanup-done", () => {
    isSafeToQuit = true;
    app.quit();
  });
}
