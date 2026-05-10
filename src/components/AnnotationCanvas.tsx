import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { Stage, Layer, Image as KImage, Rect, Ellipse, Arrow, Line, Text } from "react-konva";
import type Konva from "konva";
import type { Annotation, ToolKind } from "../types";

export interface AnnotationCanvasHandle {
  exportPngBase64: () => Promise<string>;
  undo: () => void;
  clearAnnotations: () => void;
}

interface Props {
  pngBase64: string;
  width: number;
  height: number;
  tool: ToolKind;
  color: string;
  strokeWidth: number;
}

const AnnotationCanvas = forwardRef<AnnotationCanvasHandle, Props>(function AnnotationCanvas(
  { pngBase64, width, height, tool, color, strokeWidth },
  ref
) {
  const stageRef = useRef<Konva.Stage>(null);
  const [bg, setBg] = useState<HTMLImageElement | null>(null);
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [drafting, setDrafting] = useState<Annotation | null>(null);

  const fitScale = useMemo(() => {
    const maxW = window.innerWidth - 40;
    const maxH = window.innerHeight - 160;
    const sx = maxW / width;
    const sy = maxH / height;
    return Math.min(1, sx, sy);
  }, [width, height]);

  const displayW = Math.round(width * fitScale);
  const displayH = Math.round(height * fitScale);

  useEffect(() => {
    const img = new Image();
    img.onload = () => setBg(img);
    img.src = `data:image/png;base64,${pngBase64}`;
  }, [pngBase64]);

  useEffect(() => {
    setAnnotations([]);
    setDrafting(null);
  }, [pngBase64]);

  useImperativeHandle(ref, () => ({
    exportPngBase64: async () => {
      if (!stageRef.current) throw new Error("Canvas not ready");
      const dataUrl = stageRef.current.toDataURL({
        mimeType: "image/png",
        pixelRatio: 1 / fitScale,
      });
      return dataUrl.replace(/^data:image\/png;base64,/, "");
    },
    undo: () => setAnnotations((a) => a.slice(0, -1)),
    clearAnnotations: () => setAnnotations([]),
  }));

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "z") {
        e.preventDefault();
        setAnnotations((a) => a.slice(0, -1));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function pos() {
    const p = stageRef.current?.getPointerPosition();
    if (!p) return null;
    return { x: p.x / fitScale, y: p.y / fitScale };
  }

  function handleMouseDown(_e: Konva.KonvaEventObject<MouseEvent>) {
    if (tool === "select") return;
    const p = pos();
    if (!p) return;
    const id = crypto.randomUUID();
    if (tool === "text") {
      const t = window.prompt("Enter text:");
      if (!t) return;
      setAnnotations((a) => [
        ...a,
        {
          id,
          kind: "text",
          color,
          strokeWidth,
          x: p.x,
          y: p.y,
          text: t,
          fontSize: Math.max(14, strokeWidth * 4),
        },
      ]);
      return;
    }
    if (tool === "freehand") {
      setDrafting({
        id,
        kind: "freehand",
        color,
        strokeWidth,
        points: [p.x, p.y],
      });
      return;
    }
    setDrafting({
      id,
      kind: tool,
      color,
      strokeWidth,
      x: p.x,
      y: p.y,
      width: 0,
      height: 0,
    });
  }

  function handleMouseMove(_e: Konva.KonvaEventObject<MouseEvent>) {
    if (!drafting) return;
    const p = pos();
    if (!p) return;
    if (drafting.kind === "freehand") {
      setDrafting({ ...drafting, points: [...(drafting.points ?? []), p.x, p.y] });
    } else {
      setDrafting({
        ...drafting,
        width: p.x - (drafting.x ?? 0),
        height: p.y - (drafting.y ?? 0),
      });
    }
  }

  function handleMouseUp() {
    if (!drafting) return;
    const a = drafting;
    setDrafting(null);
    if (a.kind === "freehand") {
      if ((a.points?.length ?? 0) < 4) return;
    } else if (Math.abs(a.width ?? 0) < 3 && Math.abs(a.height ?? 0) < 3) {
      return;
    }
    setAnnotations((arr) => [...arr, a]);
  }

  const allAnnotations = drafting ? [...annotations, drafting] : annotations;

  return (
    <div className="canvas-wrap" style={{ width: displayW, height: displayH }}>
      <Stage
        ref={stageRef}
        width={displayW}
        height={displayH}
        scale={{ x: fitScale, y: fitScale }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        style={{ cursor: tool === "select" ? "default" : "crosshair" }}
      >
        <Layer listening={false}>
          {bg && <KImage image={bg} width={width} height={height} />}
        </Layer>
        <Layer>
          {allAnnotations.map((a) => renderAnnotation(a))}
        </Layer>
      </Stage>
    </div>
  );
});

function renderAnnotation(a: Annotation) {
  switch (a.kind) {
    case "rect":
      return (
        <Rect
          key={a.id}
          x={a.x}
          y={a.y}
          width={a.width}
          height={a.height}
          stroke={a.color}
          strokeWidth={a.strokeWidth}
        />
      );
    case "ellipse":
      return (
        <Ellipse
          key={a.id}
          x={(a.x ?? 0) + (a.width ?? 0) / 2}
          y={(a.y ?? 0) + (a.height ?? 0) / 2}
          radiusX={Math.abs((a.width ?? 0) / 2)}
          radiusY={Math.abs((a.height ?? 0) / 2)}
          stroke={a.color}
          strokeWidth={a.strokeWidth}
        />
      );
    case "arrow":
      return (
        <Arrow
          key={a.id}
          points={[a.x ?? 0, a.y ?? 0, (a.x ?? 0) + (a.width ?? 0), (a.y ?? 0) + (a.height ?? 0)]}
          stroke={a.color}
          fill={a.color}
          strokeWidth={a.strokeWidth}
          pointerLength={Math.max(8, a.strokeWidth * 2.5)}
          pointerWidth={Math.max(8, a.strokeWidth * 2.5)}
        />
      );
    case "text":
      return (
        <Text
          key={a.id}
          x={a.x}
          y={a.y}
          text={a.text ?? ""}
          fontSize={a.fontSize ?? 18}
          fill={a.color}
          fontStyle="bold"
        />
      );
    case "freehand":
      return (
        <Line
          key={a.id}
          points={a.points ?? []}
          stroke={a.color}
          strokeWidth={a.strokeWidth}
          tension={0.4}
          lineCap="round"
          lineJoin="round"
        />
      );
    case "highlight":
      return (
        <Rect
          key={a.id}
          x={a.x}
          y={a.y}
          width={a.width}
          height={a.height}
          fill={a.color}
          opacity={0.35}
        />
      );
    case "blur":
      // visual approximation: semi-transparent fill with strong shadow blur
      return (
        <Rect
          key={a.id}
          x={a.x}
          y={a.y}
          width={a.width}
          height={a.height}
          fill="#000000"
          opacity={0.55}
          shadowBlur={20}
          shadowColor="#000"
        />
      );
    default:
      return null;
  }
}

export default AnnotationCanvas;
