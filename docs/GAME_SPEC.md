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
- When he reaches the EYE-CONTACT ZONE (~60% down the screen), the
  DECISION WINDOW opens. Act before it closes.
- The zone itself is invisible in normal play (shown only in the debug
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
| Action     | Mobile                                   | Desktop       |
| UP_NOD     | swipe up                                 | ArrowUp / W   |
| DOWN_NOD   | swipe down                               | ArrowDown / S |
| DOUBLE_NOD | double tap                               | D             |
| BOSS_NOD   | swipe down, then tap BOSS within 400ms   | B             |
| IGNORE     | do nothing                               | do nothing    |
A single tap does nothing. A long press does nothing. Tapping BOSS
without a swipe down first (or more than 400ms after it) does nothing.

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
- Turning it off affects only new swipes: a swipe down already waiting
  keeps its 400ms, and a BOSS tap in that time still makes BOSS_NOD.
- A BOSS tap while boss input is off (and no swipe down is waiting)
  emits 'strayBoss', not a nod. If a decision window is open, the game
  counts it as a wrong answer with the caption "He's not the boss,
  bro."; otherwise it is ignored.
- The B key does the same as a full boss gesture: BOSS_NOD while boss
  input is on, 'strayBoss' while it is off and the BOSS button is
  visible, nothing while the button is hidden.

## Input timing
- A swipe emits nodStart (UP or DOWN only) the instant it is detected,
  so the player's nod animation starts straight away.
- UP_NOD and DOUBLE_NOD resolve immediately. So does DOWN_NOD while
  boss input is off.
- While boss input is on (a boss window is open), a swipe down resolves 400ms later: BOSS_NOD
  if BOSS was tapped in that time, otherwise DOWN_NOD.
- The judge uses the resolved action, and counts it if its nodStart
  happened inside the decision window. If the window closes while a
  swipe down is still waiting, the judge waits for it to resolve
  before calling the encounter missed. (It resolves within 400ms,
  even if boss input has been turned off in the meantime.)
- Decision windows run on the game clock, which only advances while
  the game is running: if the app is backgrounded or the browser
  stalls, the window pauses with the world instead of expiring unseen.

## Tutorial hints
- Hints appear at the eye-contact moment, when that guy's decision
  window opens (not when he spawns).
- The first 3 times each rule appears in a run, show a gesture hint: a
  big translucent arrow animating up or down, a double-tap pulse, or
  arrow-down then a pulse on the BOSS button.
- During those tutorial encounters the BOSS button does a heartbeat
  pulse when a boss guy is on screen. After that it stays still, so the
  player has to read the cue.
- Hints never show again in that run after the tutorial encounters.

## Encounter rules (data lives in src/data/nodRules.ts)
| id          | Who                           | Placeholder cue             | Correct    | Wrong-answer caption                | Unlocks at |
| stranger    | Random guy                    | grey shirt                  | DOWN_NOD   | Bro, you don't know him.            | 1  |
| friend      | Guy you know                  | waves, green ! above head   | UP_NOD     | He's your boy. Why so formal?       | 1  |
| same_car    | Guy with your car model       | car key icon matching yours | DOUBLE_NOD | Same model. That's family.          | 10 |
| boss        | Security guard / delivery guy | uniform + cap               | BOSS_NOD   | Respect the boss.                   | 20 |
| phone_call  | Guy on a phone call           | phone at ear                | IGNORE     | He's on a call, bro.                | 30 |
| together    | Two friends walking together  | side by side, one ! above   | 1 to N UP_NODs | They're together. One nod.      | 35 |
| second_pass | A guy you already nodded at   | same look as an earlier guy | IGNORE     | You already nodded. Now it's weird. | 40 |
Generic missed caption: ...bro?
'together' is not a separate guy type: it is how any all-friend group
of 2+ is judged, from the start (see Groups). Its row only sets the
encounter of its pro-tip card and its caption.

## Groups
- Guys can walk side by side in groups of 2 or 3, any mix of types. A
  group has ONE shared decision window.
- The group's required actions are a multiset: one action per guy who
  needs a nod (friend + stranger + boss = {UP_NOD, DOWN_NOD, BOSS_NOD}).
  The player performs them in ANY order during the window.
- Each resolved action is matched to an uncovered guy who needs that
  action, and that guy nods back immediately.
- An action no uncovered guy needs is WRONG: lose 1 sweat drop, and the
  nearest guy stares.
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
  group."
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
  sidesteps left or right (random) with a shoulder-turn. Guys keep
  scaling up as they pass beside the player and exit off the bottom
  edges of the screen. Depth-sort by distance so guys closer than the
  player draw in front of the player sprite.
- Wrong-nod bonus: if the centre guy was hit by a wrong nod, he doesn't
  sidestep; he shoulder-bumps the player on the way past (small screen
  shake). Pure feedback, no extra penalty.

## Staggered guys
- STAGGERED (from encounter 25): two guys, one a few steps behind the
  other. Each has his own decision window; answer the front guy first.
- No side-by-side lanes with separate inputs: a side-by-side group
  shares one window (see Groups).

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

Group size (maxGroupSize, in the difficulty config): 1 at first, 2 from
encounter 25, 3 from encounter 45. A group's window is the decision
window above plus 0.3s per required action (see Groups).

New rule unlocked: pause and show a NEW RULE card
(who + cue + gesture, e.g. Same car = DOUBLE TAP, Boss = SWIPE DOWN
+ BOSS). Tap to continue. The boss card also reveals the BOSS button.
The 'together' card (encounter 35) is a pro tip rather than a new
rule: "All friends? One nod covers the whole group."
For the next 5 encounters, the new rule appears more often.

## Scoring
- Correct: +100 x current combo, then combo +1 (combo starts at x1,
  max x5). So: +100, +200, +300, +400, then +500 each.
- Each covered guy and each IGNORE guy let pass is one correct.
- Wrong or missed: no points, lose 1 sweat drop, combo resets to x1.
- The 10-in-a-row regain uses its own streak counter (the combo caps
  at x5); a wrong or missed resets the streak too.

## Screens
- Menu: title BRO NOD, tagline, Play, best score, How to play.
- Game HUD: score, combo, 3 sweat drops, your car icon, BOSS button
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
  a phone). The backtick key ( ` ) toggles it on desktop.
- Shows the eye-contact zone band, the encounter number, and a 'start
  at encounter N' control with touch buttons (- / + in steps of 5, and
  RESTART RUN). Runs start at N while the overlay is on.
- Touches on its panel never count as nods.

## Not in v1
- Cars / Highway mode (same-car flash and nod): later update.
- A setting to turn tutorial hints off: later update.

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
