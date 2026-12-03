import { Scene } from 'phaser';
import { GAME_CONFIG } from '../data/gameConfig';
import { MISSED_CAPTION } from '../data/nodRules';
import { DebugOverlay } from '../debug/DebugOverlay';
import { debugState } from '../debug/debugSettings';
import { NodInput } from '../input/nodInput';
import { showFeedback, type FeedbackKind } from '../objects/feedback';
import type { Guy } from '../objects/Guy';
import { Hud } from '../objects/Hud';
import { Player } from '../objects/Player';
import type { WindowOutcome } from '../systems/decisionWindow';
import { EncounterDirector } from '../systems/encounterDirector';
import { LivesSystem } from '../systems/livesSystem';
import { ScoreSystem } from '../systems/scoreSystem';
import { WorldScroller } from '../systems/worldScroller';
import type { NodAction, NodDirection, NodRule } from '../types';
import type { GameOverData } from './GameOverScene';
import { GAME_WIDTH, SceneKeys } from './sceneKeys';

/** Longest frame step we simulate, so a backgrounded tab doesn't teleport the guys. */
const MAX_STEP_SECONDS = 0.1;
const FALLBACK_POPUP = { x: GAME_WIDTH / 2, y: 640 };

/**
 * The sidewalk runner. Wires input, the world, encounters, lives, score and the HUD together;
 * the rules themselves live in the systems and in nodRules.ts.
 * Boss input stays off (NodInput's default) and the BOSS button hidden until the boss rule unlocks.
 */
export class GameScene extends Scene {
    private scroller!: WorldScroller;
    private director!: EncounterDirector;
    private player!: Player;
    private hud!: Hud;
    private lives!: LivesSystem;
    private score!: ScoreSystem;
    private debug!: DebugOverlay;
    private over = false;

    constructor() {
        super(SceneKeys.Game);
    }

    create(): void {
        this.over = false;
        this.lives = new LivesSystem();
        this.score = new ScoreSystem();
        this.scroller = new WorldScroller(this);
        this.player = new Player(this);
        this.hud = new Hud(this);
        const firstEncounter = debugState.enabled ? debugState.startEncounter : 1;
        this.director = new EncounterDirector(this, this.scroller, (o, rule, guy) => this.applyOutcome(o, rule, guy), firstEncounter);
        this.debug = new DebugOverlay(this, () => this.scene.restart());
        this.listenForNods().ignorePointersIn(this.debug);
        this.refreshHud();
    }

    update(_time: number, deltaMs: number): void {
        const step = Math.min(deltaMs / 1000, MAX_STEP_SECONDS);
        this.director.removePassed(this.scroller.update(step));
        this.director.update(step, performance.now());
        this.debug.update(this.director.encounterCount);
    }

    private listenForNods(): NodInput {
        const input = new NodInput(this);
        input.onNodStart((direction) => this.handleNodStart(direction));
        input.onNod((action, startedAt) => this.handleNod(action, startedAt));
        return input;
    }

    /** The nod animation starts at once; judging waits for the resolved action. */
    private handleNodStart(direction: NodDirection): void {
        this.player.playNodStart(direction);
        this.director.handleNodStart();
    }

    private handleNod(action: NodAction, startedAt: number): void {
        if (action === 'DOUBLE_NOD') this.player.playDoubleNod();
        this.director.handleNod(action, startedAt);
    }

    private applyOutcome(outcome: WindowOutcome, rule: NodRule, guy: Guy | null): void {
        if (this.over) return;
        if (outcome.kind === 'correct') this.scoreCorrect(guy);
        else if (outcome.kind === 'wrong') this.loseDrop(rule.wrongCaption, 'wrong', guy);
        else this.loseDrop(MISSED_CAPTION, 'missed', guy);
        this.refreshHud();
    }

    private scoreCorrect(guy: Guy | null): void {
        this.score.addCorrect();
        this.lives.recordCorrect();
        guy?.nodBack();
        this.popup(guy, GAME_CONFIG.feedback.correctCaption, 'correct');
        this.hud.pulseCombo();
    }

    private loseDrop(caption: string, kind: FeedbackKind, guy: Guy | null): void {
        this.score.breakCombo();
        this.lives.loseOne();
        guy?.stare(kind === 'wrong');
        this.popup(guy, caption, kind);
        if (this.lives.isDead) this.endRun(caption);
    }

    private popup(guy: Guy | null, text: string, kind: FeedbackKind): void {
        const at = guy?.headTop() ?? FALLBACK_POPUP;
        showFeedback(this, at.x, at.y - 40, text, kind);
    }

    private refreshHud(): void {
        this.hud.update(this.score.score, this.score.combo, this.lives.lives);
    }

    /** Freeze on the guy who ended it, then show the game over screen. */
    private endRun(caption: string): void {
        this.over = true;
        this.director.stop();
        this.scroller.worldSpeed = 0;
        this.player.stopWalking();
        const data: GameOverData = { score: this.score.score, caption };
        this.time.delayedCall(GAME_CONFIG.feedback.gameOverDelayMs, () => this.scene.start(SceneKeys.GameOver, data));
    }
}
