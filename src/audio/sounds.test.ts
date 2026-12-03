import { describe, expect, it } from 'vitest';
import { SOUNDS, toneSchedule } from './sounds';

describe('named sounds', () => {
    it('has a soft, short eye_contact placeholder', () => {
        const spec = SOUNDS.eye_contact;
        expect(spec.gain).toBeLessThanOrEqual(0.15);
        expect(spec.notes.length * spec.noteMs).toBeLessThanOrEqual(200);
    });

    it('schedules notes back to back', () => {
        const notes = toneSchedule({ notes: [440, 660], noteMs: 50, gain: 0.1, wave: 'sine' });
        expect(notes).toEqual([
            { frequency: 440, start: 0, duration: 0.05 },
            { frequency: 660, start: 0.05, duration: 0.05 },
        ]);
    });
});
