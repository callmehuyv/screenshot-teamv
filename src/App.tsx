import { useEffect, useRef, useState } from "react";
import "./App.css";
import Toolbar from "./components/Toolbar";
import AnnotationCanvas, { AnnotationCanvasHandle } from "./components/AnnotationCanvas";
import RegionSelector from "./components/RegionSelector";
import {
  captureFullscreen,
  copyPngToClipboard,
  isRecording as queryIsRecording,
  savePng,
  startRecording,
  stopRecording,
} from "./lib/api";
import type { CaptureResult, ToolKind } from "./types";

type Mode = "idle" | "selecting-region" | "editing";

export default function App() {
  const [mode, setMode] = useState<Mode>("idle");
  const [capture, setCapture] = useState<CaptureResult | null>(null);
  const [tool, setTool] = useState<ToolKind>("select");
  const [color, setColor] = useState("#fa5252");
  const [strokeWidth, setStrokeWidth] = useState(4);
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canvasRef = useRef<AnnotationCanvasHandle>(null);
  const recordingTimer = useRef<number | null>(null);

  useEffect(() => {
    queryIsRecording().then(setRecording).catch(() => {});
  }, []);

  useEffect(() => {
    if (recording) {
      const start = Date.now();
      recordingTimer.current = window.setInterval(() => {
        setRecordingSeconds(Math.floor((Date.now() - start) / 1000));
      }, 250);
    } else {
      if (recordingTimer.current) window.clearInterval(recordingTimer.current);
      setRecordingSeconds(0);
    }
    return () => {
      if (recordingTimer.current) window.clearInterval(recordingTimer.current);
    };
  }, [recording]);

  async function handleCaptureFull() {
    setError(null);
    setBusy("Capturing screen…");
    try {
      const result = await captureFullscreen();
      setCapture(result);
      setMode("editing");
      setTool("select");
    } catch (e) {
      setError(`Capture failed: ${formatErr(e)}`);
    } finally {
      setBusy(null);
    }
  }

  async function handleCaptureRegion() {
    setError(null);
    setBusy("Capturing screen for region select…");
    try {
      const result = await captureFullscreen();
      setCapture(result);
      setMode("selecting-region");
    } catch (e) {
      setError(`Capture failed: ${formatErr(e)}`);
    } finally {
      setBusy(null);
    }
  }

  function handleRegionPicked(x: number, y: number, w: number, h: number) {
    if (!capture) return;
    const cropped = cropPngBase64(capture.png_base64, capture.width, capture.height, x, y, w, h);
    cropped.then(({ pngBase64, width, height }) => {
      setCapture({ png_base64: pngBase64, width, height });
      setMode("editing");
      setTool("select");
    });
  }

  function handleRegionCancel() {
    setCapture(null);
    setMode("idle");
  }

  async function handleSave() {
    if (!canvasRef.current) return;
    setBusy("Exporting…");
    try {
      const png = await canvasRef.current.exportPngBase64();
      const path = await savePng(png, defaultFileName(".png"));
      if (path) setError(null);
    } catch (e) {
      setError(`Save failed: ${formatErr(e)}`);
    } finally {
      setBusy(null);
    }
  }

  async function handleCopy() {
    if (!canvasRef.current) return;
    setBusy("Copying…");
    try {
      const png = await canvasRef.current.exportPngBase64();
      await copyPngToClipboard(png);
    } catch (e) {
      setError(`Copy failed: ${formatErr(e)}`);
    } finally {
      setBusy(null);
    }
  }

  async function handleToggleRecord() {
    setError(null);
    if (recording) {
      setBusy("Stopping recording…");
      try {
        const path = await stopRecording();
        setRecording(false);
        if (path) {
          // future: show "open folder" toast
        }
      } catch (e) {
        setError(`Stop recording failed: ${formatErr(e)}`);
      } finally {
        setBusy(null);
      }
    } else {
      setBusy("Starting recording…");
      try {
        await startRecording({ fps: 30, withCursor: true });
        setRecording(true);
      } catch (e) {
        setError(`Start recording failed: ${formatErr(e)}`);
      } finally {
        setBusy(null);
      }
    }
  }

  function handleNew() {
    setCapture(null);
    setMode("idle");
  }

  return (
    <div className="app">
      <header className="app-header">
        <span className="app-title">screenshot-teamv</span>
        <Toolbar
          mode={mode}
          tool={tool}
          color={color}
          strokeWidth={strokeWidth}
          recording={recording}
          busy={busy !== null}
          onTool={setTool}
          onColor={setColor}
          onStrokeWidth={setStrokeWidth}
          onCaptureFull={handleCaptureFull}
          onCaptureRegion={handleCaptureRegion}
          onSave={handleSave}
          onCopy={handleCopy}
          onToggleRecord={handleToggleRecord}
          onNew={handleNew}
          onUndo={() => canvasRef.current?.undo()}
          onClear={() => canvasRef.current?.clearAnnotations()}
        />
      </header>

      <main className="canvas-area">
        {mode === "idle" && (
          <div className="empty-state">
            <h2>Capture something to begin</h2>
            <p>Click <b>Full screen</b> or <b>Region</b> in the toolbar.</p>
            <p style={{ marginTop: 12 }}>
              Recording is in <kbd>v0</kbd> — output writes to your Videos folder.
            </p>
          </div>
        )}

        {mode === "selecting-region" && capture && (
          <RegionSelector
            pngBase64={capture.png_base64}
            width={capture.width}
            height={capture.height}
            onPick={handleRegionPicked}
            onCancel={handleRegionCancel}
          />
        )}

        {mode === "editing" && capture && (
          <AnnotationCanvas
            ref={canvasRef}
            pngBase64={capture.png_base64}
            width={capture.width}
            height={capture.height}
            tool={tool}
            color={color}
            strokeWidth={strokeWidth}
          />
        )}
      </main>

      <footer className="status-bar">
        <span>
          {error ? (
            <span style={{ color: "var(--danger)" }}>{error}</span>
          ) : busy ? (
            busy
          ) : capture ? (
            `${capture.width} × ${capture.height}`
          ) : (
            "Ready"
          )}
        </span>
        {recording && (
          <span className="recording-indicator">
            <span className="recording-dot" />
            REC {formatTime(recordingSeconds)}
          </span>
        )}
      </footer>
    </div>
  );
}

function formatErr(e: unknown): string {
  if (typeof e === "string") return e;
  if (e instanceof Error) return e.message;
  try {
    return JSON.stringify(e);
  } catch {
    return String(e);
  }
}

function formatTime(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

function defaultFileName(ext: string): string {
  const d = new Date();
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `screenshot-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(
    d.getHours()
  )}${pad(d.getMinutes())}${pad(d.getSeconds())}${ext}`;
}

async function cropPngBase64(
  pngBase64: string,
  _srcW: number,
  _srcH: number,
  x: number,
  y: number,
  w: number,
  h: number
): Promise<{ pngBase64: string; width: number; height: number }> {
  const img = await loadImage(`data:image/png;base64,${pngBase64}`);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, x, y, w, h, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL("image/png");
  const base64 = dataUrl.replace(/^data:image\/png;base64,/, "");
  return { pngBase64: base64, width: canvas.width, height: canvas.height };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}
