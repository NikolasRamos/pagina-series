import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import App from './App';
import './index.css';
import { applyTheme, loadTheme } from './lib/theme';
import { createAppServices } from './services';

// Aplicamos el tema antes del primer render para evitar un destello del tema anterior.
applyTheme(loadTheme());

const rootElement = document.getElementById('root');

if (rootElement === null) {
  throw new Error('No se encontró el elemento #root');
}

const root = rootElement;

function showFatalError(error: unknown): void {
  console.error(error);

  const container = document.createElement('div');
  container.className = 'grid min-h-screen place-items-center bg-surface-950 px-4 text-center';

  const title = document.createElement('h1');
  title.className = 'text-lg font-semibold text-zinc-100';
  title.textContent = 'No pudimos abrir SerieLog';

  const detail = document.createElement('p');
  detail.className = 'mt-2 max-w-md text-sm text-rose-200';
  detail.textContent =
    error instanceof Error ? error.message : 'Revisá el almacenamiento local e intentá de nuevo.';

  container.append(title, detail);
  root.replaceChildren(container);
}

void createAppServices()
  .then((services) => {
    createRoot(root).render(
      <StrictMode>
        <App services={services} />
      </StrictMode>,
    );
  })
  .catch(showFatalError);
