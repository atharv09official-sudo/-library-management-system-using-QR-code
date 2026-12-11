export interface LiquidGLOptions {
  engine?: "auto" | "webgpu" | "webgl2" | "webgl";
  snapshot?: string;
  target: string;
  resolution?: number;
  zIndex?: number;
  content?: string | boolean;
  refraction?: number;
  aberration?: number;
  bevelDepth?: number;
  bevelWidth?: number;
  frost?: number;
  shadow?: boolean;
  specular?: boolean;
  reveal?: "none" | "fade";
  tilt?: boolean;
  tiltFactor?: number;
  tiltEase?: number;
  draggable?: boolean;
  interaction?: "none" | "fluid";
  interactionStrength?: number;
  interactionRadius?: number;
  interactionViscosity?: number;
  magnify?: number;
  tint?: string | null;
  helper?: boolean;
  on?: {
    init?: (instance: LiquidGLLens) => void;
    dragstart?: (instance: LiquidGLLens, info: { x: number; y: number }) => void;
    drag?: (instance: LiquidGLLens, info: { x: number; y: number }) => void;
    dragend?: (instance: LiquidGLLens, info: { x: number; y: number }) => void;
  };
}

export interface LiquidGLLens {
  destroy?: () => void;
  setTint?: (color: string | null) => void;
  setDraggable?: (enabled: boolean) => void;
}

export interface LiquidGLFn {
  (options: LiquidGLOptions): LiquidGLLens | LiquidGLLens[] | undefined;
  registerDynamic?: (target: string | Element | Element[] | NodeList) => void;
  syncWith?: (config?: Record<string, unknown>) => void;
}

declare const liquidGL: LiquidGLFn;
export default liquidGL;
