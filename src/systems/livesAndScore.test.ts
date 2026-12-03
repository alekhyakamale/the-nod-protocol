import { describe, expect, it } from 'vitest';
import { LivesSystem } from './livesSystem';
import { ScoreSystem } from './scoreSystem';

describe('ScoreSystem', () => {
    it('scores 100 x current combo, then raises the combo, capped at x5', () => {
        const score = new ScoreSystem();
        const points = [1, 2, 3, 4, 5, 6].map(() => score.addCorrect());
        expect(points).toEqual([100, 200, 300, 400, 500, 500]);
        expect(score.score).toBe(2000);
        expect(score.combo).toBe(5);
    });

    it('breaking the combo goes back to x1', () => {
        const score = new ScoreSystem();
        score.addCorrect();
        score.addCorrect();
        score.breakCombo();
        expect(score.addCorrect()).toBe(100);
    });
});

describe('LivesSystem', () => {
    it('starts with 3 and dies at 0', () => {
        const lives = new LivesSystem();
        expect(lives.lives).toBe(3);
        lives.loseOne(1);
        lives.loseOne(2);
        expect(lives.isDead).toBe(false);
        lives.loseOne(3);
        expect(lives.isDead).toBe(true);
        lives.loseOne(4);
        expect(lives.lives).toBe(0);
    });

    it('one encounter costs at most 2 drops, so a group never takes you from 3 to 0', () => {
        const lives = new LivesSystem();
        expect([lives.loseOne(7), lives.loseOne(7), lives.loseOne(7)]).toEqual([true, true, false]);
        expect(lives.lives).toBe(1);
        expect(lives.isDead).toBe(false);
        expect(lives.loseOne(8)).toBe(true);
        expect(lives.isDead).toBe(true);
    });

    it('a capped loss still resets the streak', () => {
        const lives = new LivesSystem();
        lives.loseOne(1);
        lives.loseOne(1);
        Array.from({ length: 9 }, () => lives.recordCorrect());
        lives.loseOne(1);
        expect(lives.recordCorrect()).toBe(false);
    });

    it('wins back a drop after 10 correct in a row, never above 3', () => {
        const lives = new LivesSystem();
        lives.loseOne(1);
        const regained = Array.from({ length: 10 }, () => lives.recordCorrect());
        expect(regained.filter(Boolean)).toHaveLength(1);
        expect(regained[9]).toBe(true);
        expect(lives.lives).toBe(3);
        Array.from({ length: 10 }, () => lives.recordCorrect());
        expect(lives.lives).toBe(3);
    });

    it('a loss resets the streak', () => {
        const lives = new LivesSystem();
        lives.loseOne(1);
        Array.from({ length: 9 }, () => lives.recordCorrect());
        lives.loseOne(1);
        expect(lives.recordCorrect()).toBe(false);
        expect(lives.lives).toBe(1);
    });

    it('with a floor of 1 (no-death practice) drops never go below 1 and he never dies', () => {
        const lives = new LivesSystem();
        lives.floor = 1;
        for (let encounter = 1; encounter <= 10; encounter += 1) expect(lives.loseOne(encounter)).toBe(true);
        expect(lives.lives).toBe(1);
        expect(lives.isDead).toBe(false);
    });
});
