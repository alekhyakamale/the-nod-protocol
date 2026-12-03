import type { Scene } from 'phaser';
import type { NodInput } from '../input/nodInput';
import { GestureHint, showBanner } from '../objects/GestureHint';
import type { Guy } from '../objects/Guy';
import { NewRuleCard } from '../objects/NewRuleCard';
import type { Player } from '../objects/Player';
import { difficultyAt } from '../systems/difficulty';
import type { EncounterGroup } from '../systems/encounterSpawner';
import { TutorialTracker } from '../systems/tutorial';
import { bossUnlockedBefore } from '../systems/unlocks';
import type { WorldScroller } from '../systems/worldScroller';
import type { HintKind, NodRule, Pace } from '../types';

const PACE_BANNERS: Readonly<Partial<Record<Pace, string>>> = { jog: 'JOGGING', run: 'RUNNING' };

/**
 * The run's progression on screen: difficulty and pace per encounter (with banners), NEW RULE
 * cards, the BOSS button, boss input, and tutorial hints at the eye-contact moment.
 */
export class RunProgress {
    readonly card: NewRuleCard;
    private readonly hints: GestureHint;
    private readonly tutorial = new TutorialTracker();
    private readonly hintOf = new WeakMap<Guy, HintKind>();
    private pace: Pace;
    private bossOn = false;

    constructor(
        private readonly scene: Scene,
        private readonly scroller: WorldScroller,
        private readonly player: Player,
        private readonly input: NodInput,
        firstEncounter: number,
    ) {
        this.card = new NewRuleCard(scene, player.shirt);
        this.hints = new GestureHint(scene);
        const start = difficultyAt(firstEncounter);
        this.pace = start.pace;
        scroller.setTargetSpeed(start.worldSpeed, true);
        scroller.pace = start.pace;
        player.setPace(start.pace);
        input.setBossButtonVisible(bossUnlockedBefore(firstEncounter));
    }

    get currentPace(): Pace {
        return this.pace;
    }

    get bossWaiting(): boolean {
        return this.bossOn;
    }

    /** A new encounter is on the sidewalk: apply its difficulty and pace, count tutorial appearances. */
    onSpawned(group: EncounterGroup, guys: readonly Guy[]): void {
        const difficulty = difficultyAt(group.number);
        this.scroller.setTargetSpeed(difficulty.worldSpeed);
        if (difficulty.pace !== this.pace) this.changePace(difficulty.pace);
        guys.forEach((guy) => {
            const hint = this.tutorial.recordAppearance(guy.rule);
            if (hint) this.hintOf.set(guy, hint);
        });
        if (guys.some((guy) => this.hintOf.get(guy) === 'boss')) this.input.setBossHeartbeat(true);
    }

    /** Eye contact: show the gesture hints for any hinted guys in the group. */
    onWindowOpened(guys: readonly Guy[]): void {
        const kinds = guys.map((guy) => this.hintOf.get(guy)).filter((kind): kind is HintKind => kind !== undefined);
        if (kinds.length > 0) this.hints.show(kinds);
        guys.filter((guy) => this.hintOf.has(guy) && guy.rule.hintsOutfit).forEach((guy) => this.hints.linkOutfits(guy.chest(), this.player.chest()));
    }

    onWindowClosed(guys: readonly Guy[]): void {
        this.hints.clear();
        if (guys.some((guy) => this.hintOf.get(guy) === 'boss')) this.input.setBossHeartbeat(false);
    }

    /** Show each card in turn (the boss card reveals the BOSS button), then resume play. */
    showCards(cards: readonly NodRule[], resume: () => void): void {
        this.player.setPaused(true);
        const [first, ...rest] = cards;
        if (!first) {
            this.player.setPaused(false);
            resume();
            return;
        }
        if (first.id === 'boss') this.input.setBossButtonVisible(true);
        this.card.show(first, () => this.showCards(rest, resume));
    }

    /** Boss input on only while a boss guy's window is open. */
    syncBoss(waiting: boolean): void {
        if (waiting === this.bossOn) return;
        this.bossOn = waiting;
        this.input.setBossEnabled(waiting);
    }

    private changePace(pace: Pace): void {
        this.pace = pace;
        this.scroller.pace = pace;
        this.player.setPace(pace);
        const banner = PACE_BANNERS[pace];
        if (banner) showBanner(this.scene, banner);
    }
}
