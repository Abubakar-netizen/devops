const { app, BrowserWindow, ipcMain, powerMonitor, Notification, Tray, Menu, dialog, session } = require("electron");
const path = require("path");
const fs = require("fs");
const ZKLib = require("node-zklib");
 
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

// 1. Resolve the Application URL (External Config support)
function getAppUrl() {
  // Default URL
  let targetUrl = "https://lightgray-falcon-903686.hostingersite.com";
  
  try {
    // Look for server-config.json next to the executable
    const exeDir = path.dirname(app.getPath("exe"));
    const configPath = path.join(exeDir, "server-config.json");
    
    // Also check the project root for development
    const devConfigPath = path.join(__dirname, "..", "server-config.json");
    
    const finalPath = fs.existsSync(configPath) ? configPath : (fs.existsSync(devConfigPath) ? devConfigPath : null);
    
    if (finalPath) {
      const config = JSON.parse(fs.readFileSync(finalPath, "utf8"));
      if (config.appUrl) {
        targetUrl = config.appUrl;
        console.log("[Config] Loading URL from external config:", targetUrl);
      }
    }
  } catch (err) {
    console.error("[Config] Error reading external config:", err.message);
  }
  
  return targetUrl;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    icon: path.join(__dirname, "icon.png"),
    title: "Productive Timer",
    frame: true,
    autoHideMenuBar: false,
    thickFrame: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false, 
      spellcheck: true
    },
  });

  // 2. Handle Permissions (Camera, Mic, Notifications)
  const session = mainWindow.webContents.session;
  
  session.setPermissionRequestHandler((webContents, permission, callback) => {
    const allowedPermissions = ["media", "audioCapture", "videoCapture", "notifications", "mediaKeySystem", "display-capture"];
    if (allowedPermissions.includes(permission)) {
      console.log(`[Permissions] Auto-granting: ${permission}`);
      callback(true);
    } else {
      callback(false);
    }
  });

  session.setPermissionCheckHandler((webContents, permission, origin) => {
    return ["media", "audioCapture", "videoCapture", "notifications", "display-capture"].includes(permission);
  });

  // 3. Enable Screen Sharing (Display Media)
  session.setDisplayMediaRequestHandler((request, callback) => {
    // Enable this to use the native OS picker
    callback({ video: true, audio: true }); 
  });

  // 4. Load the Application
  const startUrl = getAppUrl();
  console.log(`[Electron] Launching application at: ${startUrl}`);
  
  mainWindow.loadURL(startUrl).catch(err => {
    console.error("[Electron] Failed to load URL:", err.message);
    // Fallback to local file if the remote URL fails
    mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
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

  // Intercept close event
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

    // Clear cache to ensure the app loads the latest assets after an update
    session.defaultSession.clearCache().then(() => {
      console.log("[Electron] Cache cleared on startup.");
    });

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

    // --- Biometric Machine Sync Handler ---
    ipcMain.handle("sync-biometric", async (event, { ip, port }) => {
      console.log(`[ZK Sync] Attempting to sync from ${ip}:${port}...`);
      const zk = new ZKLib(ip, port || 4370, 10000, 4000);
      
      try {
        await zk.createSocket();
        console.log("[ZK Sync] Socket created.");
        
        const logs = await zk.getAttendance();
        console.log(`[ZK Sync] Fetched ${logs?.data?.length || 0} logs.`);
        
        await zk.disconnect();
        return { success: true, logs: logs.data };
      } catch (err) {
        console.error("[ZK Sync] Error:", err.message);
        try { await zk.disconnect(); } catch(e) {}
        return { success: false, error: err.message };
      }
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
