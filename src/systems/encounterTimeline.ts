interface Waiting {
    id: number;
    gapBeforeMs: number;
    plannedCloseAt: number;
}

/**
 * Keeps decision windows apart, so only one is ever open. Times are game-clock ms.
 * - Spawn planning: a group spawns when, at the current speed, it would reach its opening depth
 *   no earlier than (planned close of the group before it) + its gap.
 * - Opening gate (safety net): a group's window opens only after the previous group's window has
 *   opened and closed, plus the gap. If speed rose on the way, it opens a little late instead.
 * Pure: no Phaser, so it can be simulated in tests.
 */
export class EncounterTimeline {
    private plannedClose = -Infinity;
    private lastClose = -Infinity;
    private readonly waiting: Waiting[] = [];

    /** True when the next group (travelMs from its opening depth, gapBeforeMs after the last) should spawn now. */
    spawnDue(now: number, travelMs: number, gapBeforeMs: number): boolean {
        return now + travelMs >= this.plannedClose + gapBeforeMs;
    }

    spawned(id: number, now: number, travelMs: number, windowMs: number, gapBeforeMs: number): void {
        const opensAt = Math.max(now + travelMs, this.plannedClose + gapBeforeMs);
        this.plannedClose = opensAt + windowMs;
        this.waiting.push({ id, gapBeforeMs, plannedCloseAt: this.plannedClose });
    }

    /** Whether this group (which has reached its opening depth) may open its window now. */
    canOpen(id: number, now: number): boolean {
        const next = this.waiting[0];
        return next !== undefined && next.id === id && now >= this.lastClose + next.gapBeforeMs;
    }

    /** Its window opened now and closes at closesAt. A late close pushes later plans back. */
    opened(id: number, closesAt: number): void {
        const entry = this.waiting.shift();
        if (!entry || entry.id !== id) throw new Error(`Window ${id} opened out of order`);
        this.lastClose = closesAt;
        const lateBy = closesAt - entry.plannedCloseAt;
        if (lateBy <= 0) return;
        this.plannedClose += lateBy;
        this.waiting.forEach((w) => (w.plannedCloseAt += lateBy));
    }

    /** True while some spawned group's window has not opened yet. */
    get hasWaiting(): boolean {
        return this.waiting.length > 0;
    }
}
