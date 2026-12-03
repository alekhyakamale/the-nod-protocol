import { Scene } from 'phaser';
import { DebugOverlay } from '../debug/DebugOverlay';
import { debugState, noDeathActive, type RunTally } from '../debug/debugSettings';
import { GAME_CONFIG } from '../data/gameConfig';
import { NodInput } from '../input/nodInput';
import { CaptionPopups, showFeedback } from '../objects/feedback';
import type { Guy } from '../objects/Guy';
import { Hud } from '../objects/Hud';
import { Player } from '../objects/Player';
import type { WindowOutcome } from '../systems/decisionWindow';
import { difficultyAt } from '../systems/difficulty';
import type { PickedCaption } from '../systems/encounterCaption';
import { EncounterDirector } from '../systems/encounterDirector';
import { LivesSystem } from '../systems/livesSystem';
import { pickPlayerShirt } from '../systems/outfits';
import { ScoreSystem } from '../systems/scoreSystem';
import { availableRules } from '../systems/unlocks';
import { WorldScroller } from '../systems/worldScroller';
import type { NodAction, NodDirection } from '../types';
import type { GameOverData } from './GameOverScene';
import { RunProgress } from './runProgress';
import { GAME_WIDTH, SceneKeys } from './sceneKeys';

/** Longest frame step we simulate, so a backgrounded tab doesn't teleport the guys. */
const MAX_STEP_SECONDS = 0.1;
const FALLBACK_POPUP = { x: GAME_WIDTH / 2, y: 640 };

/**
 * The sidewalk runner. Wires input, the world, encounters, progression, lives, score and the HUD
 * together; the rules themselves live in the systems and in nodRules.ts.
 */
export class GameScene extends Scene {
    private scroller!: WorldScroller;
    private director!: EncounterDirector;
    private progress!: RunProgress;
    private player!: Player;
    private hud!: Hud;
    private lives!: LivesSystem;
    private score!: ScoreSystem;
    private debug!: DebugOverlay;
    private captions!: CaptionPopups;
    private over = false;
    /** Correct reads, wrong and missed this run (debug overlay). */
    private tally: RunTally = { correct: 0, wrong: 0, missed: 0 };
    /** No-death practice was on at some point: never saves best score or Respect. */
    private practice = false;

    constructor() {
        super(SceneKeys.Game);
    }

    create(): void {
        this.over = false;
        this.tally = { correct: 0, wrong: 0, missed: 0 };
        this.practice = false;
        this.lives = new LivesSystem();
        this.score = new ScoreSystem();
        this.captions = new CaptionPopups();
        this.scroller = new WorldScroller(this);
        this.player = new Player(this, pickPlayerShirt(Math.random));
        this.hud = new Hud(this);
        const firstEncounter = debugState.enabled ? debugState.startEncounter : 1;
        this.debug = new DebugOverlay(this, () => this.scene.restart());
        const input = this.listenForNods();
        this.progress = new RunProgress(this, this.scroller, this.player, input, firstEncounter);
        input.ignorePointersIn(this.debug);
        input.ignorePointersIn(this.progress.card);
        this.director = new EncounterDirector(this, this.scroller, this.directorEvents(), firstEncounter, this.player.shirt);
        this.refreshHud();
    }

    update(_time: number, deltaMs: number): void {
        this.syncPractice();
        if (this.director.isPaused) return; // a NEW RULE card is up: the world and the game clock wait
        const step = Math.min(deltaMs / 1000, MAX_STEP_SECONDS);
        this.director.removePassed(this.scroller.update(step));
        this.director.update(step, performance.now());
        this.progress.syncBoss(this.director.bossWaiting);
        this.updateDebug();
    }

    private directorEvents(): ConstructorParameters<typeof EncounterDirector>[2] {
        return {
            caption: (caption, guy, encounter) => this.showCaption(caption, guy, encounter),
            outcome: (outcome, guy, encounter) => this.applyOutcome(outcome, guy, encounter),
            spawned: (group, guys) => this.progress.onSpawned(group, guys),
            windowOpened: (guys) => this.progress.onWindowOpened(guys),
            windowClosed: (guys) => this.progress.onWindowClosed(guys),
            cardsDue: (cards, resume) => this.progress.showCards(cards, resume),
            bump: (guy) => this.shoulderBump(guy),
        };
    }

    private listenForNods(): NodInput {
        const input = new NodInput(this);
        input.onNodStart((direction) => this.handleNodStart(direction));
        input.onNod((action, startedAt) => this.handleNod(action, startedAt));
        input.onStrayBoss((time) => this.director.handleStrayBoss(time));
        input.onBossHold((held) => (held ? this.director.handleNodStart() : this.director.handleBossReleased()));
        return input;
    }

    /** The nod animation starts at once; judging waits for the resolved action. */
    private handleNodStart(direction: NodDirection): void {
        if (this.director.isPaused) return;
        this.player.playNodStart(direction);
        this.director.handleNodStart();
    }

    private handleNod(action: NodAction, startedAt: number): void {
        if (this.director.isPaused) return;
        if (action === 'DOUBLE_NOD') this.player.playDoubleNod();
        if (action === 'BOSS_NOD') this.player.sayBoss();
        this.director.handleNod(action, startedAt);
    }

    private applyOutcome(outcome: WindowOutcome, guy: Guy | null, encounter: number): void {
        if (this.over) return;
        this.tally[outcome.kind] += 1;
        if (outcome.kind === 'correct') this.scoreCorrect(guy);
        else this.penalize(outcome, guy, encounter);
        this.refreshHud();
    }

    private scoreCorrect(guy: Guy | null): void {
        this.score.addCorrect();
        this.lives.recordCorrect();
        guy?.nodBack();
        this.hud.pulseCombo();
    }

    /** Wrong or missed: combo and streak reset; a drop is lost unless the guy or the encounter is capped. */
    private penalize(outcome: WindowOutcome, guy: Guy | null, encounter: number): void {
        this.score.breakCombo();
        if (outcome.kind === 'wrong' && !outcome.costsDrop) this.lives.breakStreak();
        else this.loseDrop(encounter);
        guy?.stare(outcome.kind === 'wrong');
        if (this.lives.isDead) this.endRun(this.captions.lastMistake);
    }

    /** In no-death practice a drop the floor keeps still flashes as if lost. */
    private loseDrop(encounter: number): void {
        const before = this.lives.lives;
        if (this.lives.loseOne(encounter) && this.lives.lives === before) this.hud.flashKeptDrop(before);
    }

    /** No death (debug only) can be switched mid-run; a run that ever used it is a practice run. */
    private syncPractice(): void {
        const noDeath = noDeathActive();
        this.lives.floor = noDeath ? 1 : 0;
        this.practice ||= noDeath;
    }

    /** The encounter's one caption; a mistake caption replaces its 'Respect.'. */
    private showCaption(caption: PickedCaption, guy: Guy | null, encounter: number): void {
        if (this.over) return;
        const at = guy?.headTop() ?? FALLBACK_POPUP;
        this.captions.show(encounter, caption, () => showFeedback(this, at.x, at.y - 40, caption.text, caption.kind));
    }

    /** A centre guy hit by a wrong nod shoulder-bumps the player on his way past. */
    private shoulderBump(guy: Guy): void {
        this.cameras.main.shake(140, 0.006);
        this.player.stagger(guy.laneX < 0 ? 1 : -1);
    }

    private refreshHud(): void {
        this.hud.update(this.score.score, this.score.combo, this.lives.lives);
    }

    private updateDebug(): void {
        const info = this.director.debugInfo;
        this.debug.update({
            ...info,
            pace: this.progress.currentPace,
            worldSpeed: this.scroller.worldSpeed,
            maxGroupSize: difficultyAt(Math.max(1, info.encounter)).maxGroupSize,
            bossWaiting: this.progress.bossWaiting,
            unlocked: availableRules(Math.max(1, info.encounter)).map((rule) => rule.id),
            tally: this.tally,
        });
    }

    /** Freeze on the guy who ended it, then show the game over screen. */
    private endRun(caption: string): void {
        this.over = true;
        this.director.stop();
        this.scroller.halt();
        this.player.stopWalking();
        const data: GameOverData = { score: this.score.score, caption, practice: this.practice };
        this.time.delayedCall(GAME_CONFIG.feedback.gameOverDelayMs, () => this.scene.start(SceneKeys.GameOver, data));
    }
}
