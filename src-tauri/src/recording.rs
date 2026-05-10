use std::io::Write;
use std::path::PathBuf;
use std::sync::Arc;
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};

use ffmpeg_sidecar::command::FfmpegCommand;
use once_cell::sync::Lazy;
use parking_lot::Mutex;
use xcap::Monitor;

struct RecordingState {
    stop_flag: Arc<Mutex<bool>>,
    thread: Option<JoinHandle<Result<PathBuf, String>>>,
}

static STATE: Lazy<Mutex<Option<RecordingState>>> = Lazy::new(|| Mutex::new(None));

fn output_path() -> PathBuf {
    let dir = dirs::video_dir()
        .or_else(dirs::home_dir)
        .unwrap_or_else(std::env::temp_dir);
    let name = format!(
        "screenshot-teamv-{}.mp4",
        chrono::Local::now().format("%Y%m%d-%H%M%S")
    );
    dir.join(name)
}

fn ensure_ffmpeg() -> Result<(), String> {
    if ffmpeg_sidecar::command::ffmpeg_is_installed() {
        return Ok(());
    }
    ffmpeg_sidecar::download::auto_download()
        .map_err(|e| format!("ffmpeg download failed: {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn start_recording(
    monitor_id: Option<u32>,
    fps: Option<u32>,
    with_cursor: Option<bool>,
) -> Result<(), String> {
    {
        let state = STATE.lock();
        if state.is_some() {
            return Err("already recording".into());
        }
    }
    let _ = with_cursor; // v0: cursor compositing not yet implemented
    let fps = fps.unwrap_or(30).clamp(1, 60);

    ensure_ffmpeg()?;

    let monitors = Monitor::all().map_err(|e| e.to_string())?;
    let monitor = if let Some(id) = monitor_id {
        monitors
            .into_iter()
            .find(|m| m.id() == id)
            .ok_or_else(|| format!("monitor {id} not found"))?
    } else {
        monitors
            .iter()
            .find(|m| m.is_primary())
            .cloned()
            .or_else(|| Monitor::all().ok().and_then(|v| v.into_iter().next()))
            .ok_or_else(|| "no primary monitor".to_string())?
    };
    let target_id = monitor.id();
    let width = monitor.width();
    let height = monitor.height();
    let out_path = output_path();

    let mut cmd = FfmpegCommand::new();
    cmd.args([
        "-y",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgba",
        "-s",
        &format!("{width}x{height}"),
        "-r",
        &fps.to_string(),
        "-i",
        "-",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "23",
        "-pix_fmt",
        "yuv420p",
        out_path.to_str().ok_or("output path not utf-8")?,
    ]);
    let mut child = cmd.spawn().map_err(|e| format!("ffmpeg spawn: {e}"))?;
    let mut stdin = child.take_stdin().ok_or("ffmpeg stdin missing")?;

    let stop_flag = Arc::new(Mutex::new(false));
    let stop_flag_thread = stop_flag.clone();
    let frame_interval = Duration::from_secs_f64(1.0 / fps as f64);
    let out_clone = out_path.clone();

    let handle = thread::spawn(move || -> Result<PathBuf, String> {
        // Re-resolve monitor inside the thread so we don't have to ship it across.
        let monitors = Monitor::all().map_err(|e| e.to_string())?;
        let monitor = monitors
            .into_iter()
            .find(|m| m.id() == target_id)
            .ok_or_else(|| "monitor disappeared".to_string())?;

        let mut next_frame = Instant::now();
        loop {
            if *stop_flag_thread.lock() {
                break;
            }
            let now = Instant::now();
            if now < next_frame {
                thread::sleep(next_frame - now);
            }
            next_frame += frame_interval;

            match monitor.capture_image() {
                Ok(img) => {
                    if img.width() != width || img.height() != height {
                        // Resolution changed mid-recording; skip frame
                        continue;
                    }
                    if let Err(e) = stdin.write_all(img.as_raw()) {
                        eprintln!("write frame failed: {e}");
                        break;
                    }
                }
                Err(e) => {
                    eprintln!("capture failed: {e}");
                    // brief backoff on capture errors
                    thread::sleep(Duration::from_millis(50));
                }
            }
        }

        drop(stdin);
        let _ = child.wait();
        Ok(out_clone)
    });

    *STATE.lock() = Some(RecordingState {
        stop_flag,
        thread: Some(handle),
    });

    Ok(())
}

#[tauri::command]
pub fn stop_recording() -> Result<Option<String>, String> {
    let state = STATE.lock().take();
    let mut state = match state {
        Some(s) => s,
        None => return Ok(None),
    };
    *state.stop_flag.lock() = true;
    let handle = state
        .thread
        .take()
        .ok_or_else(|| "recording thread missing".to_string())?;
    let result = handle
        .join()
        .map_err(|_| "recording thread panicked".to_string())??;
    Ok(Some(result.to_string_lossy().to_string()))
}

#[tauri::command]
pub fn is_recording() -> bool {
    STATE.lock().is_some()
}
