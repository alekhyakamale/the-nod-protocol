# Bro Nod: project rules

A mobile-first portrait endless runner about the unwritten rules of the bro nod, built with Phaser 4, TypeScript and Vite.

## Standing rules

- `docs/GAME_SPEC.md` is the source of truth for the game. Ask before deviating from it.
- TypeScript strict mode. No `any`, no `@ts-ignore` / `@ts-expect-error`.
- Small, named functions. Keep files under ~200 lines. No giant `update()` loops.
- Game rules live in `src/data/nodRules.ts` as data, never hardcoded in scenes.
- Ask before adding any new npm dependency.
- After each task, list the files changed and explain the change in 5 bullets or fewer.

## Phaser version

- This project uses **Phaser 4** (see `package.json`). Use only Phaser 4 APIs.
- Many examples online are Phaser 3. When unsure whether an API exists or has changed, check `node_modules/phaser/types/phaser.d.ts`.
- Never use Phaser 2 / Phaser CE APIs.

## Layout

- `src/main.ts`: game config only (720x1280 portrait, `Scale.FIT`, centred).
- `src/scenes/`: `BootScene`, `MenuScene`, `GameScene`, `GameOverScene`, plus `sceneKeys.ts` (scene keys and canvas size) and `ui.ts` (shared placeholder title/button helpers).
- `src/data/nodRules.ts`: encounter rules and captions.
- `src/types.ts`: shared types (`NodAction`, `ExpectedAction`, `NodRule`).
- `src/input/`: gesture and keyboard input; emits one `NodAction` type.
- `src/systems/`: game systems (spawning, scoring, lives, difficulty, storage...). Pure logic where possible, with Vitest tests next to it.
- `src/objects/`: placeholder game objects drawn with shapes and text (`Player`, `Guy`, `Hud`, feedback popups and timer bar).
- `src/audio/sounds.ts`: named sounds (`playSound('eye_contact')`), synthesised placeholders for now.
- `src/debug/`: debug overlay (`?debug` in the URL, backtick toggles): zone band, encounter number, start at encounter N.
- `src/data/gameConfig.ts`: every gameplay number (lives, score, speeds, view, window, spawning) in one `GAME_CONFIG` object.
- `docs/PROMPT_PACK.md`: the step-by-step build plan.

## Commands

- `npm run dev`: dev server on http://localhost:8080
- `npm run typecheck`: `tsc --noEmit`
- `npm run build`: typecheck, then production build into `dist/`
- `npm run dev:phone`: dev server on the local network, for testing on a phone over Wi-Fi
- `npm test`: Vitest unit tests
- `npm run preview`: serve the production build on http://localhost:4173 (not 8080, so its service worker never controls the dev server)

## PWA

- `vite-plugin-pwa` is configured only in `vite/config.prod.mjs`; the dev server never registers a service worker.
- Updates must never reload the page mid-game: a new version waits and applies the next time the game is opened. Keep `registerType: 'prompt'`, `skipWaiting: false`, `clientsClaim: false`, and never send `SKIP_WAITING`.
- Placeholder icons live in `public/icons/` (regenerate with `scripts/generate-icons.ps1`).
