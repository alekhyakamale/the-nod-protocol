/**
 * Named game sounds. Placeholders are synthesised with Web Audio (no files, no dependency);
 * real audio files can replace a ToneSpec later without changing any playSound() caller.
 */
export type SoundName = 'eye_contact';

export interface ToneSpec {
    /** Frequencies in Hz, played one after another. */
    notes: readonly number[];
    noteMs: number;
    /** Peak volume, 0..1. Keep placeholders quiet. */
    gain: number;
    wave: OscillatorType;
}

export const SOUNDS: Readonly<Record<SoundName, ToneSpec>> = {
    /** Short, soft two-note blip when a decision window opens. */
    eye_contact: { notes: [660, 880], noteMs: 60, gain: 0.08, wave: 'sine' },
};

export interface ScheduledNote {
    frequency: number;
    /** Seconds after the sound starts. */
    start: number;
    duration: number;
}

/** When each note of a tone plays. Pure, so it can be tested. */
export function toneSchedule(spec: ToneSpec): ScheduledNote[] {
    const duration = spec.noteMs / 1000;
    return spec.notes.map((frequency, i) => ({ frequency, start: i * duration, duration }));
}

let context: AudioContext | null = null;

/**
 * Browsers (mobile above all) only allow audio after a user gesture: the first pointer or key
 * press creates and resumes the AudioContext. Sounds before that are skipped silently.
 */
export function installAudioUnlock(): void {
    const unlock = (): void => {
        if (typeof AudioContext === 'undefined') return;
        context ??= new AudioContext();
        void context.resume();
    };
    window.addEventListener('pointerdown', unlock, { capture: true });
    window.addEventListener('keydown', unlock, { capture: true });
}

export function playSound(name: SoundName): void {
    if (!context || context.state !== 'running') return;
    const spec = SOUNDS[name];
    const now = context.currentTime;
    for (const note of toneSchedule(spec)) playNote(context, spec, note, now);
}

function playNote(ctx: AudioContext, spec: ToneSpec, note: ScheduledNote, now: number): void {
    const start = now + note.start;
    const end = start + note.duration;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = spec.wave;
    osc.frequency.setValueAtTime(note.frequency, start);
    // Quick fade in and out so the blip doesn't click.
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(spec.gain, start + 0.01);
    amp.gain.linearRampToValueAtTime(0, end);
    osc.connect(amp).connect(ctx.destination);
    osc.start(start);
    osc.stop(end + 0.02);
}
