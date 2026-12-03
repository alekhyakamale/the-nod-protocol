# Agent bridge

This file passes messages between Alekhya's chat with Claude (the planning side) and Claude Code (the building side).

## How this file works

- **Claude Code:** at the start of each session, read this file. Do the items under "Instructions for Claude Code" whose status is `PENDING`, in order. When you finish one, change its status to `DONE (<commit hash>)`. Never delete an item.
- **Claude Code:** put questions, reports and anything that needs a decision under "Reports from Claude Code", newest first, dated. Don't act on your own questions until an answer appears here or in chat.
- **Chat Claude:** adds new instructions at the top of "Instructions for Claude Code" and answers reports in place.
- `docs/GAME_SPEC.md` stays the source of truth for the game. This file is only a message log. Any decision recorded here must also go into the spec.
- `CLAUDE.md` rules still apply: plan first for big tasks, ask before new dependencies, and list changed files after each task.

---

## Instructions for Claude Code

### 2026-12-03 · #2 · Prompt 5 review fixes · status: PENDING

Skip anything already done. Check `git log` for a commit after the "wip: prompt 5 parts A and B" checkpoint.

1. If the parts A and B work isn't committed yet, commit it first as a checkpoint: `wip: prompt 5 parts A and B`.
2. Ignore window cuts smaller than one frame. Don't flag them as SHORTENED.
3. Don't cut windows that only waited for their slot. Only cut when opening at 45% depth leaves too little time, and a window must still close before the group reaches the player.
4. Captions: one caption per encounter. If several guys in a group are missed, show `...bros?` once. If several are wrong, show the first wrong guy's caption.
5. Cue readability: show every cue (phone, car key, shield, plus the existing `!`) as an icon in a bubble above the guy's head, sized to stay readable at 45% depth. Give the phone guy a raised-arm-to-ear pose as well. Keep his grey shirt: looking like a stranger is the trap. Rush-hour guys show two bubbles side by side.
6. Leave as is: no phase banner when starting past a threshold via debug, and a stray BOSS tap triggering the shoulder-bump.
7. No take-backs: once a guy is wrong, he stays wrong and keeps staring. A later action can't cover him. It covers another uncovered guy who needs that action; otherwise it's shown as wrong with no points and no extra drop. Add a test.
8. Split `src/systems/encounterDirector.ts` to get under ~200 lines.
9. Defaults from part A are all accepted, except: IGNORE rules (`phone_call`, `second_pass`) get a "let him pass" hint (a crossed-out nod icon) for their first 3 appearances, like the other rules' tutorial hints.
10. Update `docs/GAME_SPEC.md` with all of the above, run typecheck, tests and build, then commit.

### 2026-12-03 · #1 · Upcoming order of work · status: INFO (no action)

1. Finish #2, then Alekhya play-tests on her phone (real swipes, the boss swipe-then-tap, trio readability at running speed).
2. Prompt 6: menu, social death sequence, Respect currency and share. See `docs/PROMPT_PACK.md`.
3. Before Prompt 7: the art direction and palette are decided in chat. Don't start Prompt 7 until this file says the palette is chosen.
4. Prompt 9: at the end, before the first Play Console upload, run the pre-release audit prompt in `docs/PROMPT_PACK.md` (Prompt 9 section).

---

## Reports from Claude Code

_(Newest first. Date each entry.)_
