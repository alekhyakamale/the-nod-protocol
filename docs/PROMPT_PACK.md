# Bro Nod — Claude Code Prompt Pack

Dec 3, 2026 · @Alekhya Kamale

## How to use this pack

Phaser covers every target you want from one codebase. The same build runs as a website, installs on your phone as a PWA and uploads to itch.io, and Capacitor wraps it into Android and iOS apps.

| Target | How | Cost | Catch |
| --- | --- | --- | --- |
| Website + PWA | Deploy `dist/` to Vercel or Netlify | Free | Installing needs HTTPS, so use a deployed URL, not your laptop's IP |
| itch.io | Upload a zip of `dist/` | Free | Turn the service worker off for this build |
| Google Play | Capacitor, then a signed .aab | $25 one-time | New personal accounts need 12 testers opted in for 14 days ([Google](https://support.google.com/googleplay/android-developer/answer/14151465)) |
| App Store | Capacitor, then an Xcode archive | About $99/year | Needs a Mac with Xcode, or a cloud Mac build service |

**Before Prompt 1**

1. Install Node.js LTS, Git, VS Code and the Claude Code extension.
2. In a terminal, run `npm create @phaserjs/game@latest the-nod-protocol`. Pick Web Bundler, then Vite, and TypeScript when asked. This is the [official create-game app](https://github.com/phaserjs/create-game), and it installs Phaser 4, the [current stable release](https://phaser.io/download/stable).
3. Open the `the-nod-protocol` folder in VS Code and commit the clean template to Git.
4. Create `docs/GAME_SPEC.md` and paste the Game spec section below into it. Edit the rules first, because they're your jokes.

**Rules while vibe coding**

- Run one prompt per step, in order, and play-test after each one before moving on.
- Every prompt asks Claude to plan first. Read the plan, because that's where bad ideas are cheapest to catch.
- When a step works, tell Claude `commit this with a clear message`. If a later step breaks something, you can roll back.
- To change rules or jokes, edit `src/data/nodRules.ts`, not the scenes.
- You only need Android Studio from Prompt 9, and a Mac only for Prompt 10.

**Model:** in Claude Code, run `/model opusplan`. It uses Opus 5.5 while planning and Sonnet 5.5 while writing the code, which suits these plan-first prompts. Switch to `/model opus` for a bug that Sonnet can't fix after two tries.

## Game spec (paste into docs/GAME\_SPEC.md)

Difficulty rises on four levers at once: you and the oncoming guys go from walking to jogging to running, your reaction window shrinks, guys arrive closer together, and new rules stack up until late-game guys show two cues at once. Every number below is a starting guess, so tune it after play-testing.

```text
# BRO NOD - Game Spec

## Pitch
Mobile-first endless runner about the unwritten rules of the bro nod.
You move down a sidewalk while guys come toward you. You get a split
second to give each one the correct nod. Wrong nod = you lose a sweat
drop. Lose all three = SOCIAL DEATH.
Tagline: Who leaked this to the ladies?

## Camera and movement (like Subway Surfers)
- Portrait, third-person: camera behind and slightly above the player.
- The player sprite stays bottom-centre and plays a walk, jog or run
  cycle. It never moves on screen.
- The world (sidewalk, buildings, lamp posts, oncoming guys) scrolls
  toward the camera. ONE value, worldSpeed, drives all scrolling.
- Oncoming guys also walk, jog or run toward you, matching the phase.

## Core loop
- Each oncoming guy shows a visual cue (outfit, prop, icon) that tells
  you which rule applies to him.
- When he reaches the EYE-CONTACT ZONE (a band ~60% down the screen),
  the DECISION WINDOW opens. Act before it closes.
- The player character performs the nod (visible from behind), and the
  guy reacts: nods back if correct, stops and stares if wrong.
- Correct = respect points + combo. Wrong or missed = lose a sweat drop.

## Lives: 3 sweat drops
- Start each run with 3 sweat drops.
- Wrong nod or missed window: lose 1 drop, combo resets.
- 10 correct in a row: regain 1 drop (max 3).
- 0 drops = SOCIAL DEATH.

## Social death sequence (this is the shareable screenshot)
1. Freeze-frame on the guy's face, staring at you.
2. Record-scratch sound.
3. A rubber stamp slams onto the screen: SOCIALLY DECEASED.
4. His wrong-answer caption under the stamp.
5. Then the score screen.
Revive: once per run, 'Pretend you're on a call' restores 1 drop and
the guy walks past. (Later on mobile: a rewarded ad.)

## Player actions
| Action     | Mobile             | Desktop       |
| UP_NOD     | swipe up           | ArrowUp / W   |
| DOWN_NOD   | swipe down         | ArrowDown / S |
| DOUBLE_NOD | double tap         | D             |
| BOSS_NOD   | long press (400ms) | B             |
| IGNORE     | do nothing         | do nothing    |
A single tap does nothing.

## Encounter rules (data lives in src/data/nodRules.ts)
| id          | Who                           | Placeholder cue             | Correct    | Wrong-answer caption                | Unlocks at |
| stranger    | Random guy                    | grey shirt                  | DOWN_NOD   | Bro, you don't know him.            | 1  |
| friend      | Guy you know                  | waves, green ! above head   | UP_NOD     | He's your boy. Why so formal?       | 1  |
| same_car    | Guy with your car model       | car key icon matching yours | DOUBLE_NOD | Same model. That's family.          | 10 |
| boss        | Security guard / delivery guy | uniform + cap               | BOSS_NOD   | Respect the boss.                   | 20 |
| phone_call  | Guy on a phone call           | phone at ear                | IGNORE     | He's on a call, bro.                | 30 |
| together    | Two friends walking together  | side by side, one ! above   | ONE UP_NOD | They're together. One nod.          | 35 |
| second_pass | A guy you already nodded at   | same look as an earlier guy | IGNORE     | You already nodded. Now it's weird. | 40 |
Generic missed caption: ...bro?

## Two guys at once
- STAGGERED (from encounter 25): two guys, one a few steps behind the
  other. Each has his own decision window; answer the front guy first.
- TOGETHER (rule above): one nod covers both. A second nod is wrong.
- No side-by-side lanes with separate inputs.

## Late game: mixed cues (encounter 50+, RUSH HOUR)
Some guys show two cues at once. Priority decides the answer:
1. phone_call beats everything (never nod at a guy on a call)
2. second_pass beats everything else
3. otherwise the guy's main rule applies
Example: a security guard on a call = IGNORE.

## Pace phases
| Encounters | Pace | Player look           | Oncoming guys |
| 1-19       | Walk | normal                | walking       |
| 20-39      | Jog  | sweatband appears     | jogging       |
| 40+        | Run  | sweatband + sweat FX  | running       |

## Difficulty ramp (every 10 encounters)
| Lever                  | Start | Change per 10 | Limit |
| worldSpeed             | 1.0x  | +10%          | 2.5x  |
| Decision window        | 1.4s  | -0.1s         | 0.6s  |
| Gap before next guy    | 1.0s  | -0.1s         | 0.3s  |

New rule unlocked: pause and show a NEW RULE card
(who + cue + gesture, e.g. Same car = DOUBLE TAP). Tap to continue.
For the next 5 encounters, the new rule appears more often.

## Scoring
- Correct: +100 x combo. Combo +1 per correct, max x5.
- Wrong or missed: no points, lose 1 sweat drop, combo resets.

## Screens
- Menu: title BRO NOD, tagline, Play, best score, How to play.
- Game HUD: score, combo, 3 sweat drops, your car icon.
- Game over: social death sequence, then score, best, rank title,
  Share, Retry.

Rank titles:
- under 1000: Certified NPC
- 1000-2999: Nod Apprentice
- 3000-5999: Brotherhood Member
- 6000-9999: Nod Sensei
- 10000+: Who leaked this?!

## Not in v1
- Cars / Highway mode (same-car flash and nod): later update.

## Tone
Deadpan and affectionate. The joke is that the rules are real.

## Tech constraints
- Phaser 4 + TypeScript + Vite (official create-game template).
- Portrait, base 720x1280, Scale.FIT, centred. Works on phones and desktop.
- 2D pseudo-3D: sprites scale up along a vanishing-point sidewalk.
- Placeholder art (shapes + text/emoji) until real sprites exist.
- All rules are data in src/data/nodRules.ts. No rule logic in scenes.
- Input lives in src/input/ and emits one NodAction type.
- No backend, accounts or analytics. High score saved locally.
- Targets, in order: PWA, itch.io, Android (Capacitor), iOS (Capacitor).
```

## Prompt 1: Scaffold and project rules

This cleans up the template, sets the folder structure and writes `CLAUDE.md`, which Claude Code reads automatically at the start of every session.

```text
This is a fresh Phaser project made with the official create-game template (Vite + TypeScript). Read package.json to confirm the Phaser version and use only that version's API. AI examples are often Phaser 3, so check node_modules/phaser/types before using any API you're unsure of. Never use Phaser 2 / Phaser CE APIs.

Read docs/GAME_SPEC.md. It is the source of truth for the game.

Tasks:
1. Remove the template's demo scenes and demo assets.
2. Set up this structure:
   - src/main.ts: game config only (portrait 720x1280, Scale.FIT, autoCenter, background colour)
   - src/scenes/: BootScene, MenuScene, GameScene, GameOverScene as working shells that can switch to each other
   - src/data/nodRules.ts: the encounter rules from the spec as a typed array
   - src/types.ts: shared types (NodAction, NodRule)
   - src/input/ and src/systems/: empty for now
3. Create CLAUDE.md in the project root with these standing rules:
   - docs/GAME_SPEC.md is the source of truth; ask me before deviating from it
   - TypeScript strict mode, no any, no ts-ignore
   - Small, named functions; keep files under ~200 lines; no giant update() loops
   - Game rules live in src/data/nodRules.ts as data, never hardcoded in scenes
   - Ask before adding any new npm dependency
   - After each task, list the files changed and explain the change in 5 bullets or fewer
4. Run the dev server and a production build, and fix any TypeScript errors.

Show me your plan first and wait for my OK before writing code.
```

## Prompt 2: Gestures and keyboard input

Swipes are the whole game, so they get built and tested on your phone before anything else.

```text
Read CLAUDE.md and docs/GAME_SPEC.md.

Build the input system in src/input/:
- nodInput.ts: a class that listens to Phaser pointer and keyboard events and emits ONE event, 'nod', with a NodAction payload (UP_NOD, DOWN_NOD, DOUBLE_NOD, BOSS_NOD).
- Mobile gestures:
  - Swipe up / swipe down: vertical movement of at least 50px within 300ms, and more vertical than horizontal
  - Double tap: two taps within 250ms, each moving less than 10px
  - Long press: hold for at least 400ms without moving more than 10px
  - A single tap fires nothing
- Desktop keys: ArrowUp or W = UP_NOD, ArrowDown or S = DOWN_NOD, D = DOUBLE_NOD, B = BOSS_NOD
- Put every threshold in one config object at the top of the file so I can tune them.
- Remove all listeners when the scene shuts down.

Add a temporary InputTestScene, reachable from a 'Test gestures' button in MenuScene, that shows the last detected action in big text so I can test on my phone.

Stop mobile browser behaviour that breaks swipes: pull-to-refresh, page scrolling, double-tap zoom, text selection and the long-press context menu (touch-action, overscroll-behavior, user-select, preventing contextmenu).

Plan first, wait for my OK.
```

## Prompt 3: PWA and testing on your phone

There are two ways to play on your phone. The quick one is `npm run dev:phone` with your phone on the same Wi-Fi, opening the Network URL it prints. You can play that way but not install it. To install the game as an app, deploy to Vercel, because PWA install needs HTTPS.

```text
Read CLAUDE.md. Make the game an installable PWA.

1. Add vite-plugin-pwa (approved new dependency).
2. Manifest: name 'Bro Nod', short_name 'Bro Nod', display 'standalone' with display_override ['fullscreen'], orientation 'portrait', theme_color and background_color matching the game background, start_url './', scope './'.
3. Generate placeholder app icons (192px, 512px, and a 512px maskable): a bold NOD on a solid colour is fine, I'll replace them later. Put them in public/icons/.
4. Service worker: precache all built game assets (JS, images, audio, fonts) so the game works offline after the first load. Use autoUpdate.
5. Vite config: base './' so the build works from any sub-folder (itch.io needs this later).
6. Add an npm script 'dev:phone' that runs the dev server on my local network (--host).
7. Add apple-touch-icon and the iOS meta tags so it installs properly from iPhone Safari too.
8. Run a production build and preview, and confirm the manifest and service worker are generated with no errors.

Then tell me, step by step, how to deploy this to Vercel for free from a GitHub repo so I can install it on my phone.
```

After deploying, open the Vercel URL on your phone. On Android Chrome tap Install app, and on iPhone Safari use Share, then Add to Home Screen.

## Prompt 4: Core game loop

This is the first playable version: you walk down the sidewalk, guys come toward you, you nod, and losing three sweat drops ends the run. All art stays as placeholder shapes.

```text
Read CLAUDE.md and docs/GAME_SPEC.md. Build the core game loop in GameScene with placeholder art only (coloured shapes plus text/emoji labels, no image files yet).

- Third-person runner view in portrait: a pseudo-3D sidewalk with a vanishing point, buildings and lamp posts on the sides. Camera sits behind and slightly above the player.
- Player: a placeholder figure fixed at bottom-centre that plays a simple walk cycle (bobbing) and never moves on screen.
- WorldScroller (src/systems/): scrolls the sidewalk, side objects and oncoming guys toward the camera. ONE worldSpeed value drives all scrolling; sprites scale up as they get closer.
- EncounterSpawner (src/systems/): spawns one guy at a time from the currently unlocked rules in nodRules.ts. He starts small at the horizon and walks toward the player.
- Each guy shows his rule's cue clearly, so the player can read who he is.
- Eye-contact zone: a band about 60% down the screen. When a guy enters it, the decision window opens; show a small shrinking timer bar.
- When the player acts, the player figure plays a quick nod for that action (up, down, double, boss). The guy nods back if correct, or stops and stares if wrong.
- judge.ts (src/systems/): a pure function judge(rule, actionOrNull) that returns 'correct', 'wrong' or 'missed'. IGNORE rules count as correct when no action happens during the window. Write unit tests for it with Vitest (approved dependency).
- LivesSystem: 3 sweat drops exactly as in the spec (lose 1 on wrong or missed, regain 1 after 10 correct in a row, max 3). ScoreSystem: score and combo (max x5). All numbers in one config object.
- HUD: score, combo and 3 sweat drop icons.
- Feedback popups: 'Respect.' on correct, the rule's wrong-answer caption on wrong, '...bro?' on missed.
- 0 sweat drops: go to GameOverScene with the final score and the caption of the guy who ended the run.
- Only stranger and friend rules for now; pace phases and difficulty come in the next step.

Plan first, wait for my OK.
```

## Prompt 5: Difficulty ramp and rule unlocks

This adds the speed-up, the phases and the late-game mixed cues from the spec.

```text
Read CLAUDE.md and docs/GAME_SPEC.md. Add pace phases, the difficulty ramp, rule unlocks and two-guy encounters.

- DifficultySystem (src/systems/): every 10 encounters, apply the spec's ramp to worldSpeed, decision window and the gap before the next guy, never going past the limits. All numbers in one config object.
- Pace phases from the spec: walk (1-19), jog (20-39), run (40+). Switch the player's animation and the oncoming guys' animation at each threshold, show a short 'JOGGING' / 'RUNNING' banner, and add the sweatband at jog.
- Rules unlock at the encounter numbers in nodRules.ts. The first time a rule unlocks in a run, pause and show a NEW RULE card (who, cue, gesture), dismissed with a tap.
- For the next 5 encounters after an unlock, that rule spawns more often so the player practises it.
- second_pass only spawns if a guy has already been nodded at this run, and it must reuse that guy's look.
- Staggered pairs (from encounter 25): sometimes spawn two guys, one a few steps behind the other. Each gets his own decision window, and the front guy is judged first.
- 'together' rule: two friends side by side count as ONE encounter. One UP_NOD is correct; a second nod during the window is wrong.
- Rush hour (encounter 50+): some guys get two cues. Resolve the correct action with the spec's priority order (phone_call, then second_pass, then the main rule). Keep the priority list in nodRules.ts as data and add Vitest tests for it.
- Extend the existing debug overlay (src/debug/, ?debug or the backtick key, works in production builds): add pace, worldSpeed, window length, gap and unlocked rules.

Plan first, wait for my OK.
```

## Prompt 6: Menu, game over and sharing

The share button is your marketing, so it goes in before the polish.

```text
Read CLAUDE.md and docs/GAME_SPEC.md. Finish the menu, the social death sequence, the revive and the score screen.

MenuScene: title BRO NOD, tagline 'Who leaked this to the ladies?', Play button, best score, and a How to play panel listing each gesture.

Social death sequence (when the last sweat drop is lost), exactly as in the spec:
1. Freeze the game on the guy who ended the run and zoom in on his staring face.
2. Play a record-scratch placeholder sound.
3. Slam a rubber-stamp graphic onto the screen: SOCIALLY DECEASED (scale-down + small shake).
4. Show his wrong-answer caption under the stamp.

Revive: before the score screen, once per run, offer 'Pretend you're on a call' with a 5-second countdown. If tapped, restore 1 sweat drop, let that guy walk past, and resume. Put this in src/systems/revive.ts with a canRevive() / doRevive() interface so I can later require a rewarded ad on mobile.

GameOverScene (score screen):
- Final score and best score. Save the best score through a small src/systems/storage.ts wrapper using localStorage inside try/catch, so I can swap in Capacitor Preferences later.
- Rank title from the spec's score thresholds.
- Retry and Menu buttons.
- Share button in src/systems/share.ts: use navigator.share with text like 'I got socially deceased at 4200 in Bro Nod. Ranked: Nod Sensei. Who leaked this to the ladies?' plus the game URL. If sharing isn't supported, copy the text to the clipboard and show 'Copied!'. Keep it swappable for the Capacitor Share plugin later.

Remove the temporary InputTestScene button from the menu in production builds.

Plan first, wait for my OK.
```

## Prompt 7: Game feel, sound, haptics and art

This step doesn't change any rules. It makes each nod feel good and sets up where your real art and sounds go.

```text
Read CLAUDE.md. Add game feel without changing any rules.

- Correct nod: the player's nod animation snaps crisply, small score pop, and the combo text grows with the combo.
- Wrong nod: short camera shake, a sweat drop visibly drips off the HUD, and the guy stops and stares for 0.5s while the world keeps scrolling.
- Speed feel: as worldSpeed rises, add subtle speed lines at the screen edges during the run phase.
- src/systems/audio.ts with named sounds: nod_correct, nod_wrong, missed, new_rule, pace_up, record_scratch, stamp, ui_tap. Use short generated placeholder sounds (Web Audio) until I add real files to public/audio/ with those names; when a file exists, load it instead.
- Audio must unlock on the first tap (iOS and Chrome block sound until then).
- Mute toggle in the HUD, remembered through storage.ts.
- src/systems/haptics.ts with light() and heavy(): on the web use navigator.vibrate when available; keep it swappable for Capacitor Haptics later.
- Sprites: if a sprite sheet exists in public/sprites/ for a character, use it; otherwise fall back to the placeholder shape. Write docs/ART_GUIDE.md listing every sheet I need to draw, with sizes and frame layouts:
  - Player (seen from behind): walk, jog and run cycles, plus up, down, double and boss nods
  - Each oncoming guy type (seen from the front): one walk cycle (played faster for jog and run), nod back, and stare
  - The SOCIALLY DECEASED stamp and the sweat drop icon

Plan first, wait for my OK.
```

## Prompt 8: itch.io build

itch.io is the free test of whether guys actually laugh and share it.

```text
Read CLAUDE.md. Prepare a web build for itch.io.

- Confirm Vite base is './' and every asset path is relative (itch serves games from a sub-folder inside an iframe).
- Add an npm script 'build:itch' that builds with the service worker disabled (it can serve stale versions inside itch's iframe) and zips the contents of dist/ into bro-nod-itch.zip, with index.html at the root of the zip, not inside a folder.
- Make sure the game fits a 720x1280 portrait iframe and works with itch's fullscreen button.
- Then tell me the exact itch.io upload settings: project kind HTML, 'This file will be played in the browser', viewport size, the mobile-friendly option and the fullscreen button.
```

## Prompt 9: Android app with Capacitor

Capacitor puts the same web build inside a real Android app. You need Android Studio installed for this step.

```text
Read CLAUDE.md. Wrap the game for Android with Capacitor. Approved dependencies: @capacitor/core, @capacitor/cli, @capacitor/android, @capacitor/haptics, @capacitor/share, @capacitor/preferences, @capacitor/status-bar, @capacitor/splash-screen.

1. Initialise Capacitor with appName 'Bro Nod' and webDir 'dist'. Ask me for the appId (format com.myname.bronod) because it can never change after publishing.
2. Add the Android platform. Lock to portrait and hide the status bar for fullscreen play.
3. Add an isNativeApp() helper. In native builds: don't register the PWA service worker, and switch haptics.ts to Capacitor Haptics, share.ts to Capacitor Share and storage.ts to Capacitor Preferences. Web builds keep their current behaviour.
4. App icon and splash screen from my icon files (ask before adding @capacitor/assets).
5. Add npm scripts 'android:sync' (build + cap sync) and 'android:open'.
6. Walk me through, step by step: running it on my own Android phone over USB from Android Studio; creating an upload keystore and where to back it up; and building a signed release .aab for the Play Console.
```

**Play Console work that can't be vibe coded**

- [ ] Create a Play Console developer account ($25 one-time) and verify your identity.
- [ ] Back up the upload keystore and its passwords somewhere safe. Losing them means painful key recovery.
- [ ] Upload the .aab to Internal testing first and install it on your own phone.
- [ ] Run a closed test with at least 12 testers opted in for 14 days in a row before you can apply for production.
- [ ] Host a privacy policy page (it can say the game collects no data) and fill in the Data safety form.
- [ ] Complete the content rating questionnaire.
- [ ] Store listing: 512px icon, 1024x500 feature graphic, phone screenshots and a short description that sells the joke.

## Prompt 10: iOS app with Capacitor

Only run this on a Mac with Xcode. Without one, your options are borrowing a Mac, renting a cloud Mac, or using a build service with Mac machines such as Codemagic or Ionic Appflow. You also need the Apple Developer Program (about $99/year) to put it on TestFlight and the App Store.

```text
Read CLAUDE.md. Add the iOS platform with Capacitor.

1. Add iOS with Capacitor. Set portrait-only and hide the status bar.
2. Respect safe areas: the HUD must not sit under the notch, Dynamic Island or home indicator.
3. Confirm haptics, share and preferences work on iOS through the existing native wrappers.
4. Confirm audio unlocks on the first tap in MenuScene.
5. Add npm scripts 'ios:sync' and 'ios:open'.
6. Walk me through running it on my iPhone from Xcode, then archiving and uploading the build to App Store Connect for TestFlight.
```

Without a Mac, the PWA from Prompt 3 is your iPhone version for now. Friends on iPhone can add it to their home screen from Safari.

## Fix-it prompts

Use these whenever something breaks or you want to understand the code. Fill in the square brackets.

**A bug**

```text
Bug: I [what I did], and [what happened]. I expected [what should happen]. Device: [phone model + browser, or desktop browser].
Don't guess. Add temporary logs to find the actual cause, tell me the cause, then fix only that. Don't change anything unrelated, and remove the logs after.
```

**It worked before your last change**

```text
This worked before your last change and now it doesn't: [what broke]. Check git diff against the last commit, find the line that broke it, and fix only that.
```

**Swipes feel wrong on my phone**

```text
On my phone, [swipes get missed / double taps fire as swipes / long press is too slow]. Check the thresholds and which pointer events the detection uses. Suggest new threshold values and explain why. Don't change anything outside src/input/.
```

**Add a new rule (new joke)**

```text
Add a new rule to src/data/nodRules.ts: who = [who], cue = [placeholder cue], correct action = [action], wrong-answer caption = [caption], unlocks at encounter [n]. Change only the data, the placeholder visual and docs/GAME_SPEC.md. Update the tests if needed.
```

**Explain the code to me**

```text
Explain [file or folder] to me as a frontend developer who is new to Phaser: what runs when, what each function does, and how it connects to the rest of the game. No code changes.
```

**Build errors**

```text
Run the production build and the tests. Fix every TypeScript error and failing test without using any, ts-ignore or deleting tests.
```
