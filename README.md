# SerieLog · Tracker personal de series, animes y películas

Aplicación web multiusuario para reemplazar la lista en papel: buscá series, animes y películas, guardalos en carpetas propias y tildá capítulos con progreso por temporada y por título.

- **Buscador unificado** de TMDB (series y películas) y AniList (animes), normalizado a un mismo modelo y con debounce.
- **Cuentas por usuario** con registro, login, sesión persistente y cierre de sesión.
- **Aislamiento estricto**: cada cuenta solo ve sus carpetas, títulos y progreso.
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
  types/            Contratos de dominio: User, Folder, MediaItem, Season, SearchResult…
  lib/              Lógica pura y testeada: progreso, filtros, validación, ids, storage
  hooks/            useDebouncedValue, useMediaQuery
  services/
    auth/           AuthService (interfaz) + adaptador localStorage
    media/          MediaRepository (interfaz) + adaptador localStorage por userId
    search/         Clientes TMDB/AniList + servicio de búsqueda unificado
    index.ts        Composition root: único lugar con las implementaciones concretas
  context/          AuthContext (sesión) y LibraryContext (carpetas, títulos, progreso)
  components/
    auth/ layout/ folders/ media/ search/ ui/
  test/             Setup, factories y mocks compartidos
```

### Decisiones clave

- **Servicios desacoplados**: la UI depende solo de las interfaces `AuthService`, `MediaRepository` y `MediaSearchService`. Para migrar a Supabase alcanza con escribir nuevas implementaciones y cambiarlas en `src/services/index.ts`; los componentes no se tocan.
- **Aislamiento por usuario**: el repositorio local guarda todo bajo claves `serielog:users:<userId>:folders` y `serielog:users:<userId>:media`, y además valida `userId` en cada operación. Una carpeta o título ajeno responde `NOT_FOUND` / `INVALID_FOLDER`.
- **Progreso derivado**: el estado (`Pendiente` / `Viendo` / `Completada`) se calcula a partir de los capítulos vistos; nunca se persiste por separado, así no puede quedar inconsistente.
- **Modelo único**: TMDB y AniList se normalizan a `MediaItem` con `seasons` y `progress`, de modo que el checklist funciona igual sin importar la fuente.
- **TMDB**: usa `/search/multi` para traer series y películas en una sola request. Detecta anime con género `16` (Animación) + `origin_country` que incluya `JP`; al abrir el detalle excluye la temporada `0` (especiales) y usa la cantidad exacta de episodios por temporada.
- **Películas**: se modelan como una única `Season` (`Película`, 1 capítulo), así el motor de progreso y el checklist se reutilizan sin ramas especiales. La UI muestra `Vista` / `No vista` y oculta el acordeón de temporadas.
- **AniList**: consulta GraphQL (`https://graphql.anilist.co`), normaliza siempre a `type: "anime"` y, como no expone temporadas, arma una única `Temporada 1` con el total de episodios.

### Flujo de datos

```
AuthScreen → AuthContext → sesión (userId)
                               │
                               ▼
                     LibraryProvider (repositorio)
                               │
              ┌────────────────┼─────────────────┐
              ▼                ▼                 ▼
        FolderSidebar      MediaGrid      MediaDetailDrawer
              │                │                 │
              └────────── Dashboard ─────────────┘
                               │
                         SearchDialog
                               │
                    MediaSearchService
```

## Autenticación: importante

La implementación incluida es **solo para demo/local**:

- Los usuarios y la sesión se guardan en `localStorage`.
- La contraseña no se guarda en texto plano, pero se hashea con **FNV-1a con sal** en el cliente. Eso **no es seguridad real**: cualquier persona con acceso al navegador puede leer o modificar los datos.
- No hay recuperación de contraseña, verificación de email ni rate limiting.

Para producción, reemplazá `createLocalAuthService()` por Supabase Auth (o un backend propio) implementando la interfaz `AuthService`. El hash real debe hacerse del lado del servidor con bcrypt/argon2. Del mismo modo, `MediaRepository` debe respaldarse con PostgreSQL y Row Level Security para garantizar el aislamiento por usuario también a nivel de base de datos.

## Testing

La lógica de dominio y los servicios se desarrollaron con TDD. La suite cubre:

- Motor de progreso, filtros, validación y fechas.
- Autenticación local: registro, login, sesión, hashes y errores.
- Repositorio: CRUD de carpetas/títulos, progreso, duplicados y aislamiento entre usuarios.
- Clientes TMDB/AniList y búsqueda unificada (normalización, errores, abort).
- Componentes: auth, buscador, drawer de detalle y dashboard.
- Integración de la app: registro → agregar título → trackear → logout → aislamiento → login.

```bash
npm test
```

## Estructura de ramas

El proyecto se construyó por features con merges `--no-ff` a `main`:

`feat/domain-model` · `feat/auth` · `feat/media-repository` · `feat/search-services` · `feat/library-ui` · `feat/polish`
