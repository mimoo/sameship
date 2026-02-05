# sameship

Self-hosted virtual spaceship office for small teams.

## Quick start

- Start Postgres (Docker): `bun sameship db up`
- Start LiveKit (Docker): `bun sameship livekit up`
- Push Prisma schema: `bun sameship db push`
- Web app (Next.js): `bun run dev:web`
- Server (Bun/Elysia): `bun run dev:server`
- All-in-one: `bun sameship dev`

## Demo checklist

1. Open `http://localhost:3122` in two browsers (or one normal + one incognito).
2. Pick different callsigns on each.
3. Click different rooms on the map to move.
4. Click **Join audio** on both clients and hear proximity changes as you nudge positions.

## Structure

- `apps/web` - Next.js app (UI, auth, admin, editor)
- `apps/server` - Realtime + signaling + admin APIs (Bun)
- `apps/widget` - Tauri always-on-top companion app (stub)

## CLI

Use `bun sameship` to manage infra without package.json scripts.

- `bun sameship db up` / `down` / `reset`
- `bun sameship livekit up` / `down`
- `bun sameship stack up` (db + livekit)

## Auth rules

Current mode: **guest** (nickname-only, no login).

- Google OAuth is scaffolded but not required yet
- `david@zksecurity.xyz` is auto superadmin on first sign-in
- Everyone else is pending until approved by an (super)admin

## Notes

LiveKit is wired as the SFU for audio. It runs via `docker-compose.yml` with `livekit.yaml` and uses the default dev key/secret (`devkey` / `secret`).

Presence runs over a simple WebSocket service in `apps/server` and is used to drive room proximity.
