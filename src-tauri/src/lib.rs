mod capture;
mod clipboard;
mod recording;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            capture::list_monitors,
            capture::capture_fullscreen,
            capture::capture_region,
            capture::save_png,
            clipboard::copy_png_to_clipboard,
            recording::start_recording,
            recording::stop_recording,
            recording::is_recording,
        ])
        .run(tauri::generate_context!())
        .expect("error while running screenshot-teamv");
}
