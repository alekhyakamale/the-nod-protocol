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

### 2026-12-03 · #3 · Answers to the #2 report, and push · status: DONE (949a365, pushed)

Answers to your five choices:

1. **lastCloseZ 1.3:** yes. **The 0.4s floor isn't fair for groups,** though. A trio needs three gestures, and a boss nod alone takes up to 0.4s to resolve. Make the floor scale: `minWindow = 0.35s × required actions` (at least 0.4s). The spawner must never create a group that can't get its fair minimum. If a trio wouldn't fit, spawn a pair instead, and if a pair wouldn't fit, a single. Put the per-action floor in config, add spawner tests, and update the spec.
2. **Small timing slip:** fine as is.
3. **Mistake caption replaces "Respect.":** yes, keep it.
4. **Bubble minimum size of 55%:** yes, keep it.
5. **Exact take-back rule:** yes, that's the intended rule.

Also:
- The phone emoji looking like a tablet on Windows is fine. It's placeholder art.
- **Push** the commits to GitHub so the Vercel deploy updates and Alekhya can play-test the installed version on her phone.

Run typecheck, tests and build, commit, push, then mark this DONE with the hash.

### 2026-12-03 · #2 · Prompt 5 review fixes · status: DONE (ee802a4; checkpoint d97a5c9)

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

### 2026-12-03 · Report on #3 (fair minimum window, push)

Done and pushed to `origin/main`. Typecheck and build pass, and all 151 tests pass. The spec is updated.

- **Fair minimum:** `max(0.4s, 0.35s × required actions)`. The per-action value is `window.minSecondsPerAction` in config. A trio that needs three nods gets at least 1.05s.
- **Where it applies:**
  - No window is cut below it: not when opening at 45% leaves too little time, and not when a window that waited for its slot hits depth 1.3.
  - No window is planned shorter than it.
- **Spawner:** if a group's fair minimum wouldn't fit even opening at 45% at its encounter's speed, guys are dropped from the end (trio to pair, pair to single) and the rest are re-centred. New spawner tests cover this, including a 400-encounter run on the spec ramp where every group gets its fair minimum.
- **Not reached yet:** on the current ramp this shrinking never happens. At 2.5x the longest possible window is about 1.5s, above a trio's 1.05s. It only matters if the speed limit or the 45% line changes.
- **Window floor in a waited window:** if a waited window's fair minimum runs past depth 1.3, the floor wins. The window then closes a little nearer the player, still before he's reached.

Vercel should redeploy from this push for Alekhya's phone play-test.

### 2026-12-03 · Report on #2 (Prompt 5 review fixes)

Done. The parts A and B checkpoint is `d97a5c9` and the fixes are `ee802a4`. Neither is pushed. Typecheck and build pass, and all 146 tests pass. Each change below is also in `docs/GAME_SPEC.md`.

**What changed**
- **Window cuts:** a window is cut only when opening at 45% leaves too little time. Then it gets what opening at 45% allows, and the debug overlay marks it SHORTENED. A window that waited for its slot is not cut for that. Cuts smaller than one frame are ignored.
- **Captions:** each encounter shows one caption. If several guys are wrong, the first wrong guy's caption shows. If several are missed, `...bros?` shows once.
- **Cue bubbles:** every cue shows as an icon in a bubble above the guy's head: the `!`, the key, the shield and the phone. The key and shield are no longer drawn on the chest. Rush-hour guys show two bubbles side by side. The phone guy now raises his arm to his ear, and keeps the grey shirt.
- **No take-backs:** a wrong guy stays wrong and keeps staring. A later action covers another uncovered guy who needs it; otherwise it shows as wrong, with no points and no extra drop. Tests cover singles, groups and all-friend groups.
- **IGNORE hints:** `phone_call` and `second_pass` show a "let him pass" hint (a crossed-out down-arrow with the label LET HIM PASS) on their first 3 appearances. A rush-hour guy on a call gets this hint, because the phone rule decides his action.
- **Director split:** `encounterDirector.ts` is now 193 lines. The card hold moved to `cardGate.ts`, and outcomes and captions moved to `outcomeReporter.ts` and `encounterCaption.ts`.

**Choices I made where #2 didn't specify (please confirm)**
1. **Latest close for a waited window:** it must close by depth 1.3 (new config value `window.lastCloseZ`) so the group still has room to part. If waiting leaves less time than that, the window is cut and flagged SHORTENED, never below 0.4s.
2. **Small timing slip:** at a steady speed, a window can still open a few frames late, so it closes up to about 0.1s of walk below depth 1.5. It isn't cut or flagged. The tests allow this.
3. **"Respect." then a mistake:** if a group gets "Respect." and then a mistake, the mistake caption replaces it. Nothing replaces a mistake caption. On social death, the game over screen shows that encounter's mistake caption.
4. **Bubble size:** bubbles never draw smaller on screen than 55% of their full size, from 45% down onward. Further away they shrink with the guy; otherwise they cluttered the horizon. The NEW RULE card's sample guy was shrunk (0.9 to 0.6) so his bubble clears the title.
5. **No take-backs, exact rule:** an action counts as a take-back only if a guy who is already wrong needed it. Any other unneeded action is still a normal wrong and costs a drop.

**Checked in Chrome** at encounters 30, 31 and 52: the phone card with the raised-arm pose, two bubbles side by side in rush hour, the let-pass hint next to a double-tap hint, and a single `...bro?` caption. The phone emoji looks like a tablet on Windows; on Android it should look like a phone.

**Not checked:** real touch gestures, and whether the bubbles read well on a phone screen at running speed. Both are for Alekhya's play-test.
