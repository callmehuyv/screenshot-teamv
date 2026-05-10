use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
use image::{ImageEncoder, RgbaImage};
use serde::Serialize;
use xcap::Monitor;

#[derive(Serialize)]
pub struct MonitorInfo {
    pub id: u32,
    pub name: String,
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    pub is_primary: bool,
    pub scale_factor: f32,
}

#[derive(Serialize)]
pub struct CaptureResult {
    pub png_base64: String,
    pub width: u32,
    pub height: u32,
}

fn pick_monitor(id: Option<u32>) -> Result<Monitor, String> {
    let monitors = Monitor::all().map_err(|e| format!("Monitor::all failed: {e}"))?;
    if let Some(id) = id {
        return monitors
            .into_iter()
            .find(|m| m.id() == id)
            .ok_or_else(|| format!("monitor {id} not found"));
    }
    if let Some(primary) = monitors.iter().find(|m| m.is_primary()) {
        return Ok(primary.clone());
    }
    monitors
        .into_iter()
        .next()
        .ok_or_else(|| "no monitors available".to_string())
}

fn rgba_to_png_base64(img: &RgbaImage) -> Result<String, String> {
    let mut buf: Vec<u8> = Vec::with_capacity((img.width() * img.height() * 4) as usize);
    let encoder = image::codecs::png::PngEncoder::new(&mut buf);
    encoder
        .write_image(
            img.as_raw(),
            img.width(),
            img.height(),
            image::ExtendedColorType::Rgba8,
        )
        .map_err(|e| e.to_string())?;
    Ok(B64.encode(&buf))
}

#[tauri::command]
pub fn list_monitors() -> Result<Vec<MonitorInfo>, String> {
    let monitors = Monitor::all().map_err(|e| e.to_string())?;
    Ok(monitors
        .into_iter()
        .map(|m| MonitorInfo {
            id: m.id(),
            name: m.name().to_string(),
            x: m.x(),
            y: m.y(),
            width: m.width(),
            height: m.height(),
            is_primary: m.is_primary(),
            scale_factor: m.scale_factor(),
        })
        .collect())
}

#[tauri::command]
pub fn capture_fullscreen(monitor_id: Option<u32>) -> Result<CaptureResult, String> {
    let m = pick_monitor(monitor_id)?;
    let img = m.capture_image().map_err(|e| e.to_string())?;
    let (w, h) = (img.width(), img.height());
    let png_base64 = rgba_to_png_base64(&img)?;
    Ok(CaptureResult {
        png_base64,
        width: w,
        height: h,
    })
}

#[tauri::command]
pub fn capture_region(
    x: i32,
    y: i32,
    width: u32,
    height: u32,
    monitor_id: Option<u32>,
) -> Result<CaptureResult, String> {
    let m = pick_monitor(monitor_id)?;
    let img = m.capture_image().map_err(|e| e.to_string())?;
    let cx = x.max(0) as u32;
    let cy = y.max(0) as u32;
    let cw = width.min(img.width().saturating_sub(cx));
    let ch = height.min(img.height().saturating_sub(cy));
    if cw == 0 || ch == 0 {
        return Err("region out of bounds".into());
    }
    let cropped = image::imageops::crop_imm(&img, cx, cy, cw, ch).to_image();
    let (w, h) = (cropped.width(), cropped.height());
    let png_base64 = rgba_to_png_base64(&cropped)?;
    Ok(CaptureResult {
        png_base64,
        width: w,
        height: h,
    })
}

#[tauri::command]
pub fn save_png(
    png_base64: String,
    suggested_name: Option<String>,
) -> Result<Option<String>, String> {
    let bytes = B64.decode(png_base64.as_bytes()).map_err(|e| e.to_string())?;
    let mut dialog = rfd::FileDialog::new().add_filter("PNG image", &["png"]);
    if let Some(name) = suggested_name {
        dialog = dialog.set_file_name(name);
    }
    if let Some(dir) = dirs::picture_dir() {
        dialog = dialog.set_directory(dir);
    }
    let Some(path) = dialog.save_file() else {
        return Ok(None);
    };
    std::fs::write(&path, &bytes).map_err(|e| e.to_string())?;
    Ok(Some(path.to_string_lossy().to_string()))
}
