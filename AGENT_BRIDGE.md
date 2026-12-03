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

### 2026-12-03 · #10 · Nods without squashing, and passing with depth · status: DONE (2e95c96, pushed; part A landed with #9 in c5ad5af)

More from Alekhya's phone play-test. Do this after #9 (it builds on the new neck pivot).

**A. Nods must never squash the face.** The same_fit double nod squashes his head twice, so his face looks compressed. For every nod (player and guys):
- No scaling of the head, ever: no scaleX or scaleY on heads during nods.
- A down-nod is the head moving down a few pixels with a small forward rotation around the neck pivot from #9. An up-nod is the reverse. A double nod is that twice.
- Keep the amplitudes in config, and test that head scale stays 1.0 through every nod.
- Later the art will add real head-tilt frames (head down, chin up). Structure the nod so a pose frame can be swapped in at the peak when those files exist, with the movement-only nod as the fallback.

**B. Passing guys look like paper sliding past.** Give them depth:
1. **Ground shadows:** a soft dark ellipse under every guy's feet, scaling with him. This is the biggest single fix: it pins him to the ground.
2. **Perspective speed:** a guy's screen movement must speed up as he gets closer (things near the camera cross the screen faster). Check the passing motion follows the same perspective maths as the walk-in, rather than a linear slide.
3. **Curved exit with lean:** as he parts around the player, he follows a slight curve outward and leans a few degrees in the direction he's moving, like someone stepping aside.
4. **Shoulder turn:** while passing, squash his body's width slightly (about 85%) as if he's turning a shoulder to squeeze past. This is the one place a squash is allowed, and only on the body, never the head. Later the art will add a real three-quarter passing pose; use it automatically when its file exists.
5. **Exit quickly:** once he's level with the player, he should leave the screen within a fraction of a second, not linger at full size.
6. All amounts in config.

Check in Chrome at walk and run pace, run typecheck, tests and build, commit, push, mark this DONE with the hash, and report.

### 2026-12-03 · #9 · Fix the neck, plus small art-slice polish · status: DONE (c5ad5af, pushed)

From Alekhya's phone play-test of #8: **the neck looks weird.** The added skin-tone neck strip makes the head float on a stretched, thin neck, like a bobblehead on a stick (very visible on guy1 in the friend/wave pose). Fix the split instead of padding it:

1. **Remove the added neck strip.** Don't invent pixels.
2. **Cut lower, keep the real neck on the body.** Put the cut just under the jaw/chin line, so the whole visible neck stays in the body image as drawn.
3. **Overlap, don't butt-join.** Let the head image extend a few pixels below the cut (chin and jaw outline over the top of the neck), and always draw the head above the body. At rest the figure must look exactly like the original pose, with no visible seam. Check by compositing head and body at rest and comparing them to the uncut pose; add a script check that flags any pose where they differ noticeably.
4. **Pivot the nod at the base of the head** (where chin meets neck), not the head's centre. Keep nod rotation and offset small enough that no gap ever opens between head and neck. Clamp it in config, and test that the worst-case nod frame shows no gap.
5. **The wave pose:** fix the shoulder notch, and use the wave pose's own neck line now that the cut is under the jaw rather than at the narrowest row.
6. **Skyline:** fade its top edge into the sky colour so there's no hard line.
7. **Debug overlay:** add a small collapse/expand button so the panel can shrink to one line (encounter and tally) while Alekhya plays. It currently covers a third of the screen.

Rerun `npm run art`, check at 45% depth and full size in Chrome, run typecheck, tests and build, commit, push, mark this DONE with the hash, and report with before/after notes on the neck.

### 2026-12-03 · #8 · Art test slice: first real sprites · status: DONE (7a1ed9f, pushed)

Answers to the #4 and #5 report: all 5 choices confirmed as you made them.

Do #6 (distinct nods) first. Then build the art pipeline from #7 and wire in the first three images, so Alekhya can judge the art style in motion on her phone before generating the rest. Plan first, wait for her OK.

**Raw files (already in the repo, in `art/raw/`):**
- `player_sheet.png` (2752×1536): the player seen from behind, magenta jacket, 7 poses in 2 rows (4 on top, 3 below). Expected order: walk A, walk B, jog A, jog B (sweatband from jog on), then three run poses. Pick the two run poses that alternate feet best as run A and run B, keep the spare, and report which you chose.
- `guy1_tshirt_sheet.png` (2752×1536): one oncoming guy facing the camera, magenta t-shirt, 7 poses in 2 rows. Top: walk A, walk B, wave, nod-back. Bottom: stare, phone walk A, phone walk B. **Don't use the last pose (phone walk B):** both his hands are up. Phone guys use phone walk A alone plus a bounce.
- `skyline.png` (4128×1024): a wide, still skyline for the horizon. No green screen, it fills the whole image.

**Known issues in the raw art:**
- The green is roughly #00FF00 but not exact. Remove it with a tolerance and clean the edges so no green fringe remains.
- Each image has a Gemini sparkle watermark in the bottom-right corner. Crop it out (on the skyline, crop the right edge).

**Pipeline (per #7):**
- A script in `scripts/` processes `art/raw/` into `public/sprites/`, one file per pose with fixed names: `player_walk_a.png`, `guy1_wave.png`, and so on. `sharp` is approved as a dev dependency if you need it.
- Split every pose into head and body at the neck (the jacket collar or t-shirt neckline), so #6's head-only nods work with real sprites.
- Recolour only magenta-hued pixels at load time, keeping their lightness. Never tint the whole sprite.
- Walks: alternate the A and B frames. Running uses the run frames; jogging the jog frames.
- Any missing pose falls back to the placeholder.

**For this test slice only:**
- guy1 plays every guy role: friend (wave pose), stranger, same_fit (his t-shirt recoloured to the player's colour), phone guy, second_pass. Boss guys stay placeholders for now.
- Cue bubbles, the BOSS button, hints and the HUD stay as they are (code-drawn).
- Put the skyline at the horizon, behind the side buildings, scaled to the screen width.

When it works: run typecheck, tests and build, commit, push, mark this DONE with the hash, and report how the sprites look at 45% depth and at full size. Note any pose that cut or recoloured badly.

### 2026-12-03 · #7 · Art pipeline rules for later (Prompt 7) · status: INFO (no action yet)

Don't build this until an instruction says so. Keep it in mind so nothing you build now blocks it.
- AI sprite sheets arrive as one PNG per character, with several poses in rows on a green background (roughly #00FF00, not exact) and a sparkle watermark in the bottom-right corner.
- A processing script (in `scripts/`) will: cut sheets into poses, remove the green with a tolerance, crop the watermark, trim, resize, and write **one file per pose with fixed names** (e.g. `guy1_walk_a.png`, `guy1_wave.png`, `guy1_stare.png`). Swapping one pose must never need a code change.
- **Head and body split:** the script also cuts every pose into a head and a body at the neck, so nods are animated by moving the head (see #6). Front-facing guys and the player (seen from behind) both get split.
- Shirts and jackets are drawn in solid magenta (#FF00FF plus a darker magenta shade). At load time, recolour only magenta-hued pixels to the target colour, keeping their lightness. Never tint the whole sprite.
- Walk cycles: two frames alternating (left foot, right foot). Running reuses the jog frames, played faster with a forward lean. Phone guys may have a single walk frame plus a bounce.
- Any missing pose falls back to the placeholder shape.

### 2026-12-03 · #6 · Distinct nods for the player and the guys · status: DONE (7da4ced, pushed)

From Alekhya's play-test: every nod looks like the same head bob, so an up-nod and a down-nod feel identical. Each nod must look like what it is, and the guy's nod back must match the nod he deserves. The placeholder heads are already separate shapes, so animate the head, not the whole body.

1. **Player nods** (head only, seen from behind; exaggerate so they read at a glance):
   - UP_NOD: a quick chin-up flick. The head tips back and up, holds briefly, then returns.
   - DOWN_NOD: a slower, respectful dip. The head tips forward and down, holds, then returns.
   - DOUBLE_NOD: two quick down-dips in a row.
   - BOSS_NOD: a down-dip, plus a `Boss.` speech bubble above the player.
2. **Guys' nods back when correct** (head only, plus expression):
   - friend: an up-nod back with a grin.
   - stranger: a small, polite down-nod, neutral face.
   - same_fit: a double nod back with a knowing look.
   - boss: a down-nod back, plus a small two-finger salute if the placeholder can manage it.
   - IGNORE guys (phone, second pass): no nod; they just walk past.
3. Wrong answers are unchanged: the guy stops and stares.
4. Keep timings and amplitudes in config so they're easy to tune. Put the nod definitions in `nodRules.ts` or config as data, not in scene code.
5. Update `docs/GAME_SPEC.md`, run typecheck, tests and build, commit, push, then mark this DONE with the hash. Do #4 and #5 first if they're still pending.

### 2026-12-03 · #5 · Boss timing and a debug no-death mode · status: DONE (1ab9c0a, pushed)

From Alekhya's phone play-test. Don't change any other difficulty numbers.

1. **Boss timing:**
   - Raise the swipe-down-to-BOSS-tap window from 400ms to **700ms** (in `INPUT_CONFIG`).
   - Accept **either order** while boss-waiting is on: swipe down then BOSS, or BOSS then swipe down, within 700ms of each other. A BOSS tap first starts a pending boss action; it resolves as BOSS_NOD only if a swipe down follows within 700ms. Otherwise, during an open window, it's a strayBoss (wrong).
   - When boss-waiting is off, nothing changes: swipe down still resolves instantly.
   - Update the gestureTracker tests and the spec.
2. **No-death practice mode (debug only):**
   - A toggle in the `?debug` overlay, usable on a touch screen: `No death: on/off`.
   - When on, mistakes behave exactly as usual (caption, stare, sound, combo reset, the drop-loss animation), but sweat drops never go below 1 and social death never happens.
   - The overlay shows a running count of correct reads, wrong and missed for the run, so Alekhya can see her progress.
   - Runs with no-death on never save the best score or Respect.
   - It must be impossible to turn on without `?debug`.
3. Update `docs/GAME_SPEC.md` (debug section), run typecheck, tests and build, commit, push, then mark this DONE with the hash. Do #4 first if it's still pending.

### 2026-12-03 · #4 · Replace same_car with same_fit · status: DONE (ddf88cb, pushed)

Alekhya's call: on a sidewalk, "same car model" makes no sense, because everyone is walking. Replace it with a guy wearing the same outfit as the player. Twinning gets the awkward double nod.

1. **Rule:** rename `same_car` to `same_fit` in `nodRules.ts`. Same action (DOUBLE_NOD) and same unlock (encounter 10).
   - who: `Guy wearing the same fit as you`
   - wrong-answer caption: `Same fit. That's family.`
   - NEW RULE card cue text: `(he's dressed exactly like you)`
2. **The cue is the outfit itself, with no bubble.** A same_fit guy's shirt (and jacket, if any) exactly matches the player's.
3. **The colour must be unambiguous.**
   - Pick the player's shirt colour at random at the start of each run, from a palette of clearly distinct colours.
   - No other guy may ever wear the player's colour, and no other guy may wear a colour that's easy to confuse with it.
   - Put the palette and the confusable pairs in config. Add a test that only same_fit guys ever share the player's colour.
4. **Tutorial hint:** on a same_fit guy's first 3 appearances, show the double-tap hint plus a brief highlight linking his shirt to the player's shirt, so the player learns to compare outfits.
5. **Rush hour:** same_fit guys can still get the phone as a second cue (phone wins, as usual).
6. **Clean up:** remove the car-key bubble and the 'your car icon' from the HUD and spec. Car-themed content stays reserved for a possible later Highway mode.
7. Update `docs/GAME_SPEC.md` and the tests, run typecheck, tests and build, commit, push, then mark this DONE with the hash.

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

### 2026-12-03 · #9 and #10 built (c5ad5af, 2e95c96)

**#9: the neck.**
- **Before:** the cut sat at the narrowest row, and the body got an invented
  skin strip, 8% of the figure's height, above it. Whenever the head
  lifted (an up-nod, or the old 30px player flick) that strip showed: the
  bobblehead-on-a-stick look.
- **What changed in the art:**
  - The strip is gone and no pixels are invented.
  - The cut is just under the chin, past its dark outline. From behind, it
    sits on the collar.
  - The head also covers the top 3% of the real neck, which the body
    keeps too, and is always drawn over the body.
  - The script checks every pose: head over body equals the uncut pose
    (all 13 pass) and the run fails if one doesn't.
  - Each pose's real neck overlap goes into the manifest. The phone pose
    only has 3 rows, but phone guys never nod.
- **Nods:** they pivot where the chin meets the neck, never scale, and
  are clamped by `nods.limits` (max lift 6px, turn 5°). A test checks
  every nod against every pose it plays in: no gap.
- **After:** at rest and at the peak of every nod, each pose shows its
  normal drawn neck. Checked in Chrome:
  - the player's up-nod
  - a stranger's polite dip in the nod pose
  - a friend's chin-up in the wave pose
- **Wave pose:** it now finds its own neck line. The shoulder notch is
  gone, and the raised arm stays on the body (the head can't reach
  further past its centre than its other side).
- **Skyline:** the top third fades into the sky colour, so there's no hard
  line.
- **Debug panel:** a −/+ button shrinks it to one line (encounter and
  ✓ ✗ ∅ tally).

**#10:**
- **A (nods):** no head scaling anywhere. A test checks that no nod tweens
  a scale and the head resets to 1. Amplitudes are in config.
  - **Peak frames:** each nod names one (`head_down` / `chin_up`). When a
    pose lists that head art in the manifest (`headFrames`), it's swapped
    in at the peak. Until then the movement-only nod is used.
  - **Bug found:** the nods' hold times never actually played (Phaser's
    tween `hold` only works with yoyo or repeat). The hold is now a delay
    on the way back.
- **B (passing):**
  1. **Shadows:** a soft ground shadow under every guy (the NEW RULE card
     samples too).
  2. **Perspective:** was already right, since everything goes through
     `project()`. Now covered by a test: screen steps grow as he nears.
  3. **Exit curve:** after parting he keeps curving outward, leaning up
     to 6° toward his side.
  4. **Shoulder turn:** the body narrows to 85%, the head never does. A
     'pass' pose replaces it once that art exists. The old sidestep
     squashed the whole guy, head included; that's removed.
  5. **Exit speed:** once level with the player he moves 3× as fast, and
     leaves in about 0.1–0.25s.

  Checked at walk and at run pace (encounter 41).
- **Also fixed:** the second_pass NEW RULE card drew its sample as a
  sprite, while in game second_pass is a placeholder. The card now
  matches the game.
- **Flag:** `DebugOverlay.ts` is 210 lines, just over the ~200 guideline.

### 2026-12-03 · #8 built (7a1ed9f)

Built as planned, with Alekhya's "go" on all four recommendations: jog B is
jog A mirrored; sprite expressions come from the poses (no eye snap);
second_pass stays a placeholder; recolouring happens in the script.

- **Pipeline:** `npm run art` (scripts/processArt.ts, sharp) turns
  `art/raw/` into `public/sprites/`: 106 files, about 2.6 MB, plus
  `manifest.json`. Green is keyed out with a soft edge and despill; the
  watermark corner is cleared. Each pose is split at the neck, with a short
  skin-tone neck strip so a nodding head never shows a gap. Only magenta
  pixels are recoloured, keeping their shading.
- **In game:** the player swaps A/B frames every half step per pace. Guy1
  plays every guy role except the boss (navy, no art) and second_pass:
  - walk A/B alternate
  - a friend waves
  - a phone guy uses phone A plus the bob
  - nod back holds the nod pose (a friend keeps waving)
  - stare holds the stare pose

  The skyline sits on the horizon behind the side buildings. A missing
  manifest, pose or colour falls back to the placeholder.
- **At 45% depth:** clean and readable. The wave and shirt colour read at
  a glance, and the cue bubble sits right above his hair.
- **At full size:** crisp, with no green fringe. The stare pose reads well
  next to the player.
- **Run frames chosen:** A = sheet bottom row 1, B = bottom row 2;
  row 3 is kept as `run_spare`.
- **Cut/recolour notes:**
  - The wave pose has a small notch at the right shoulder by the neck. It
    is barely visible at game size.
  - The wave pose borrows walk A's neck line, because its own detection cut
    at the mouth.
  - No bad recolours seen.
  - The skyline image's top edge is a hard line against the dark sky. A
    fade or a taller crop would hide it, if you want.

### 2026-12-03 · Plan for #8 (art test slice), waiting for OK

Nothing is built yet. #8 asked for a plan and Alekhya's OK first. Questions 1 to 4 at the end need answers.

**Pipeline script** (`scripts/process-art.mjs`, run with `npm run art`, using `sharp` as an approved dev dependency)
1. **Remove the green:** key it out with a tolerance, using how much green outweighs red and blue rather than an exact #00FF00. Edge pixels get partial alpha and the green pulled out of them, so no fringe remains.
2. **Crop the watermark:** blank the bottom-right corner of each sheet. Crop the skyline's right edge.
3. **Find the poses:** take them as the separate figures on the sheet, read row by row, left to right, rather than from a fixed grid. Tiny blobs are dropped. A sheet with the wrong number of poses fails loudly.
4. **Trim** each pose and keep it at source resolution (about 500px tall). The game scales it, so nothing is upscaled.
5. **Split head and body at the neck:** the narrowest row of the figure in its upper part. The cut covers only the head's own columns, so the friend's raised waving arm stays on the body. On the phone pose, the hand and phone go with the head, so they nod with it.
6. **Write one file per pose, half and colour** into `public/sprites/`, with fixed names (`player_walk_a_head.png`, `player_walk_a_body.png`, `guy1_wave_body.png`, ...). Also a generated `manifest.json` holding each pose's neck point and feet point. Swapping a pose PNG and rerunning the script needs no code change.
   - **Colours baked in by the script:** the magenta-hued pixels are recoloured into each shirt colour the game uses (7 now), keeping their lightness. Only magenta pixels change; skin, outlines and jeans are untouched.
   - **Why not at load time:** #7 and #8 say to recolour when the game loads, but doing it in the script avoids pixel work on the phone at boot. It means one file per colour (`guy1_walk_a_body_teal.png`, ...) and a rerun when a colour is added. If you'd rather keep it at load time, see question 4.
7. **Tests:** the pure pixel steps (key-out, edge clean-up, magenta check and recolour, neck finder) get unit tests on small synthetic images.

**Poses and names**
- **Player:** walk A and walk B (top 1 and 2), jog A and jog B (top 3 and 4), and the three run poses.
  - **Run frames:** A is bottom 1 (left foot up). B is bottom 2 (right foot up, left arm forward, the natural counter-swing). The spare is bottom 3 (also right foot up), kept as `player_run_spare`.
  - **Jog frames:** **both jog poses lift the same (left) foot**, so alternating them doesn't look like stepping. See question 1.
- **guy1:** walk A, walk B, wave, nod, stare and phone A, from the first 6 poses. Phone walk B is not output, as asked.

**In the game**
- **Loading:** BootScene loads the manifest and the files it lists. Any missing pose, or a missing manifest, falls back to today's placeholder for that guy or the player.
- **Player:** body and head sprites in the player's shirt colour. Only the head moves for the #6 nods. Walk, jog and run swap between frames A and B every half step. The sweatband is in the jog and run art, so the drawn one is hidden when sprites are used.
- **guy1 plays every role except boss:**
  - stranger in grey, same_fit in your colour, phone guy in silver, second_pass copying the colour he wore before
  - friend in teal using the **wave** pose (standing still, with a bob)
  - phone guy using phone A plus a bounce
  - wrong answer: swap to the **stare** pose
  - nod back: swap to the **nod** pose (soft smile) while the head does the #6 nod. A friend keeps his wave grin.
  - cue bubbles, ring, timer bar, hints and HUD stay as they are
- **Skyline:** at the horizon behind the side buildings, scaled to the screen width. Its open middle lines up with our sidewalk.
- **Then:** check it in Chrome at 45% depth and full size, run typecheck, tests and build, commit, push, and report how each pose cut and recoloured.

**Questions for Alekhya**
1. **Jog feet:** both jog frames lift the left foot. Should I mirror jog B left to right, so the feet alternate? From behind he's almost symmetric, so mirroring should be hard to spot. The other option is to regenerate jog B. I recommend mirroring for this test.
2. **Faces on sprites:** a drawn sprite can't snap its eyes to you at eye contact, or switch to the placeholder's grin and smirk. With sprites:
   - Eye contact is the ring, the timer bar and the sound.
   - Expressions come from the poses: wave (grin), nod (soft smile), stare.
   - same_fit's knowing look and the boss salute would need their own poses later.
   OK?
3. **second_pass can't be read in this slice:** with guy1 playing everyone, every guy has the same face and hair, so "a guy you already nodded at" can't be told apart from any other grey-shirt guy. Options:
   - keep second_pass as a placeholder until there are more guy models (my suggestion)
   - accept it for the art test
4. **Recolour in the script or at load time:** see pipeline step 6. I suggest the script.

### 2026-12-03 · Report on #4 and #5 (same_fit, boss timing, no-death practice)

Both done and pushed to `origin/main` (`ddf88cb` same_fit, `1ab9c0a` boss timing and no-death). Typecheck and build pass, and all 165 tests pass. The spec is updated for both.

**#4 same_fit**
- **Rule:** `same_car` is now `same_fit`, with the who, caption and card text from #4. Same action and unlock.
- **Player's shirt:** picked at random each run from yellow, red, purple and pink. The palette, the named shirt colours and the confusable pairs live in `GAME_CONFIG.outfits`. A palette colour can only be picked if no other guy's shirt matches it or is confusable with it.
- **The cue is the outfit:** a same_fit guy wears the player's exact shirt (arms included) and has no bubble. The NEW RULE card's sample guy wears it too. There are no jackets yet, so nothing else needed matching.
- **Tests:**
  - only same_fit guys share the player's colour, for every palette colour, over 300 spawned encounters each
  - every palette colour is safe
  - a rush-hour same_fit guy can be on a call, and the phone wins
- **Hint:** on a same_fit guy's first 3 appearances, the double-tap hint shows plus rings around his shirt and the player's, joined by a line. They flash twice, then fade. Checked in Chrome.
- **Clean-up:** the car-key bubble is gone. "Your car icon" is off the HUD line in the spec; it was never built. Car content is noted as reserved for Highway mode.

**#5 boss timing**
- **Window:** `INPUT_CONFIG.bossTapWindow` is 700ms.
- **Either order works** while boss-waiting is on. A BOSS tap first waits 700ms for a swipe down, which then makes BOSS_NOD, timed from the BOSS tap. If no swipe comes, or a swipe up or double tap comes first, the tap becomes a strayBoss at the time it was tapped. That's wrong inside an open window.
- **Boss-waiting off:** unchanged. Swipe down is instant and a BOSS tap is a stray at once.
- **Tests:** the gestureTracker tests are updated and extended.

**#5 no-death practice**
- **Toggle:** a `No death: on/off` button in the overlay, created only when the page was opened with `?debug`. The no-death check also requires `?debug`, so the backtick key can't turn it on. A test covers this.
- **Behaviour:**
  - Mistakes play out as usual, but drops stop at 1 and social death never happens.
  - At 1 drop, the last drop dims and comes back. The HUD had no loss animation before; it just dims a lost drop.
- **Tally:** the overlay shows Correct / Wrong / Missed for the run.
- **Never saved:** nothing saves the best score or Respect yet. A run that had no-death on at any point now ends with `GameOverData.practice = true`, so Prompt 6's saving must skip it. The game over screen says "Practice run: not saved".
- **Checked in Chrome:** 6 misses in a row with no-death on stayed at 1 drop with no game over.

**Choices I made where #4 and #5 didn't specify (please confirm)**
1. **Settle time raised to 800ms.** A window waited at most 500ms (`window.settleMaxMs`) for a nod to finish resolving after it closed, which is shorter than the new 700ms boss gesture. Without the change, a late boss nod could be called missed. This isn't a difficulty change: it only lets an already-started gesture finish.
2. **A pending BOSS tap holds the window open,** like a waiting swipe down does, so BOSS-then-swipe at the very end of a window still counts.
3. **Stray caption on the boss:** a BOSS tap with no swipe that lands on the boss himself shows his own caption, "Respect the boss.", not "He's not the boss, bro.".
4. **second_pass of a twin:** if second_pass copies an earlier same_fit guy, he wears the player's colour too, the same way a second_pass friend still shows his `!`. Looking like that rule is the trap. The "only same_fit share your colour" test checks the guy's look, so this is consistent.
5. **No-death switched mid-run:** allowed. Any run that had it on at any point counts as practice.

**Not checked:** the boss gesture in either order on a real touch screen. It's covered by unit tests only, so it's for Alekhya's next play-test.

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
