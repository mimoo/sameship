# AGENTS

## Architecture
- Bun monorepo: `apps/web` (Next.js), `apps/server` (Elysia), `packages/shared`
- `@sameship/shared` has types, map utils, validation, protocol definitions
- Prisma for DB (PostgreSQL), models: User, Map, Room, Door, Decor
- Pixi.js for map rendering (ShipMap, EditorCanvas, WidgetShell)
- LiveKit for spatial audio, server-side subscription control
- Tailwind CSS 4 with `@import "tailwindcss"` in globals.css
- Biome + Ultracite for linting/formatting (config: `biome.jsonc`)
- Fonts: Orbitron (display), Inter (body), JetBrains Mono (mono)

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
- Lint: `bun lint` (biome check), `bun lint:fix` (biome autofix)
- Typecheck: `bun run typecheck:web`
- Prisma:
  - `bun --cwd apps/web prisma db push`
  - `bun --cwd apps/web prisma generate` (run after schema changes before typecheck)
- Infra (CLI):
  - `bun sameship db up|down|reset|status|logs|push|generate`
  - `bun sameship livekit up|down|status|logs`
  - `bun sameship stack up|down|status`

## Key Files
- `packages/shared/src/types.ts` — shared types (ShipMap, Room, DoorTile, CrewMember, etc.)
- `packages/shared/src/map.ts` — pure map functions (getRoomAt, isWalkableTile, getHearingVolume)
- `packages/shared/src/validation.ts` — validateMove(), validateDoorToggle()
- `packages/shared/src/protocol.ts` — WebSocket message types
- `apps/web/src/lib/map.ts` — re-exports from shared, plus demoMap, demoCrew, mapFromApi
- `apps/server/src/index.ts` — Elysia server with validated WebSocket handlers
- `apps/server/src/livekit-manager.ts` — server-side LiveKit audio subscription control

## Commit Rules
- Always commit without attribution (no Co-Authored-By, no --signoff)
- Keep commit messages super succinct (one line)

## Gotchas
- `next lint` is broken with bun workspaces — use `bun lint` (biome) instead
- After Prisma schema changes, run `bun --cwd apps/web prisma generate` before typecheck
- When importing both `type ShipMap` and component `ShipMap`, rename component to `ShipMapView`
- `normalizeRoomId` in mapFromApi must return `string` not `string | undefined`
- AudioHud `setVolume` needs type guard: `if ("setVolume" in track)`

## TODO
- Fix remaining biome lint errors (useButtonType, useAwait, noRedeclare, useDefaultSwitchClause)
- Document tests if/when added to the repo
