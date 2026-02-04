# AGENTS

## Workflows
- Quick start (infra + app):
  - `bun sameship db up`
  - `bun sameship livekit up`
  - `bun sameship db push`
  - `bun run dev:web`
  - `bun run dev:server`
- All-in-one dev (db + livekit + web + server): `bun sameship dev`
- Infra only (db + livekit): `bun sameship stack up`

## Commands
- Web app (Next.js):
  - `bun run dev:web`
  - `bun run build:web`
  - `bun run typecheck:web`
- Server (Bun/Elysia): `bun run dev:server`
- Web package utilities:
  - `bun --cwd apps/web lint`
  - `bun --cwd apps/web typecheck`
  - `bun --cwd apps/web prisma db push`
  - `bun --cwd apps/web prisma generate`
- Infra (CLI):
  - `bun sameship db up|down|reset|status|logs|push|generate`
  - `bun sameship livekit up|down|status|logs`
  - `bun sameship stack up|down|status`

## TODO
- Document tests if/when added to the repo.
