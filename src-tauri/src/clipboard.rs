use std::borrow::Cow;

use arboard::{Clipboard, ImageData};
use base64::{engine::general_purpose::STANDARD as B64, Engine as _};

#[tauri::command]
pub fn copy_png_to_clipboard(png_base64: String) -> Result<(), String> {
    let bytes = B64.decode(png_base64.as_bytes()).map_err(|e| e.to_string())?;
    let img = image::load_from_memory_with_format(&bytes, image::ImageFormat::Png)
        .map_err(|e| e.to_string())?
        .to_rgba8();
    let (w, h) = (img.width() as usize, img.height() as usize);
    let raw = img.into_raw();
    let mut clipboard = Clipboard::new().map_err(|e| e.to_string())?;
    clipboard
        .set_image(ImageData {
            width: w,
            height: h,
            bytes: Cow::Owned(raw),
        })
        .map_err(|e| e.to_string())?;
    Ok(())
}
