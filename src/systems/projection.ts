import { GAME_CONFIG } from '../data/gameConfig';
import { GAME_WIDTH } from '../scenes/sceneKeys';

const VIEW = GAME_CONFIG.view;
/** Ground drop below the horizon at z = 1; y = horizon + GROUND_K / z. */
const GROUND_K = VIEW.playerGroundY - VIEW.horizonY;
const CENTRE_X = GAME_WIDTH / 2;

export interface ScreenPoint {
    x: number;
    y: number;
    /** 1 at the player's depth (z = 1), smaller further away. */
    scale: number;
}

/** Projects a ground point (world x, depth z) toward one vanishing point at the horizon centre. */
export function project(worldX: number, z: number): ScreenPoint {
    const scale = 1 / z;
    return {
        x: CENTRE_X + worldX * VIEW.pixelsPerUnitX * scale,
        y: VIEW.horizonY + GROUND_K * scale,
        scale,
    };
}

/** The depth whose ground sits at screen y (inverse of project's y). */
export function depthAtScreenY(y: number): number {
    return GROUND_K / (y - VIEW.horizonY);
}
