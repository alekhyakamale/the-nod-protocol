import type { GameObjects, Scene } from 'phaser';
import { SKYLINE_KEY } from '../art/spriteManifest';
import { GAME_CONFIG } from '../data/gameConfig';
import type { Guy } from '../objects/Guy';
import { GAME_HEIGHT, GAME_WIDTH } from '../scenes/sceneKeys';
import type { Pace } from '../types';
import { depthForZ, exitSpeedAt } from './passing';
import { project } from './projection';

const VIEW = GAME_CONFIG.view;
const WORLD = GAME_CONFIG.world;
const SCENERY_FAR_Z = 14;
const PAVING_EVERY = 0.5;
const BUILDING = { x: 0.95, period: 1.8, length: 1.4, colors: [0x2e2e4a, 0x3b3355, 0x283a4a, 0x40304a] };
const LAMP = { x: 0.8, every: 2.2, height: 1.15 };

type Graphics = GameObjects.Graphics;

/** Deterministic 0..1 noise so building i always looks the same. */
function noise(i: number): number {
    const n = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return n - Math.floor(n);
}

/**
 * Scrolls the sidewalk, side scenery and oncoming guys toward the camera.
 * ONE value, worldSpeed, drives all of it; everything is projected toward one vanishing point.
 */
export class WorldScroller {
    worldSpeed = 1;
    /** Guys' walk cycle (the pace phase). Their speed comes from worldSpeed alone. */
    pace: Pace = 'walk';
    private targetSpeed = 1;
    private easeRate = 0;
    private distance = 0;
    private readonly scenery: Graphics;
    private readonly guys = new Set<Guy>();

    constructor(scene: Scene) {
        drawGround(scene.add.graphics().setDepth(0));
        addSkyline(scene);
        this.scenery = scene.add.graphics().setDepth(1);
    }

    addGuy(guy: Guy): void {
        this.guys.add(guy);
        this.placeGuy(guy);
    }

    /** Ease worldSpeed to a new level over speedEaseSeconds (or jump there at once). */
    setTargetSpeed(speed: number, immediate = false): void {
        this.targetSpeed = speed;
        this.easeRate = Math.abs(speed - this.worldSpeed) / WORLD.speedEaseSeconds;
        if (immediate) this.worldSpeed = speed;
    }

    /** Freeze everything (game over). */
    halt(): void {
        this.setTargetSpeed(0, true);
    }

    /** Moves the world. Returns guys that went behind the camera; the caller destroys them. */
    update(deltaSeconds: number): Guy[] {
        this.easeSpeed(deltaSeconds);
        const step = deltaSeconds * this.worldSpeed;
        this.distance += step * WORLD.scrollUnitsPerSecond;
        this.drawScenery();
        return this.moveGuys(step);
    }

    private moveGuys(step: number): Guy[] {
        const passed: Guy[] = [];
        for (const guy of this.guys) {
            const walk = guy.isWalking ? WORLD.guyWalkUnitsPerSecond : 0;
            guy.z -= step * (WORLD.scrollUnitsPerSecond + walk) * exitSpeedAt(guy.z);
            if (guy.z < VIEW.nearZ) {
                this.guys.delete(guy);
                passed.push(guy);
            } else {
                this.placeGuy(guy);
            }
        }
        return passed;
    }

    /** Linear ease toward targetSpeed, reaching it speedEaseSeconds after it was set. */
    private easeSpeed(deltaSeconds: number): void {
        const diff = this.targetSpeed - this.worldSpeed;
        this.worldSpeed += Math.sign(diff) * Math.min(Math.abs(diff), this.easeRate * deltaSeconds);
    }

    /** Depth-sorted by distance: guys nearer than the player (z < 1) draw in front of him. */
    private placeGuy(guy: Guy): void {
        guy.updateLane();
        const point = project(guy.laneX, guy.z);
        const fadeIn = Math.min(1, Math.max(0, (VIEW.farZ - guy.z) / 0.8));
        guy.place(point.x, point.y, point.scale, depthForZ(guy.z), fadeIn, this.pace);
    }

    private drawScenery(): void {
        const g = this.scenery.clear();
        this.drawPaving(g);
        this.drawBuildings(g);
        this.drawLamps(g);
    }

    private drawPaving(g: Graphics): void {
        g.lineStyle(3, 0x3a3a4c, 1);
        const phase = this.distance % PAVING_EVERY;
        for (let z = VIEW.nearZ + PAVING_EVERY - phase; z < SCENERY_FAR_Z; z += PAVING_EVERY) {
            const left = project(-VIEW.sidewalkHalfWidth, z);
            const right = project(VIEW.sidewalkHalfWidth, z);
            g.lineBetween(left.x, left.y, right.x, right.y);
        }
    }

    /** Building blocks on both sides, drawn far to near so nearer ones cover farther ones. */
    private drawBuildings(g: Graphics): void {
        const first = Math.floor((this.distance + VIEW.nearZ) / BUILDING.period) - 1;
        const last = Math.ceil((this.distance + SCENERY_FAR_Z) / BUILDING.period);
        for (let i = last; i >= first; i -= 1) {
            const z1 = i * BUILDING.period - this.distance;
            const z2 = z1 + BUILDING.length;
            if (z2 <= VIEW.nearZ) continue;
            const height = 1.2 + noise(i) * 1.6;
            const color = BUILDING.colors[Math.floor(noise(i + 99) * BUILDING.colors.length)] ?? 0x2e2e4a;
            for (const side of [-1, 1]) drawBlock(g, side, Math.max(z1, VIEW.nearZ), z2, height, color, z1 >= VIEW.nearZ);
        }
    }

    private drawLamps(g: Graphics): void {
        const phase = this.distance % LAMP.every;
        for (let z = SCENERY_FAR_Z - phase; z > VIEW.nearZ; z -= LAMP.every) {
            for (const side of [-1, 1]) {
                const foot = project(side * LAMP.x, z);
                const top = foot.y - LAMP.height * VIEW.pixelsPerUnitX * foot.scale;
                g.lineStyle(Math.max(1, 8 * foot.scale), 0x6c6c80, 1).lineBetween(foot.x, foot.y, foot.x, top);
                g.fillStyle(0xfff3b0, 1).fillCircle(foot.x, top, Math.max(1.5, 14 * foot.scale));
            }
        }
    }
}

/** One building: its street-facing wall from z1 to z2, plus its camera-facing front if visible. */
function drawBlock(g: Graphics, side: number, z1: number, z2: number, height: number, color: number, front: boolean): void {
    const near = project(side * BUILDING.x, z1);
    const far = project(side * BUILDING.x, z2);
    const nearTop = near.y - height * VIEW.pixelsPerUnitX * near.scale;
    const farTop = far.y - height * VIEW.pixelsPerUnitX * far.scale;
    g.fillStyle(color, 1);
    g.fillTriangle(near.x, near.y, far.x, far.y, far.x, farTop);
    g.fillTriangle(near.x, near.y, far.x, farTop, near.x, nearTop);
    if (front) {
        const outer = side < 0 ? 0 : GAME_WIDTH;
        g.fillStyle(color - 0x0a0a0a, 1).fillRect(Math.min(near.x, outer), nearTop, Math.abs(outer - near.x), near.y - nearTop);
    }
}

/** The skyline image, if it loaded: screen-wide, standing on the horizon, behind the side buildings. */
function addSkyline(scene: Scene): void {
    if (!scene.textures.exists(SKYLINE_KEY)) return;
    const sky = scene.add.image(GAME_WIDTH / 2, VIEW.horizonY, SKYLINE_KEY).setOrigin(0.5, 1).setDepth(0.5);
    sky.setScale(GAME_WIDTH / sky.width);
}

/** Static ground: sky, asphalt and the sidewalk trapezoid. (The eye-contact zone shows only in the debug overlay.) */
function drawGround(g: Graphics): void {
    const vanishX = GAME_WIDTH / 2;
    g.fillStyle(0x23233a, 1).fillRect(0, VIEW.horizonY, GAME_WIDTH, GAME_HEIGHT - VIEW.horizonY);
    const bottomZ = VIEW.nearZ;
    const left = project(-VIEW.sidewalkHalfWidth, bottomZ);
    const right = project(VIEW.sidewalkHalfWidth, bottomZ);
    g.fillStyle(0x4a4a5e, 1);
    g.fillTriangle(vanishX, VIEW.horizonY, left.x, left.y, right.x, right.y);
}
