const { app, BrowserWindow, protocol, net, ipcMain } = require('electron');
const path = require('path');
const url = require('url');
const fs = require('fs');

const SCHEME = 'app';

// 1. Explicitly anchor persistent userData path before app.ready
const appDataPath = path.join(app.getPath('appData'), 'MK Exotic Fruits');
if (!fs.existsSync(appDataPath)) {
  try {
    fs.mkdirSync(appDataPath, { recursive: true });
  } catch {}
}
app.setPath('userData', appDataPath);

// 2. Register privileged custom scheme before app.ready
protocol.registerSchemesAsPrivileged([
  {
    scheme: SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      allowServiceWorkers: true,
    },
  },
]);

let mainWindow = null;

// Single instance lock to prevent duplicate ghost processes in Task Manager
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    } else {
      createWindow();
    }
  });

  async function createWindow() {
    const iconPath = path.join(__dirname, 'assets', 'icon.ico');

    mainWindow = new BrowserWindow({
      width: 1360,
      height: 860,
      minWidth: 380,
      minHeight: 500,
      title: 'MK Exotic Fruits - Billing & Cumulative Ledger',
      icon: iconPath,
      backgroundColor: '#071629',
      show: true,
      autoHideMenuBar: true,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: false,
        preload: path.join(__dirname, 'electron-preload.js'),
      },
    });

    try {
      await mainWindow.loadURL(`${SCHEME}://mk-exotic/index.html`);
    } catch (err) {
      console.error('Failed to load custom protocol URL:', err);
    }

    mainWindow.webContents.on('before-input-event', (event, input) => {
      if (input.key === 'F12' || (input.control && input.shift && input.key.toLowerCase() === 'i')) {
        mainWindow.webContents.toggleDevTools();
        event.preventDefault();
      }
    });

    mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL) => {
      console.error(`[Load Error] ${errorCode} - ${errorDescription} (${validatedURL})`);
    });

    mainWindow.focus();

    mainWindow.on('closed', () => {
      mainWindow = null;
    });
  }

  app.whenReady().then(async () => {
    const distDir = path.join(__dirname, 'dist');

    // Handle custom protocol 'app://'
    protocol.handle(SCHEME, (request) => {
      try {
        const reqUrl = new URL(request.url);
        let pathname = decodeURIComponent(reqUrl.pathname);
        if (!pathname || pathname === '/' || pathname === '') {
          pathname = '/index.html';
        }
        const cleanRel = pathname.replace(/^[/\\]+/, '').replace(/^(\.\.[\/\\])+/, '');
        const filePath = path.join(distDir, cleanRel);

        if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
          return net.fetch(url.pathToFileURL(filePath).toString());
        } else {
          const indexPath = path.join(distDir, 'index.html');
          return net.fetch(url.pathToFileURL(indexPath).toString());
        }
      } catch (err) {
        console.error('[Protocol Handle Error]', err);
        const indexPath = path.join(distDir, 'index.html');
        return net.fetch(url.pathToFileURL(indexPath).toString());
      }
    });

    // Dual-layer IPC handlers for physical disk backup mirror
    const backupFilePath = path.join(app.getPath('userData'), 'database_backup.json');

    ipcMain.handle('save-disk-backup', async (event, dataString) => {
      try {
        const tmpPath = backupFilePath + '.tmp';
        await fs.promises.writeFile(tmpPath, dataString, 'utf-8');
        await fs.promises.rename(tmpPath, backupFilePath);
        return { success: true };
      } catch (err) {
        console.error('Failed to save disk backup:', err);
        return { success: false, error: err.message };
      }
    });

    ipcMain.handle('load-disk-backup', async () => {
      try {
        if (fs.existsSync(backupFilePath)) {
          const data = await fs.promises.readFile(backupFilePath, 'utf-8');
          return { success: true, data };
        }
        return { success: false, error: 'No disk backup found' };
      } catch (err) {
        console.error('Failed to load disk backup:', err);
        return { success: false, error: err.message };
      }
    });

    await createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
