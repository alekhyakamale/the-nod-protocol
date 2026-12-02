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
