/** Shared material, with mirrored falloff at the content-facing edge.
 * The edge renderer clamps the feather to the actual header/dock height. */
export const APP_EDGE_BLUR = { intensity: 30, webRadius: 10 } as const;

export type AppEdgeBlurMaterial = { featherSize: number; surfaceOpacity: number; intensity?: number };

export const PANEL_BLUR = { featherSize: 24, surfaceOpacity: 0.84, intensity: 54 } as const;
export const PANEL_BLUR_EXTENSION = 18;
