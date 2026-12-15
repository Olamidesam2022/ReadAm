# ReadAm

Monorepo for ReadAm, using npm workspaces.

| Path | Package | What |
|---|---|---|
| [apps/web](apps/web) | `@readam/web` | Vite + React PWA ([README](apps/web/README.md)) |
| [apps/api](apps/api) | `@readam/api` | Express API ([README](apps/api/README.md)) |

## Getting started

Requires Node 22.13+.

```bash
npm install                          # installs every workspace from the root
cp apps/api/.env.example apps/api/.env   # then fill in your keys
cp apps/web/.env.example apps/web/.env   # set VITE_USE_MOCK=false to use the real API
npm run dev                          # API on :8080, web on :5173 (/api is proxied to the API)
```

Always run `npm install` from the repo root. There is one lockfile, at the root.
To add a dependency to one app: `npm install <pkg> -w @readam/web` (or `-w @readam/api`).

## Scripts (root)

| Script | Does |
|---|---|
| `npm run dev` | Runs API and web together |
| `npm run dev:web` / `dev:api` | Runs one app |
| `npm run build` | Builds both apps |
| `npm run typecheck` | Typechecks both apps |
| `npm test` | Runs the API tests |

## Deploying

- **Web (Vercel):** set the project's *Root Directory* to `apps/web`. Vercel installs from the workspace root.
- **API (Docker):** build from the repo root:
  `docker build -f apps/api/Dockerfile -t readam-api .`
