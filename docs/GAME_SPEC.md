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
- Each oncoming guy shows a visual cue (outfit, plus an icon) that tells
  you which rule applies to him.
- Cue bubbles: every icon cue (the friend's green !, the boss's shield,
  the phone) shows in a bubble above his head, sized so
  it never draws smaller on screen than a readable minimum from 45% down
  onward (further away it shrinks with him). A rush-hour guy on a call
  shows two bubbles side by side: his own cue and the phone.
- The phone guy also holds his arm raised to his ear, phone in hand. He
  keeps a grey shirt close to a stranger's on purpose: looking like a
  stranger is the trap.
- Same fit: the player's shirt colour is picked at random at the start
  of each run from a palette of clearly distinct colours (yellow, red,
  purple, pink; in config with the confusable pairs). A same_fit guy
  wears exactly the player's shirt; that outfit is his whole cue (no
  bubble). No other guy ever wears the player's colour or one easy to
  confuse with it; only a palette colour that no other guy's shirt
  matches or is confusable with can be picked. A second_pass guy who
  copies a same_fit guy's look wears the player's colour too, the same
  way a second_pass friend still shows his ! (looking like that rule
  is the trap). In rush hour a same_fit guy can also be on a call: he
  stays dressed like the player and the phone wins.
- The DECISION WINDOW opens as late as possible, between 60% and 45%
  down the screen, so the window closes at depth 1.5 (just before the
  group reaches the player). Act before it closes. Longer windows
  (bigger groups) and faster speeds open it higher up.
- A window is cut only when even opening at 45% doesn't leave enough
  walking time for the full window: then it is shortened to what opening
  at 45% allows (closing at depth 1.5, never below the group's fair
  minimum). The debug overlay marks such a window SHORTENED.
- A window that opened late because it waited for its slot (speed rose
  while its group was on the way) is not cut for that. It must still
  close before the group reaches the player: by depth 1.3 at the latest
  (again never below the group's fair minimum).
- Fair minimum: 0.35s per required action (minSecondsPerAction), never
  below 0.4s. A trio needing three nods gets at least 1.05s. No window
  is ever cut below it, and every planned window is at least that long.
- The spawner never creates a group whose fair minimum wouldn't fit even
  opening at 45% down at its speed: a trio becomes a pair, a pair a
  single (guys dropped from the end, the rest re-centred). On the spec
  ramp this never triggers (at 2.5x the longest window is about 1.5s).
- Cuts smaller than one frame are ignored (not cut, not flagged). At a
  steady speed a window can open a few frames late and close a hair
  below depth 1.5.
- The opening band is invisible in normal play (shown only in the debug
  overlay). The window is signalled by EYE CONTACT, on the guy himself:
  - his eyes snap to look at the player,
  - a soft highlight ring appears under his feet,
  - the timer bar appears above him,
  - the 'eye_contact' sound plays (short and soft).
  In a group, every guy in the shared window makes eye contact; the
  timer bar sits above the front guy.
- When the window closes, the ring and timer bar disappear and his eyes
  go back to neutral. Exception: a guy hit by a wrong nod keeps staring
  at the player until he has walked past.
- The player character performs the nod (visible from behind), and the
  guy reacts: nods back if correct, stops and stares if wrong.
- Each nod looks like what it is. Only the head moves (it also squashes
  a little, as a tipped head looks shorter); timings and amplitudes are
  in GAME_CONFIG.nods:
  - Player UP_NOD: a quick chin-up flick, the head tips back and up,
    holds briefly, returns. DOWN_NOD: a slower, respectful dip forward
    and down, holds, returns. DOUBLE_NOD: two quick dips. BOSS_NOD: the
    dip, plus a 'Boss.' speech bubble above the player when it resolves.
  - Guys' nods back (data in nodRules.ts, nodBack): friend (and a
    'together' group) an up-nod with a grin; stranger a small, polite
    down-nod with a neutral face; same_fit a double nod with a knowing
    look (smirk, one brow up); boss a down-nod with a small two-finger
    salute at his brow. IGNORE guys (phone call, second pass) don't nod;
    they just walk past.
  - Wrong answers are unchanged: he stops and stares.
- Correct = respect points + combo. Wrong or missed = lose a sweat drop.

## Lives: 3 sweat drops
- Start each run with 3 sweat drops.
- Wrong nod or missed window: lose 1 drop, combo resets.
- Each guy costs at most 1 drop: a guy hit by a wrong action is not
  also counted as missed when the window closes.
- No take-backs: once a guy is wrong, he stays wrong and keeps staring.
  A later action can't cover him. It covers another uncovered guy who
  needs that action; otherwise it shows as wrong, with no points and no
  extra drop (it still resets the combo and the streak).
- 2-drop cap: one encounter (a single guy or a whole group) costs at
  most 2 drops in total, however many wrong or missed guys it has, so
  a group can never take you from 3 drops to 0. A wrong or missed past
  the cap still resets the combo and the streak.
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
| Action     | Mobile                                   | Desktop       |
| UP_NOD     | swipe up                                 | ArrowUp / W   |
| DOWN_NOD   | swipe down                               | ArrowDown / S |
| DOUBLE_NOD | double tap                               | D             |
| BOSS_NOD   | swipe down and tap BOSS, in either order, within 700ms | B |
| IGNORE     | do nothing                               | do nothing    |
A single tap does nothing. A long press does nothing. A BOSS tap with
no swipe down within 700ms (either side) makes no boss nod: it is a
'strayBoss' (see below).

BOSS button: on screen, bottom-right corner, within thumb reach. A touch
that starts on it never counts as a swipe or a tap of a double tap.

BOSS button visibility:
- Hidden until the boss rule unlocks (encounter 20). It first appears
  together with the boss NEW RULE card and stays visible for the rest
  of the run.

Boss input (setBossEnabled), separate from visibility:
- Default OFF: a swipe down resolves to DOWN_NOD instantly.
- The game turns it ON only while the open decision window needs it
  (a window whose group contains a boss-type guy), and OFF again when
  that window closes. Before the boss rule unlocks it is never on.
- While it is on, either order works: swipe down then BOSS, or BOSS
  then swipe down, within 700ms of each other (bossTapWindow in
  INPUT_CONFIG). A BOSS tap first starts a pending boss action: a swipe
  down within 700ms makes BOSS_NOD (started at the BOSS tap). If none
  comes, or another gesture (swipe up, double tap) comes first, it
  becomes a 'strayBoss' at the time of the tap. A second BOSS tap while
  one is pending changes nothing.
- Turning it off affects only new input: a swipe down or a BOSS tap
  already waiting keeps its 700ms and can still make BOSS_NOD.
- A BOSS tap while boss input is off (and no swipe down is waiting)
  emits 'strayBoss' at once, not a nod.
- A 'strayBoss' inside a decision window counts as a wrong answer, with
  the caption "He's not the boss, bro." (or, if the wrong lands on the
  boss himself, his own caption "Respect the boss."); outside a window
  it is ignored.
- The B key does the same as a full boss gesture: BOSS_NOD while boss
  input is on, 'strayBoss' while it is off and the BOSS button is
  visible, nothing while the button is hidden.

## Input timing
- A swipe emits nodStart (UP or DOWN only) the instant it is detected,
  so the player's nod animation starts straight away.
- UP_NOD and DOUBLE_NOD resolve immediately. So does DOWN_NOD while
  boss input is off.
- While boss input is on (a boss window is open), a swipe down resolves 700ms later: BOSS_NOD
  if BOSS was tapped in that time, otherwise DOWN_NOD. A swipe down
  that completes a pending BOSS tap resolves to BOSS_NOD at once.
- The judge uses the resolved action, and counts it if its nodStart
  (for a BOSS-first boss nod, the BOSS tap) happened inside the
  decision window. If the window closes while a swipe down or a BOSS
  tap is still waiting, the judge waits for it to resolve before
  calling the encounter missed (settleMaxMs 800ms, longer than the
  700ms boss window, even if boss input has been turned off in the
  meantime).
- Decision windows run on the game clock, which only advances while
  the game is running: if the app is backgrounded or the browser
  stalls, the window pauses with the world instead of expiring unseen.

## Tutorial hints
- Hints appear at the eye-contact moment, when that guy's decision
  window opens (not when he spawns).
- The first 3 times each rule appears in a run, show a gesture hint: a
  big translucent arrow animating up or down, a double-tap pulse, or
  arrow-down then a pulse on the BOSS button. IGNORE rules (phone_call,
  second_pass) get a "let him pass" hint: a crossed-out nod icon. A
  group shows one hint per hinted guy. A guy's hint follows the rule that
  decides his action (a rush-hour friend on a call gets "let him pass").
- A hinted same_fit guy also gets a brief highlight linking his shirt
  to the player's: rings around both shirts joined by a line, flashing
  twice then fading, so the player learns to compare outfits.
- During those tutorial encounters the BOSS button does a heartbeat
  pulse when a boss guy is on screen. After that it stays still, so the
  player has to read the cue.
- Hints never show again in that run after the tutorial encounters.

## Encounter rules (data lives in src/data/nodRules.ts)
| id          | Who                           | Placeholder cue             | Correct    | Wrong-answer caption                | Unlocks at |
| stranger    | Random guy                    | grey shirt                  | DOWN_NOD   | Bro, you don't know him.            | 1  |
| friend      | Guy you know                  | waves, green ! bubble above head | UP_NOD     | He's your boy. Why so formal?       | 1  |
| same_fit    | Guy wearing the same fit as you | dressed exactly like you (same shirt colour) | DOUBLE_NOD | Same fit. That's family. | 10 |
| boss        | Security guard / delivery guy | uniform + cap               | BOSS_NOD   | Respect the boss.                   | 20 |
| phone_call  | Guy on a phone call           | phone at ear                | IGNORE     | He's on a call, bro.                | 30 |
| together    | Two friends walking together  | side by side, one ! above   | 1 to N UP_NODs | They're together. One nod.      | 35 |
| second_pass | A guy you already nodded at   | same look as an earlier guy | IGNORE     | You already nodded. Now it's weird. | 40 |
Generic missed caption: ...bro? (several guys missed in one group: ...bros?)

Captions: one caption per encounter. The first mistake decides it: if
several guys are wrong, the first wrong guy's caption; if several are
missed (and none was wrong), '...bros?' once. With no mistake,
'Respect.' shows once. A mistake caption may replace that encounter's
'Respect.'; nothing replaces a mistake caption.
'together' is not a separate guy type: it is how any all-friend group
of 2+ is judged, from the start (see Groups). Its row only sets the
encounter of its pro-tip card and its caption.

## Groups
- Guys can walk side by side in groups of 2 or 3, any mix of types. A
  group has ONE shared decision window.
- Guys walk straight at the player, centred on him: a single guy in
  the centre lane, a pair either side of it, a trio left / centre /
  right. Passing (below) gets them past.
- The group's required actions are a multiset: one action per guy who
  needs a nod (friend + stranger + boss = {UP_NOD, DOWN_NOD, BOSS_NOD}).
  The player performs them in ANY order during the window.
- Each resolved action is matched to an uncovered guy who needs that
  action, and that guy nods back immediately.
- An action no uncovered guy needs is WRONG: lose 1 sweat drop, and the
  nearest guy stares (the first uncovered guy who hasn't cost a drop
  yet). A BOSS tap with no boss in the group ('strayBoss') is wrong the
  same way, including the shoulder-bump if it lands on the centre guy.
  A wrong guy stays wrong (no take-backs, see Lives).
- Each guy still uncovered when the window closes is MISSED: lose 1
  sweat drop each.
- IGNORE guys (phone_call, second_pass) need no action.
- Exception, the 'together' rule: in a group where every guy is a
  friend (group size N), anywhere from 1 to N UP_NODs is correct:
  either one nod for the whole group or one each. More than N UP_NODs:
  each extra one is wrong. Any non-UP action in an all-friends group is
  wrong. It applies only to groups of 2 or more: a single friend needs
  exactly one UP_NOD, and a second one is wrong.
- The together rule applies to every all-friend group from the start,
  not only after its NEW RULE card: one UP_NOD each is always correct
  anyway, so nobody is punished for not knowing the shortcut. Its card
  at encounter 35 is a pro tip: "All friends? One nod covers the whole
  group." For the 5 encounters after it, a group of 2+ is all friends
  more often.
- IGNORE guys: correctly letting one pass is a correct read. When the
  window closes he scores 100 x combo, raises the combo and counts
  toward the 10-in-a-row streak. He can't be missed. Nodding at him is
  wrong only when no one else in the group needs that nod (the normal
  WRONG rule). If the window had any wrong action, he does not count
  as let pass (no points for him), since the wrong nod may have been
  at him.
- A nod while no decision window is open plays the player's animation
  and nothing else: no penalty, no points.
- Required judgeGroup test cases for a 3-friend group:
  - 1 UP_NOD: pass (all 3 covered)
  - 2 UP_NODs: pass
  - 3 UP_NODs: pass
  - 4 UP_NODs: one wrong
  - UP_NOD + DOWN_NOD: the DOWN_NOD is wrong
  - no input: all 3 missed
- Window length = base window + extra time per required action
  (extraWindowPerAction = 0.3s).
- Group size is a difficulty lever: singles at first, pairs from
  encounter 25, trios from encounter 45. maxGroupSize lives in the
  difficulty config so 4+ is possible later.
- Only one decision window is ever open at a time, across all groups
  and staggered guys.
- An action counts if its nodStart happened inside the window, even if
  it resolves just after.
- Passing: after a group's decision window closes, the group parts
  around the player. Outer guys drift outward; a guy in the centre lane
  sidesteps left or right (random). Guys keep scaling up as they pass
  beside the player and exit off the bottom edges of the screen.
  Depth-sort by distance so guys closer than the player draw in front of
  the player sprite.
- Passing has depth (all amounts in `GAME_CONFIG.passing`):
  - Every guy has a soft ground shadow under his feet that scales with him.
  - All motion goes through the same perspective projection as the walk-in,
    so a guy crosses the screen faster the nearer he is.
  - Once parted, he keeps curving outward and leans a few degrees toward
    the side he's stepping to.
  - While passing, his body (never his head) narrows to about 85%, as if
    he's turning a shoulder to squeeze past. A three-quarter 'pass' pose
    replaces this automatically once that art exists.
  - Once level with the player he moves three times as fast, so he's off
    the screen within about a quarter of a second.
- Nod peaks: each nod names a peak head frame (`head_down` or `chin_up`).
  When a pose lists that head art in the manifest, it's swapped in at the
  peak and back on the way down. Until then the movement-only nod is used.
- Wrong-nod bonus: if the centre guy was hit by a wrong nod, he doesn't
  sidestep; he shoulder-bumps the player on the way past (small screen
  shake). Pure feedback, no extra penalty.

## Staggered guys
- STAGGERED (from encounter 25): two guys, one a few steps behind the
  other. Each has his own decision window; answer the front guy first.
  Each counts as its own encounter. The back guy's window opens a short
  gap (0.3s) after the front guy's closes, so windows never overlap.
- Spacing: the next encounter spawns so that, at the current speed, its
  window opens no earlier than the previous window's close + the gap.
  If speed rises on the way, its window waits for that moment instead.
  Only one decision window is ever open.
- No side-by-side lanes with separate inputs: a side-by-side group
  shares one window (see Groups).

## Late game: mixed cues (encounter 50+, RUSH HOUR)
Some guys show two cues at once. Priority decides the answer:
1. phone_call beats everything (never nod at a guy on a call)
2. second_pass beats everything else
3. otherwise the guy's main rule applies
Example: a security guard on a call = IGNORE.
In v1 the second cue is always the phone: anyone on a call = IGNORE.
The priority list lives in nodRules.ts as data. Other combinations
(e.g. a second_pass boss) are a possible later addition.

## second_pass
- Every guy has a random identity apart from his rule cue (skin tone,
  hair, glasses or facial hair), so you can recognise him.
- A second_pass guy copies the complete look (rule cue included) of one
  of the last 5 guys you nodded at correctly. He only spawns once
  someone has been nodded at this run.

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

A step happens at encounters 10, 20, 30... (level = floor(n / 10)).
worldSpeed eases to its new value over about 1s.

Group size (maxGroupSize, in the difficulty config): 1 at first, 2 from
encounter 25, 3 from encounter 45. A group's window is the decision
window above plus 0.3s per required action (see Groups).

New rule unlocked: pause and show a NEW RULE card
(who + cue + gesture, e.g. Same fit = DOUBLE TAP, Boss = SWIPE DOWN
+ BOSS). Tap to continue. The boss card also reveals the BOSS button.
The 'together' card (encounter 35) is a pro tip rather than a new
rule: "All friends? One nod covers the whole group."
For the next 5 encounters, the new rule appears more often.
The rules there from encounter 1 (stranger, friend) get no card; the
tutorial hints teach them. A card never interrupts an open window: its
encounter waits until no window is open, then play pauses (world and
game clock) until the card is tapped away. A phase banner due at the
same encounter shows after the card.

## Scoring
- Correct: +100 x current combo, then combo +1 (combo starts at x1,
  max x5). So: +100, +200, +300, +400, then +500 each.
- Each covered guy and each IGNORE guy let pass is one correct.
- Wrong or missed: no points, lose 1 sweat drop, combo resets to x1.
- The 10-in-a-row regain uses its own streak counter (the combo caps
  at x5); a wrong or missed resets the streak too.

## Screens
- Menu: title BRO NOD, tagline, Play, best score, How to play.
- Game HUD: score, combo, 3 sweat drops, BOSS button
  (bottom-right, only once the boss rule has unlocked).
- Game over: social death sequence, then score, best, rank title,
  Share, Retry.

Rank titles:
- under 1000: Certified NPC
- 1000-2999: Nod Apprentice
- 3000-5999: Brotherhood Member
- 6000-9999: Nod Sensei
- 10000+: Who leaked this?!

## Debug overlay
- On with ?debug in the URL, in production builds too (for testing on
  a phone). The backtick ( ` ) or 0 key toggles it on desktop.
- Shows the window-opening band (60% to 45% down) and the close depth,
  the encounter number, pace, worldSpeed, the last window's length
  (marked SHORTENED if it was cut), group size and maxGroupSize,
  boss-waiting on/off and the unlocked rules.
- A 'start at encounter N' control with touch buttons (- / + in steps
  of 5, and RESTART RUN). Runs start at N while the overlay is on, with
  that encounter's difficulty; rules unlocked before N need no card.
  A run started past a pace threshold starts at that pace with no
  phase banner.
- Touches on its panel never count as nods.
- A − / + button collapses the panel to one line (encounter number and
  the tally), so it doesn't cover the game during play.
- A running tally for the run: correct reads, wrong and missed.
- No-death practice (a 'No death: on/off' touch button): only when the
  page was opened with ?debug. The backtick / 0 key can show the
  overlay without it, but then the button is not there and no-death
  can never be on. While on, mistakes behave exactly as usual (caption,
  stare, sound, combo and streak reset, the drop dims), but sweat drops
  never go below 1: at 1 drop the last drop dims and comes back, and
  social death never happens. It can be switched mid-run. A run that
  had it on at any point is a practice run: it never saves the best
  score or Respect (GameOverData.practice; saving arrives in Prompt 6),
  and its game over screen says "Practice run: not saved".

## Art (sprites)
- Raw sheets live in `art/raw/` (green screen). `npm run art`
  (scripts/processArt.ts, using sharp) keys out the green, crops the
  watermark, finds each pose, splits it into head and body at the neck,
  and writes `public/sprites/` plus `manifest.json`. Only the head moves
  for nods.
- The neck split invents no pixels. The cut sits just under the chin (from
  behind: on the collar), so the whole visible neck stays on the body. The
  head also covers the top of the real neck (about 3% of the figure's
  height), and is always drawn over the body, so at rest head over body is
  exactly the original pose. The script checks this for every pose and
  fails if any differs. Each pose's real neck overlap and neck width go in
  the manifest.
- Nods never scale a head. A nod is a small offset plus a small turn around
  the pivot where the chin meets the neck. Every nod is clamped
  (`GAME_CONFIG.nods.limits`) so it never lifts or turns far enough to open
  a gap, and a test checks every nod against every pose it plays in.
- Shirt colour: magenta shirt pixels are recoloured in the script, one
  PNG per shirt colour, keeping their lightness. The player comes in his
  four palette colours; guy1 in every guy shirt colour except navy.
- Player: two frames per pace (walk, jog, run), swapped every half step.
  Jog B is jog A mirrored. The sweatband and arm swing are placeholder-only.
- guy1 plays every guy role except the boss (navy, still a placeholder)
  and second_pass (still a placeholder): walk A/B alternate; a friend
  waves; a phone guy uses phone walk A plus the bob. He nods back in the
  nod pose (a friend keeps waving) and stares in the stare pose.
- Sprites can't snap their eyes, so for sprite guys eye contact is the
  ring, timer bar and sound.
- Anything missing (manifest, pose or colour) falls back to the
  placeholder. Cue bubbles, BOSS button, hints and HUD stay code-drawn.
- The skyline image stands on the horizon, screen-wide, behind the side
  buildings. Its top third fades into the sky colour, so it has no hard edge.

## Not in v1
- Cars / Highway mode (same-car flash and nod): later update. All
  car-themed content (car keys, your car icon) is reserved for it.
- A setting to turn tutorial hints off: later update.

## Tone
Deadpan and affectionate. The joke is that the rules are real.

## Tech constraints
- Phaser 4 + TypeScript + Vite (official create-game template).
- Portrait, base 720x1280, Scale.FIT, centred. Works on phones and desktop.
- 2D pseudo-3D: sprites scale up along a vanishing-point sidewalk.
- Sprite art where it exists (see Art), placeholder shapes elsewhere.
- All rules are data in src/data/nodRules.ts. No rule logic in scenes.
- Input lives in src/input/ and emits one NodAction type.
- No backend, accounts or analytics. High score saved locally.
- Targets, in order: PWA, itch.io, Android (Capacitor), iOS (Capacitor).
