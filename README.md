# screenshot-teamv

An open-source screenshot & screen-recording app — a Snagit-style tool built with **Rust + Tauri + React**.

> Status: **v0.1** — early scaffolding. Capture, annotate, save/copy, and basic screen recording work on Windows. macOS / Linux capture works via `xcap`; recording is best-effort cross-platform via `ffmpeg-sidecar`.

## Features

- Full-screen capture
- Region capture (drag to select after a full-screen grab)
- Annotation editor (Konva): arrow, rectangle, ellipse, text, freehand pen, highlight, blur-rectangle
- Save as PNG, copy to clipboard
- Screen recording → MP4 (libx264) via auto-downloaded `ffmpeg`
- Cross-platform: **Windows** (primary), macOS, Linux

## Tech stack

- **Rust** backend (`src-tauri/`)
  - [Tauri 2](https://tauri.app) — desktop shell
  - [`xcap`](https://crates.io/crates/xcap) — cross-platform screen capture
  - [`arboard`](https://crates.io/crates/arboard) — clipboard image support
  - [`ffmpeg-sidecar`](https://crates.io/crates/ffmpeg-sidecar) — bundled ffmpeg for recording encode
  - [`rfd`](https://crates.io/crates/rfd) — native save dialog
- **TypeScript / React** frontend (`src/`)
  - [Konva](https://konvajs.org) + `react-konva` — annotation canvas
  - Vite

## Getting started (development)

Prerequisites:

- Rust (stable, ≥ 1.77)
- Node.js ≥ 20
- On **Linux**: `webkit2gtk-4.1`, `libsoup-3.0`, `librsvg2`, `libayatana-appindicator3` (see [Tauri 2 prereqs](https://tauri.app/start/prerequisites/))
- On **Windows**: Microsoft Edge WebView2 runtime (preinstalled on Win10+)
- On **macOS**: Xcode command-line tools

```bash
pnpm install
pnpm tauri dev
```

## Build a release

```bash
pnpm tauri build
```

Installers / bundles land in `src-tauri/target/release/bundle/`.

## Releases

CI builds Windows installers (`.msi` and `.exe`) on every `v*` tag push. To cut a release:

```bash
git tag v0.1.0
git push origin v0.1.0
```

The workflow at `.github/workflows/release.yml` will create a draft GitHub Release with the artifacts.

## Project layout

```
.
├─ src/                      React + TS frontend
│  ├─ App.tsx
│  ├─ components/
│  │  ├─ Toolbar.tsx
│  │  ├─ AnnotationCanvas.tsx   # Konva-based editor
│  │  └─ RegionSelector.tsx     # drag-to-crop overlay
│  └─ lib/api.ts                # Tauri invoke wrappers
├─ src-tauri/                Rust backend
│  ├─ src/
│  │  ├─ lib.rs                 # Tauri builder + command registry
│  │  ├─ capture.rs             # screenshots via xcap
│  │  ├─ recording.rs           # frames → ffmpeg stdin → MP4
│  │  └─ clipboard.rs           # image to clipboard via arboard
│  ├─ Cargo.toml
│  └─ tauri.conf.json
└─ .github/workflows/release.yml
```

## Roadmap

- [ ] Window capture (target a single window)
- [ ] Scrolling capture
- [ ] OCR (Tesseract or platform-native Vision/Windows.Media.Ocr)
- [ ] GIF export
- [ ] Microphone + system-audio recording
- [ ] Cursor compositing during recording
- [ ] Hotkey trigger (global shortcut)
- [ ] Tray icon
- [ ] In-app crop tool
- [ ] Performance: switch recording to `scap` (zero-copy GPU surfaces) instead of `xcap` polling

## License

MIT — see [LICENSE](./LICENSE).

## Contributing

Issues and PRs welcome.
