import { Events, Input, Scenes, type Scene } from 'phaser';
import type { NodAction, NodDirection } from '../types';
import { BossButton } from './bossButton';
import { GestureTracker, type GestureConfig, type GestureEvent } from './gestureTracker';
import { keyEvents, type BossKeyMode } from './keyActions';

/** Every input threshold in one place. Distances are game pixels (720-wide canvas), times are ms. */
export const INPUT_CONFIG: GestureConfig = {
    swipeMinDistance: 50,
    swipeMaxDuration: 300,
    tapMaxMovement: 20,
    tapMaxDuration: 300,
    doubleTapMaxGap: 300,
    bossTapWindow: 700,
};

const NOD_EVENT = 'nod';
const NOD_START_EVENT = 'nodStart';
const STRAY_BOSS_EVENT = 'strayBoss';
const BOSS_HOLD_EVENT = 'bossHold';

/** The final action, and when its nod started (performance.now() ms). */
export type NodListener = (action: NodAction, startedAt: number) => void;
/** A nod has started; its final action may follow later (a swipe down waits for BOSS). */
export type NodStartListener = (direction: NodDirection, time: number) => void;
/** BOSS was tapped (or B pressed) while boss input is off. Not a nod. */
export type StrayBossListener = (time: number) => void;
/** A BOSS tap started waiting for a swipe down (true), or has resolved (false). */
export type BossHoldListener = (held: boolean) => void;
/** Screen area whose touches nod input ignores. */
export interface PointerArea {
    contains(x: number, y: number): boolean;
}

/**
 * Listens to a scene's pointer and keyboard input and emits 'nodStart', 'nod' and 'strayBoss'.
 * Owns the BOSS button. Starts with the button hidden and boss input off (swipe down is instant).
 * Cleans itself up when the scene shuts down.
 */
export class NodInput {
    private readonly emitter = new Events.EventEmitter();
    private readonly tracker = new GestureTracker(INPUT_CONFIG);
    private readonly bossButton: BossButton;
    private readonly handledKeyEvents = new WeakSet<KeyboardEvent>();
    private readonly ignoredAreas: PointerArea[] = [];

    constructor(private readonly scene: Scene) {
        this.bossButton = new BossButton(scene);
        this.bossButton.setVisible(false);
        this.addListeners();
        scene.events.once(Scenes.Events.SHUTDOWN, this.destroy, this);
    }

    onNod(listener: NodListener): void {
        this.emitter.on(NOD_EVENT, listener);
    }

    offNod(listener: NodListener): void {
        this.emitter.off(NOD_EVENT, listener);
    }

    onNodStart(listener: NodStartListener): void {
        this.emitter.on(NOD_START_EVENT, listener);
    }

    offNodStart(listener: NodStartListener): void {
        this.emitter.off(NOD_START_EVENT, listener);
    }

    onStrayBoss(listener: StrayBossListener): void {
        this.emitter.on(STRAY_BOSS_EVENT, listener);
    }

    offStrayBoss(listener: StrayBossListener): void {
        this.emitter.off(STRAY_BOSS_EVENT, listener);
    }

    onBossHold(listener: BossHoldListener): void {
        this.emitter.on(BOSS_HOLD_EVENT, listener);
    }

    /** On only while the open decision window contains a boss-type guy; off when it closes. */
    setBossEnabled(enabled: boolean): void {
        this.tracker.setBossEnabled(enabled);
    }

    /** Show from the boss NEW RULE card onwards. A hidden button's area is ordinary swipe space. */
    setBossButtonVisible(visible: boolean): void {
        this.bossButton.setVisible(visible);
    }

    setBossHeartbeat(on: boolean): void {
        this.bossButton.setHeartbeat(on);
    }

    isBossEnabled(): boolean {
        return this.tracker.isBossEnabled();
    }

    /** A touch that starts in this area (e.g. the debug panel) is never a swipe or tap. */
    ignorePointersIn(area: PointerArea): void {
        this.ignoredAreas.push(area);
    }

    destroy(): void {
        this.removeListeners();
        this.scene.events.off(Scenes.Events.SHUTDOWN, this.destroy, this);
        this.emitter.removeAllListeners();
        this.tracker.reset();
        this.bossButton.destroy();
    }

    private addListeners(): void {
        const input = this.scene.input;
        input.on(Input.Events.POINTER_DOWN, this.handlePointerDown, this);
        input.on(Input.Events.POINTER_MOVE, this.handlePointerMove, this);
        input.on(Input.Events.POINTER_UP, this.handlePointerUp, this);
        input.on(Input.Events.POINTER_UP_OUTSIDE, this.handlePointerUp, this);
        input.keyboard?.on(Input.Keyboard.Events.ANY_KEY_DOWN, this.handleKeyDown, this);
        this.scene.events.on(Scenes.Events.UPDATE, this.handleUpdate, this);
    }

    private removeListeners(): void {
        const input = this.scene.input;
        input.off(Input.Events.POINTER_DOWN, this.handlePointerDown, this);
        input.off(Input.Events.POINTER_MOVE, this.handlePointerMove, this);
        input.off(Input.Events.POINTER_UP, this.handlePointerUp, this);
        input.off(Input.Events.POINTER_UP_OUTSIDE, this.handlePointerUp, this);
        input.keyboard?.off(Input.Keyboard.Events.ANY_KEY_DOWN, this.handleKeyDown, this);
        this.scene.events.off(Scenes.Events.UPDATE, this.handleUpdate, this);
    }

    private handlePointerDown(pointer: Input.Pointer): void {
        if (this.ignoredAreas.some((area) => area.contains(pointer.x, pointer.y))) return;
        const now = performance.now();
        // A touch that starts on the BOSS button never reaches the swipe / tap tracker.
        if (this.bossButton.contains(pointer.x, pointer.y)) {
            this.bossButton.showPress();
            this.emitAll(this.tracker.bossTap(now));
            return;
        }
        this.emitAll(this.tracker.down(pointer.id, pointer.x, pointer.y, now));
    }

    private handlePointerMove(pointer: Input.Pointer): void {
        this.emitAll(this.tracker.move(pointer.id, pointer.x, pointer.y, performance.now()));
    }

    private handlePointerUp(pointer: Input.Pointer): void {
        this.emitAll(this.tracker.up(pointer.id, pointer.x, pointer.y, performance.now()));
    }

    private handleUpdate(): void {
        this.emitAll(this.tracker.update(performance.now()));
    }

    private handleKeyDown(event: KeyboardEvent): void {
        // Workaround for Phaser 4.2.1 (also 4.0.0): KeyboardManager re-dispatches its whole
        // per-frame key queue on every new key event (keydown or keyup), so one keydown can
        // reach this handler several times when keys land in the same frame (e.g. releasing W
        // while pressing S). Measured: 3 presses in one frame gave 23 nods without this.
        // Handle each event once. Re-test before removing after a Phaser upgrade.
        if (this.handledKeyEvents.has(event)) return;
        this.handledKeyEvents.add(event);
        if (event.repeat) return; // holding a key gives one nod
        const now = performance.now();
        this.emitAll(this.tracker.update(now)); // settle a waiting swipe down first
        this.emitAll(keyEvents(event.code, now, this.bossKeyMode()));
    }

    /** The B key mirrors the button: a boss nod while boss input is on, else a stray tap if the button shows. */
    private bossKeyMode(): BossKeyMode {
        if (this.tracker.isBossEnabled()) return 'nod';
        return this.bossButton.isVisible() ? 'stray' : 'none';
    }

    private emitAll(events: readonly GestureEvent[]): void {
        for (const event of events) {
            if (event.kind === 'start') this.emitter.emit(NOD_START_EVENT, event.direction, event.time);
            else if (event.kind === 'nod') this.emitter.emit(NOD_EVENT, event.action, event.startedAt);
            else if (event.kind === 'strayBoss') this.emitter.emit(STRAY_BOSS_EVENT, event.time);
            else this.emitter.emit(BOSS_HOLD_EVENT, event.kind === 'bossHeld');
        }
    }
}
