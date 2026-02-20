/**
 * Re-export water simulation and refraction from lib/water.
 * For section canvas config (getCanvasConfigForSection, SectionId) use @/config/sections.config.
 */
export {
  WATER_SHADER_CONFIG,
  createRefractionMaterial,
  speedToRippleMultiplier,
  WaterRipple,
  type WaterShaderConfig,
} from "./water/waterShader";
