import {
  DitheringShapes,
  DitheringTypes,
  ditheringFragmentShader,
  getShaderColorFromString,
  ShaderFitOptions,
  ShaderMount,
} from "@paper-design/shaders";

import {
  DITHER_MAX_PIXELS,
  DITHER_MIN_PIXEL_RATIO,
  DITHER_PIXEL_SIZE,
  DITHER_SPEED,
  DITHER_START_FRAME,
} from "@/constants/dither";
import type { DitherOptions } from "@/types/dither";

export function mountDither(
  frame: HTMLElement,
  { shape, back, front, scale }: DitherOptions,
  signal: AbortSignal,
) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const dark = window.matchMedia("(prefers-color-scheme: dark)");
  const speed = () => (still.matches ? 0 : DITHER_SPEED);
  const colors = () => {
    const styles = getComputedStyle(frame);
    return {
      u_colorBack: getShaderColorFromString(
        styles.getPropertyValue(back).trim(),
      ),
      u_colorFront: getShaderColorFromString(
        styles.getPropertyValue(front).trim(),
      ),
    };
  };
  const shader = new ShaderMount(
    frame,
    ditheringFragmentShader,
    {
      ...colors(),
      u_shape: DitheringShapes[shape],
      u_type: DitheringTypes["4x4"],
      u_pxSize: DITHER_PIXEL_SIZE,
      u_fit: ShaderFitOptions.none,
      u_scale: scale,
      u_rotation: 0,
      u_originX: 0.5,
      u_originY: 0.5,
      u_offsetX: 0,
      u_offsetY: 0,
      u_worldWidth: 0,
      u_worldHeight: 0,
    },
    undefined,
    speed(),
    DITHER_START_FRAME,
    DITHER_MIN_PIXEL_RATIO,
    DITHER_MAX_PIXELS,
  );
  still.addEventListener("change", () => shader.setSpeed(speed()), { signal });
  dark.addEventListener("change", () => shader.setUniforms(colors()), {
    signal,
  });
  signal.addEventListener("abort", () => shader.dispose(), { once: true });
}
