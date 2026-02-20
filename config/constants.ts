/**
 * Global constants for bottle scene and shared config.
 * Customize bottle model, scale, and scroll-driven position here.
 */

/** Path to the bottle GLB model (under public/). */
export const BOTTLE_MODEL_PATH = "/model/Bottle Coca-Cola N080710.glb";

/** Scale applied to the bottle model in the scene. */
export const BOTTLE_SCALE = 0.0095;

/** Camera distance (Z) from the bottle. Increase if the bottle is clipped when scale is raised. */
export const BOTTLE_CAMERA_Z = 2.8;

/** Bottle position Y at scroll progress 0 (start). */
export const BOTTLE_Y_START = 0;

/** Bottle position Y at scroll progress 1 (end). */
export const BOTTLE_Y_END = 0;
