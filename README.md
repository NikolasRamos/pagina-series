# SerieLog · Tracker personal de series, animes y películas

Aplicación local-first para reemplazar la lista en papel: buscá series, animes y películas, guardalos en carpetas propias y tildá capítulos con progreso por temporada y por título.

- **Buscador unificado** de TMDB (series y películas) y AniList (animes), normalizado a un mismo modelo y con debounce.
- **Perfiles locales** sin registro ni contraseñas: sólo un nombre para separar bibliotecas.
- **Aislamiento estricto**: cada perfil solo ve sus carpetas, títulos y progreso.
- **Persistencia SQLite** en el dispositivo (`sql.js` + IndexedDB), lista para empaquetarse con Electron.
- **Backup completo** exportable/importable en JSON para recuperar todo tras formatear o reinstalar.
- **Carpetas personalizadas** con CRUD completo, vistas `Todas` / `Sin carpeta` y contadores.
- **Filtros combinables** por tipo (`Todos` / `Animes` / `Series` / `Películas`), estado (`Viendo` / `Completadas` / `Pendientes`) y búsqueda local.
- **Seguimiento por capítulo**, con acciones rápidas para temporada y serie completa.
- **UI oscura tipo streaming**, responsive y con micro-interacciones.

## Stack

| Área | Tecnología |
| --- | --- |
| UI | React 18 + TypeScript estricto |
| Build | Vite 5 |
| Estilos | Tailwind CSS 3 |
| Iconos | Lucide React |
| Datos | SQLite (`sql.js` WASM) + IndexedDB en web |
| Tests | Vitest 2 + Testing Library + jsdom |

## Empezar

Requisitos: Node 18+ y npm.

```bash
npm install
cp .env.example .env
# editá .env y completá VITE_TMDB_API_KEY
npm run dev
```

La app funciona **sin la API key de TMDB**: el buscador sigue trayendo animes desde AniList y la UI avisa que TMDB (series y películas) está desactivado. Para habilitarlo, creá una API key en <https://www.themoviedb.org/settings/api> y ponela en `.env`:

```env
VITE_TMDB_API_KEY=tu_api_key
```

### Scripts

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo con HMR |
| `npm run build` | Typecheck (`tsc --noEmit`) + build de producción |
| `npm run preview` | Sirve el build de producción |
| `npm test` | Corre toda la suite una vez |
| `npm run test:watch` | Vitest en modo watch |
| `npm run typecheck` | Solo TypeScript, sin emitir |

## Arquitectura

```
src/
  types/            Contratos de dominio: Profile, Folder, MediaItem, Season, SearchResult…
  lib/              Lógica pura y testeada: progreso, filtros, validación, ids, descargas
  hooks/            useDebouncedValue, useMediaQuery
  services/
    db/             SqliteDatabase, migraciones, DatabaseStorage (memoria / IndexedDB)
    profiles/       ProfileService (interfaz) + implementación SQLite
    media/          MediaRepository (interfaz) + implementación SQLite
    backup/         Export/import versionado con validación estricta
    search/         Clientes TMDB/AniList + servicio de búsqueda unificado
    index.ts        Composition root asíncrono: crea la base y arma AppServices
  context/          ProfilesContext (perfiles activos) y LibraryContext (carpetas, títulos, progreso)
  components/
    profiles/ layout/ folders/ media/ search/ ui/
  test/             Setup, factories, DB en memoria y mocks compartidos
```

### Decisiones clave

- **Servicios desacoplados**: la UI depende solo de `ProfileService`, `MediaRepository`, `BackupService` y `MediaSearchService`. `src/services/index.ts` es el único lugar que conoce implementaciones concretas.
- **SQLite en el cliente**: `sql.js` compila SQLite a WASM. `SqliteDatabase` aplica migraciones versionadas, escribe en transacciones y persiste el archivo binario a través de `DatabaseStorage`.
- **Persistencia intercambiable**: en web el archivo SQLite vive en IndexedDB; en tests, en memoria. Para Electron se reemplaza por lectura/escritura de un archivo real vía IPC sin tocar repositorios ni UI.
- **Perfiles locales**: `profiles` guarda sólo `id`, `name` y fechas. No hay credenciales ni servidor. El perfil activo se guarda en `app_state` y `LibraryProvider` usa su `id` (campo histórico `userId`).
- **Aislamiento por perfil**: claves foráneas con `ON DELETE CASCADE` y validación de `profile_id` en cada operación. Borrar un perfil elimina sus carpetas, títulos y progreso.
- **Progreso derivado**: el estado (`Pendiente` / `Viendo` / `Completada`) se calcula a partir de los capítulos vistos; nunca se persiste por separado, así no puede quedar inconsistente.
- **Modelo único**: TMDB y AniList se normalizan a `MediaItem` con `seasons` y `progress`, de modo que el checklist funciona igual sin importar la fuente.
- **TMDB**: usa `/search/multi` para traer series y películas en una sola request. Detecta anime con género `16` (Animación) + `origin_country` que incluya `JP`; al abrir el detalle excluye la temporada `0` (especiales) y usa la cantidad exacta de episodios por temporada.
- **Películas**: se modelan como una única `Season` (`Película`, 1 capítulo), así el motor de progreso y el checklist se reutilizan sin ramas especiales. La UI muestra `Vista` / `No vista` y oculta el acordeón de temporadas.
- **AniList**: consulta GraphQL (`https://graphql.anilist.co`), normaliza siempre a `type: "anime"` y, como no expone temporadas, arma una única `Temporada 1` con el total de episodios.
- **Duplicados**: se detectan por `profile_id + source + source_id + type`, así una misma película y serie de TMDB pueden convivir.
- **Backup versionado**: el archivo incluye `app: "serielog"`, `version`, perfiles, carpetas, títulos y perfil activo. La importación valida referencias, duplicados y tipos antes de reemplazar todo en una transacción.

### Flujo de datos

```
ProfileGate / ProfilesDialog
            │
            ▼
     ProfilesContext (perfil activo)
            │
            ▼
  LibraryProvider (SQLite MediaRepository)
            │
   ┌────────┼─────────────────┐
   ▼        ▼                 ▼
FolderSidebar  MediaGrid   MediaDetailDrawer
   │        │                 │
   └──── Dashboard ───────────┘
            │
      SearchDialog
            │
   MediaSearchService
```

## Perfiles y backup

La app arranca sin cuentas. Si no hay perfiles, pide un nombre y crea el primero; si ya existen pero ninguno está activo, muestra el selector. Desde el botón de perfil del header se pueden crear, renombrar, cambiar y eliminar perfiles.

En **Perfiles y backup** también se exporta un JSON con todos los perfiles, carpetas, títulos y progreso, y se importa con confirmación porque reemplaza la base completa. El archivo es portable entre navegador y la futura versión de escritorio.

## Escritorio (Electron)

La app corre también como aplicación de escritorio con el mismo código de React y SQLite:

- `electron/main.cjs` crea la ventana con `contextIsolation`, `sandbox` y `nodeIntegration: false`.
- `electron/preload.cjs` expone sólo `window.serielog.storage.load/save` por IPC.
- El renderer manda el archivo SQLite en base64 y el proceso principal lo guarda de forma atómica en `userData/serielog.sqlite` (`%APPDATA%/SerieLog` en Windows, `~/.config/SerieLog` en Linux, `~/Library/Application Support/SerieLog` en macOS).
- En producción `dist/` se sirve con el protocolo propio `app://bundle`, no con `file://`. Eso permite que `sql.js` cargue su WASM con `fetch` y aplica una CSP estricta.
- `src/services/db/electronStorage.ts` implementa `DatabaseStorage`; `createDefaultStorage()` lo detecta y, si no existe, cae a IndexedDB. La UI y los repositorios no cambian.
- Vite usa `base: './'` para que los assets sean relativos.

```bash
npm install
npm run electron:dev    # Vite + Electron con recarga
npm run electron:start  # build de producción + Electron
npm run electron:pack   # empaquetado sin instalador (release/)
npm run electron:dist   # instalador para el sistema actual (NSIS / dmg / AppImage)
```

Para que `npm run electron:dev` funcione en Linux hacen falta las librerías gráficas que pide Electron (`libnss3`, `libgtk-3`, `libasound2`, entre otras); en Windows y macOS el instalador de npm ya trae todo. Los binarios y la carpeta `release/` no se versionan.

## Testing

La lógica de dominio y los servicios se desarrollaron con TDD. La suite cubre:

- Motor de progreso, filtros, validación y fechas.
- Capa SQLite: migraciones, transacciones, rollback y persistencia entre instancias.
- Persistencia de escritorio: codificación base64 del archivo y detección del bridge de Electron.
- Repositorios: perfiles, CRUD de carpetas/títulos, progreso, duplicados, cascadas y aislamiento.
- Backup: export, import transaccional, validación de referencias y archivos inválidos.
- Clientes TMDB/AniList y búsqueda unificada (normalización, errores, abort).
- Componentes: perfiles, backup, buscador, drawer de detalle y dashboard.
- Integración de la app: crear perfil → agregar título → trackear → crear segundo perfil → aislamiento → volver al primero.

```bash
npm test
```

## Estructura de ramas

El proyecto se construyó por features con merges `--no-ff` a `main`:

`feat/domain-model` · `feat/auth` · `feat/media-repository` · `feat/search-services` · `feat/library-ui` · `feat/polish` · `feat/movies` · `feat/local-db` · `feat/electron`
