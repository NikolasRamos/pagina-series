const { app, BrowserWindow, ipcMain, protocol, shell } = require('electron');
const { promises: fs } = require('node:fs');
const path = require('node:path');

const APP_SCHEME = 'app';
const APP_HOST = 'bundle';
const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`;
const DATABASE_FILE = 'serielog.sqlite';
const DIST_DIR = path.join(__dirname, '..', 'dist');
const DEV_URL = process.env.SERIELOG_DEV_URL;
const isDev = typeof DEV_URL === 'string' && DEV_URL.length > 0;

const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
};

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "font-src 'self' data:",
  "connect-src 'self' https:",
  "object-src 'none'",
  "base-uri 'none'",
].join('; ');

protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
]);

app.setAppUserModelId('com.serielog.app');

function databasePath() {
  return path.join(app.getPath('userData'), DATABASE_FILE);
}

async function readDatabase() {
  try {
    const data = await fs.readFile(databasePath());
    return data.toString('base64');
  } catch (error) {
    if (error !== null && typeof error === 'object' && error.code === 'ENOENT') {
      return null;
    }

    throw error;
  }
}

async function writeDatabase(base64) {
  if (typeof base64 !== 'string' || base64.length === 0) {
    throw new Error('Se esperaban datos base64 para guardar.');
  }

  const target = databasePath();
  const temporary = `${target}.tmp`;

  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(temporary, Buffer.from(base64, 'base64'));
  await fs.rename(temporary, target);
}

function registerIpc() {
  ipcMain.handle('serielog:storage:load', () => readDatabase());
  ipcMain.handle('serielog:storage:save', (_event, data) => {
    if (typeof data !== 'string') {
      throw new Error('Se esperaba un string base64.');
    }

    return writeDatabase(data);
  });
}

function registerAppProtocol() {
  protocol.handle(APP_SCHEME, async (request) => {
    try {
      const { pathname } = new URL(request.url);
      const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const target = path.join(DIST_DIR, relative);

      if (target !== DIST_DIR && !target.startsWith(`${DIST_DIR}${path.sep}`)) {
        return new Response('No autorizado', { status: 403 });
      }

      const data = await fs.readFile(target);
      const contentType = MIME_TYPES[path.extname(target).toLowerCase()] ?? 'application/octet-stream';

      return new Response(data, {
        headers: {
          'content-type': contentType,
          'content-security-policy': CONTENT_SECURITY_POLICY,
        },
      });
    } catch (error) {
      if (error !== null && typeof error === 'object' && error.code === 'ENOENT') {
        return new Response('No encontrado', { status: 404 });
      }

      return new Response('Error interno', { status: 500 });
    }
  });
}

function openExternal(url) {
  if (url.startsWith('https://')) {
    void shell.openExternal(url);
  }
}

function isAllowedNavigation(url) {
  try {
    const target = new URL(url);

    if (isDev) {
      return target.origin === new URL(DEV_URL).origin;
    }

    return target.origin === APP_ORIGIN;
  } catch {
    return false;
  }
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 960,
    minHeight: 600,
    title: 'SerieLog',
    backgroundColor: '#0b0b0f',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  window.once('ready-to-show', () => {
    window.show();
  });

  window.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: 'deny' };
  });

  window.webContents.on('will-navigate', (event, url) => {
    if (isAllowedNavigation(url)) {
      return;
    }

    event.preventDefault();
    openExternal(url);
  });

  if (isDev) {
    void window.loadURL(DEV_URL);
  } else {
    void window.loadURL(`${APP_ORIGIN}/index.html`);
  }

  return window;
}

const hasLock = app.requestSingleInstanceLock();

if (!hasLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const [window] = BrowserWindow.getAllWindows();

    if (window !== undefined) {
      if (window.isMinimized()) {
        window.restore();
      }

      window.focus();
    }
  });

  app.whenReady().then(() => {
    registerIpc();
    registerAppProtocol();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
