import { Events, Input, Scenes, type Scene } from 'phaser';
import type { NodAction } from '../types';
import { GestureTracker, type GestureConfig } from './gestureTracker';

/** Every input threshold in one place. Distances are game pixels (720-wide canvas), times are ms. */
export const INPUT_CONFIG: GestureConfig = {
    swipeMinDistance: 50,
    swipeMaxDuration: 300,
    tapMaxMovement: 20,
    doubleTapMaxGap: 300,
    longPressDuration: 400,
};

/** Desktop keys, by KeyboardEvent.code. */
const KEY_ACTIONS: Readonly<Record<string, NodAction>> = {
    ArrowUp: 'UP_NOD',
    KeyW: 'UP_NOD',
    ArrowDown: 'DOWN_NOD',
    KeyS: 'DOWN_NOD',
    KeyD: 'DOUBLE_NOD',
    KeyB: 'BOSS_NOD',
};

const NOD_EVENT = 'nod';

export type NodListener = (action: NodAction) => void;

/**
 * Listens to a scene's pointer and keyboard input and emits a single 'nod' event
 * with a NodAction. Cleans itself up when the scene shuts down.
 */
export class NodInput {
    private readonly emitter = new Events.EventEmitter();
    private readonly tracker = new GestureTracker(INPUT_CONFIG);
    private readonly handledKeyEvents = new WeakSet<KeyboardEvent>();

    constructor(private readonly scene: Scene) {
        this.addListeners();
        scene.events.once(Scenes.Events.SHUTDOWN, this.destroy, this);
    }

    onNod(listener: NodListener): void {
        this.emitter.on(NOD_EVENT, listener);
    }

    offNod(listener: NodListener): void {
        this.emitter.off(NOD_EVENT, listener);
    }

    destroy(): void {
        this.removeListeners();
        this.scene.events.off(Scenes.Events.SHUTDOWN, this.destroy, this);
        this.emitter.removeAllListeners();
        this.tracker.reset();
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
        this.tracker.down(pointer.id, pointer.x, pointer.y, performance.now());
    }

    private handlePointerMove(pointer: Input.Pointer): void {
        this.emit(this.tracker.move(pointer.id, pointer.x, pointer.y, performance.now()));
    }

    private handlePointerUp(pointer: Input.Pointer): void {
        this.emit(this.tracker.up(pointer.id, pointer.x, pointer.y, performance.now()));
    }

    private handleUpdate(): void {
        this.emit(this.tracker.update(performance.now()));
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
        this.emit(KEY_ACTIONS[event.code] ?? null);
    }

    private emit(action: NodAction | null): void {
        if (action) this.emitter.emit(NOD_EVENT, action);
    }
}
