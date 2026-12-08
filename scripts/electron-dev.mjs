import { spawn } from 'node:child_process';

const HOST = '127.0.0.1';
const PORT = Number(process.env.SERIELOG_DEV_PORT ?? 5173);
const URL = `http://${HOST}:${PORT}`;
const isWindows = process.platform === 'win32';
const npmCommand = isWindows ? 'npm.cmd' : 'npm';
const electronCommand = isWindows ? 'npx.cmd' : 'npx';

let vite = null;
let electron = null;
let shuttingDown = false;

function shutdown(code = 0) {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  if (electron !== null && !electron.killed) {
    electron.kill();
  }

  if (vite !== null && !vite.killed) {
    vite.kill();
  }

  process.exit(code);
}

async function waitForServer(retries = 120) {
  for (let attempt = 0; attempt < retries; attempt += 1) {
    try {
      const response = await fetch(URL, { method: 'HEAD' });

      if (response.ok) {
        return;
      }
    } catch {
      // Vite todavía no está escuchando; reintentamos.
    }

    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  throw new Error(`Vite no respondió en ${URL}.`);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

vite = spawn(
  npmCommand,
  ['run', 'dev', '--', '--host', HOST, '--port', String(PORT), '--strictPort'],
  {
    stdio: 'inherit',
    env: process.env,
    shell: isWindows,
  },
);

vite.on('exit', (code) => {
  if (!shuttingDown) {
    shutdown(code ?? 0);
  }
});

try {
  await waitForServer();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  shutdown(1);
}

electron = spawn(electronCommand, ['electron', '.'], {
  stdio: 'inherit',
  env: { ...process.env, SERIELOG_DEV_URL: URL },
  shell: isWindows,
});

electron.on('exit', (code) => {
  if (!shuttingDown) {
    shutdown(code ?? 0);
  }
});
