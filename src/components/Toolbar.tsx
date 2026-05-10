import type { ToolKind } from "../types";

interface Props {
  mode: "idle" | "selecting-region" | "editing";
  tool: ToolKind;
  color: string;
  strokeWidth: number;
  recording: boolean;
  busy: boolean;
  onTool: (t: ToolKind) => void;
  onColor: (c: string) => void;
  onStrokeWidth: (w: number) => void;
  onCaptureFull: () => void;
  onCaptureRegion: () => void;
  onSave: () => void;
  onCopy: () => void;
  onToggleRecord: () => void;
  onNew: () => void;
  onUndo: () => void;
  onClear: () => void;
}

const TOOLS: { id: ToolKind; label: string; icon: string }[] = [
  { id: "select", label: "Select", icon: "↖" },
  { id: "arrow", label: "Arrow", icon: "→" },
  { id: "rect", label: "Rect", icon: "▭" },
  { id: "ellipse", label: "Ellipse", icon: "○" },
  { id: "text", label: "Text", icon: "T" },
  { id: "freehand", label: "Pen", icon: "✎" },
  { id: "highlight", label: "Highlight", icon: "▮" },
  { id: "blur", label: "Blur", icon: "▒" },
];

export default function Toolbar({
  mode,
  tool,
  color,
  strokeWidth,
  recording,
  busy,
  onTool,
  onColor,
  onStrokeWidth,
  onCaptureFull,
  onCaptureRegion,
  onSave,
  onCopy,
  onToggleRecord,
  onNew,
  onUndo,
  onClear,
}: Props) {
  const editing = mode === "editing";
  return (
    <div className="toolbar">
      <button onClick={onCaptureFull} disabled={busy || recording} title="Capture entire screen">
        Full screen
      </button>
      <button onClick={onCaptureRegion} disabled={busy || recording} title="Capture a region">
        Region
      </button>
      <button
        className={recording ? "danger" : ""}
        onClick={onToggleRecord}
        disabled={busy}
        title={recording ? "Stop recording" : "Start screen recording"}
      >
        {recording ? "■ Stop" : "● Record"}
      </button>

      {editing && (
        <>
          <span className="sep" />
          {TOOLS.map((t) => (
            <button
              key={t.id}
              className={`tool-btn${tool === t.id ? " active" : ""}`}
              onClick={() => onTool(t.id)}
              title={t.label}
            >
              <span style={{ marginRight: 4 }}>{t.icon}</span>
              {t.label}
            </button>
          ))}
          <span className="sep" />
          <input
            type="color"
            value={color}
            onChange={(e) => onColor(e.target.value)}
            title="Color"
          />
          <input
            type="range"
            min={1}
            max={20}
            value={strokeWidth}
            onChange={(e) => onStrokeWidth(parseInt(e.target.value))}
            style={{ width: 80 }}
            title={`Stroke width: ${strokeWidth}px`}
          />
          <span className="sep" />
          <button onClick={onUndo} title="Undo last annotation (Ctrl+Z)">
            Undo
          </button>
          <button onClick={onClear} title="Clear all annotations">
            Clear
          </button>
          <span className="sep" />
          <button className="primary" onClick={onSave} disabled={busy} title="Save as PNG">
            Save
          </button>
          <button onClick={onCopy} disabled={busy} title="Copy to clipboard">
            Copy
          </button>
          <button onClick={onNew} disabled={busy} title="Discard and start over">
            New
          </button>
        </>
      )}
    </div>
  );
}
