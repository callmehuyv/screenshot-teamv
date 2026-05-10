export type ToolKind =
  | "select"
  | "arrow"
  | "rect"
  | "ellipse"
  | "text"
  | "freehand"
  | "blur"
  | "highlight";

export interface Monitor {
  id: number;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  is_primary: boolean;
  scale_factor: number;
}

export interface CaptureResult {
  png_base64: string;
  width: number;
  height: number;
}

export interface Annotation {
  id: string;
  kind: ToolKind;
  color: string;
  strokeWidth: number;
  // shape-specific fields below
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  points?: number[];
  text?: string;
  fontSize?: number;
}
