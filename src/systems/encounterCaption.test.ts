import { describe, expect, it } from 'vitest';
import { ruleById } from '../data/nodRules';
import type { NodRuleId } from '../types';
import { EncounterCaption } from './encounterCaption';

const rules = (...ids: NodRuleId[]) => (guy: number) => ruleById(ids[guy] ?? 'stranger');
const wrong = (guy: number, stray = false) => ({ kind: 'wrong' as const, guy, costsDrop: true, stray });

describe('EncounterCaption: one caption per encounter', () => {
    it('several missed guys show "...bros?" once; one shows "...bro?"', () => {
        const ruleOf = rules('stranger', 'friend', 'stranger');
        const trio = new EncounterCaption().pick([0, 1, 2].map((guy) => ({ kind: 'missed' as const, guy })), ruleOf);
        expect(trio).toMatchObject({ text: '...bros?', kind: 'missed', guy: 1 });
        expect(new EncounterCaption().pick([{ kind: 'missed', guy: 2 }], ruleOf)?.text).toBe('...bro?');
    });

    it('several wrong guys: only the first wrong guy\'s caption shows', () => {
        const caption = new EncounterCaption();
        const ruleOf = rules('friend', 'stranger');
        expect(caption.pick([wrong(0)], ruleOf)?.text).toBe("He's your boy. Why so formal?");
        expect(caption.pick([wrong(1)], ruleOf)).toBeNull();
        expect(caption.pick([{ kind: 'missed', guy: 1 }], ruleOf)).toBeNull();
    });

    it('"Respect." shows once; a later mistake may replace it', () => {
        const caption = new EncounterCaption();
        const ruleOf = rules('friend', 'stranger');
        expect(caption.pick([{ kind: 'correct', guy: 0 }], ruleOf)).toMatchObject({ text: 'Respect.', mistake: false });
        expect(caption.pick([{ kind: 'correct', guy: 1 }], ruleOf)).toBeNull();
        expect(caption.pick([{ kind: 'missed', guy: 1 }], ruleOf)).toMatchObject({ text: '...bro?', mistake: true });
    });

    it('a stray BOSS tap shows the stray caption, or the boss\'s own caption if it lands on the boss', () => {
        expect(new EncounterCaption().pick([wrong(0, true)], rules('friend'))?.text).toBe("He's not the boss, bro.");
        expect(new EncounterCaption().pick([wrong(0, true)], rules('boss'))?.text).toBe('Respect the boss.');
    });
});
