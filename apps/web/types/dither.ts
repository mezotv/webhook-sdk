import type { DitheringShape } from "@paper-design/shaders";

export interface DitherProps {
  readonly shape: DitheringShape;
  readonly back: string;
  readonly front: string;
  readonly scale?: number;
  readonly className?: string;
}

export type DitherOptions = Required<
  Pick<DitherProps, "shape" | "back" | "front" | "scale">
>;
