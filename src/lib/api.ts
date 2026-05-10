import { invoke } from "@tauri-apps/api/core";
import type { CaptureResult, Monitor } from "../types";

export async function listMonitors(): Promise<Monitor[]> {
  return invoke<Monitor[]>("list_monitors");
}

export async function captureFullscreen(monitorId?: number): Promise<CaptureResult> {
  return invoke<CaptureResult>("capture_fullscreen", { monitorId: monitorId ?? null });
}

export async function captureRegion(
  x: number,
  y: number,
  width: number,
  height: number,
  monitorId?: number
): Promise<CaptureResult> {
  return invoke<CaptureResult>("capture_region", {
    x,
    y,
    width,
    height,
    monitorId: monitorId ?? null,
  });
}

export async function savePng(pngBase64: string, suggestedName?: string): Promise<string | null> {
  return invoke<string | null>("save_png", {
    pngBase64,
    suggestedName: suggestedName ?? null,
  });
}

export async function copyPngToClipboard(pngBase64: string): Promise<void> {
  return invoke("copy_png_to_clipboard", { pngBase64 });
}

export async function startRecording(opts: {
  monitorId?: number;
  fps?: number;
  withCursor?: boolean;
}): Promise<void> {
  return invoke("start_recording", {
    monitorId: opts.monitorId ?? null,
    fps: opts.fps ?? 30,
    withCursor: opts.withCursor ?? true,
  });
}

export async function stopRecording(): Promise<string | null> {
  return invoke<string | null>("stop_recording");
}

export async function isRecording(): Promise<boolean> {
  return invoke<boolean>("is_recording");
}
